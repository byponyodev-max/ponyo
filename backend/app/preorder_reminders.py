"""Signed links for one-time preorder deadline reminders."""

from datetime import datetime, timezone
from urllib.parse import quote
from uuid import UUID

import jwt

from app.config import get_settings
from app.models import ProductPreorderReminder


def consent_timestamp(reminder: ProductPreorderReminder) -> int:
    created_at = reminder.created_at
    created_at = created_at.replace(tzinfo=timezone.utc) if created_at.tzinfo is None else created_at.astimezone(timezone.utc)
    elapsed = created_at - datetime(1970, 1, 1, tzinfo=timezone.utc)
    return elapsed.days * 86_400_000_000 + elapsed.seconds * 1_000_000 + elapsed.microseconds


def unsubscribe_token(reminder: ProductPreorderReminder) -> str:
    settings = get_settings()
    return jwt.encode({
        "iss": settings.jwt_issuer,
        "sub": str(reminder.id),
        "purpose": "preorder-reminder-unsubscribe",
        "consentAt": consent_timestamp(reminder),
        "iat": datetime.now(timezone.utc),
    }, settings.jwt_secret, algorithm="HS256")


def unsubscribe_url(reminder: ProductPreorderReminder) -> str:
    settings = get_settings()
    token = quote(unsubscribe_token(reminder), safe="")
    return f"{settings.storefront_base_url.rstrip('/')}/preorder-reminders/unsubscribe?token={token}"


def subscription_from_unsubscribe_token(token: str) -> tuple[UUID, int]:
    settings = get_settings()
    payload = jwt.decode(
        token,
        settings.jwt_secret,
        algorithms=["HS256"],
        issuer=settings.jwt_issuer,
        options={"require": ["sub", "iss", "iat"]},
    )
    if payload.get("purpose") != "preorder-reminder-unsubscribe":
        raise jwt.InvalidTokenError("Invalid preorder reminder unsubscribe purpose.")
    if not isinstance(payload.get("consentAt"), int):
        raise jwt.InvalidTokenError("Invalid preorder reminder consent timestamp.")
    try:
        reminder_id = UUID(payload["sub"])
    except (ValueError, TypeError, AttributeError) as error:
        raise jwt.InvalidTokenError("Invalid preorder reminder ID.") from error
    return reminder_id, payload["consentAt"]
