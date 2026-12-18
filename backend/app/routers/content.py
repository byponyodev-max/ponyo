import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.email_notifications import contact_notification_recipient, send_contact_notification
from app.models import ContactRequest as ContactRequestModel
from app.models import NewsletterSubscription, OutboxEvent, ProductPreorderReminder, utc_now
from app.newsletter import consent_timestamp, subscription_from_unsubscribe_token
from app.preorder_reminders import consent_timestamp as preorder_consent_timestamp
from app.preorder_reminders import subscription_from_unsubscribe_token as preorder_subscription_from_unsubscribe_token
from app.rate_limit import enforce_rate_limit
from app.schemas import AcceptedOut, ContactRequest as ContactRequestIn, NewsletterRequest, NewsletterUnsubscribeRequest, ProductPreorderReminderUnsubscribeRequest
from app.security import require_csrf

router = APIRouter(tags=["storefront forms"])


@router.post("/newsletter/subscriptions", response_model=dict)
async def subscribe_newsletter(payload: NewsletterRequest, request: Request, db: AsyncSession = Depends(get_db)):
    require_csrf(request)
    await enforce_rate_limit(request, "newsletter", 5, 3600)
    email = str(payload.email).lower().strip()
    existing = await db.scalar(select(NewsletterSubscription).where(NewsletterSubscription.email == email))
    if existing:
        if existing.status != "subscribed":
            existing.status = "subscribed"
            existing.created_at = utc_now()
            db.add(OutboxEvent(event_type="newsletter.subscription_created", payload={"email": email}))
            await db.commit()
        return {"data": AcceptedOut().model_dump()}
    db.add(NewsletterSubscription(email=email))
    db.add(OutboxEvent(event_type="newsletter.subscription_created", payload={"email": email}))
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
    # The outbox records consent; an email-marketing consumer/provider still needs configuration.
    return {"data": AcceptedOut().model_dump()}


@router.post("/newsletter/unsubscribe", response_model=dict)
async def unsubscribe_newsletter(
    payload: NewsletterUnsubscribeRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    await enforce_rate_limit(request, "newsletter-unsubscribe", 10, 3600)
    try:
        subscription_id, consent_at = subscription_from_unsubscribe_token(payload.token)
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError):
        raise HTTPException(status_code=400, detail="This unsubscribe link is invalid.") from None
    subscription = await db.get(NewsletterSubscription, subscription_id)
    if subscription is None or consent_timestamp(subscription) != consent_at:
        raise HTTPException(status_code=400, detail="This unsubscribe link is invalid.")
    if subscription.status != "unsubscribed":
        subscription.status = "unsubscribed"
        db.add(OutboxEvent(event_type="newsletter.unsubscription_created", payload={
            "subscriptionId": str(subscription.id),
        }))
        await db.commit()
    return {"data": AcceptedOut().model_dump()}


@router.post("/preorder-reminders/unsubscribe", response_model=dict)
async def unsubscribe_preorder_reminder(
    payload: ProductPreorderReminderUnsubscribeRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    await enforce_rate_limit(request, "preorder-reminder-unsubscribe", 10, 3600)
    try:
        reminder_id, consent_at = preorder_subscription_from_unsubscribe_token(payload.token)
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError):
        raise HTTPException(status_code=400, detail="This reminder link is invalid.") from None
    reminder = await db.get(ProductPreorderReminder, reminder_id)
    if reminder is None or preorder_consent_timestamp(reminder) != consent_at:
        raise HTTPException(status_code=400, detail="This reminder link is invalid.")
    if reminder.active:
        reminder.active = False
        await db.commit()
    return {"data": AcceptedOut().model_dump()}


@router.post("/contact/requests", response_model=dict)
async def create_contact_request(payload: ContactRequestIn, request: Request, db: AsyncSession = Depends(get_db)):
    require_csrf(request)
    await enforce_rate_limit(request, "contact-request", 5, 3600)
    contact = ContactRequestModel(
        name=payload.name.strip(),
        email=str(payload.email).lower().strip(),
        message=payload.message.strip(),
        request_type=payload.requestType,
    )
    db.add(contact)
    db.add(OutboxEvent(
        event_type="contact.request_received",
        payload={"name": contact.name, "email": contact.email, "requestType": contact.request_type, "message": contact.message},
    ))
    await db.commit()
    # Persist first. A missing or unavailable SMTP service must never discard the customer request.
    notification_sent = await send_contact_notification(
        contact.name,
        contact.email,
        contact.request_type or "Storefront request",
        contact.message,
    )
    return {"data": {
        **AcceptedOut().model_dump(),
        "emailNotificationSent": notification_sent,
        "notificationEmail": contact_notification_recipient(contact.request_type or "Storefront request"),
    }}
