from datetime import date, datetime, timedelta, timezone

import pytest
from sqlalchemy import func, select

from app.config import settings
from app.email_queue import _content, send_one
from app.models import EmailNotification, Product, ProductPreorderReminder
from app.preorder_reminders import unsubscribe_token
from app.reservation_expiry import enqueue_due_preorder_deadline_reminders
from test_api import add_product, csrf_token, safe_auth_email_and_cookies, test_client


@pytest.mark.asyncio
async def test_guest_can_opt_in_and_duplicate_submissions_are_idempotent(test_client):
    client, factory = test_client
    product_id, _ = await add_product(factory)
    async with factory() as db:
        product = await db.get(Product, product_id)
        product.reservations_open = True
        product.reservation_deadline = datetime.now(timezone.utc).date() + timedelta(days=1)
        product.production_status = "collecting"
        await db.commit()

    headers = {"X-CSRF-Token": await csrf_token(client)}
    payload = {"email": "  Plush.Friend@Example.com "}
    first = await client.post(f"/v1/products/{product_id}/preorder-reminders", headers=headers, json=payload)
    second = await client.post(f"/v1/products/{product_id}/preorder-reminders", headers=headers, json=payload)

    assert first.status_code == second.status_code == 200
    assert first.json()["data"]["accepted"] is True
    async with factory() as db:
        reminder = await db.scalar(select(ProductPreorderReminder))
        assert reminder.email == "plush.friend@example.com"
        assert await db.scalar(select(func.count()).select_from(ProductPreorderReminder)) == 1


@pytest.mark.asyncio
async def test_guest_cannot_opt_in_after_reservations_close(test_client):
    client, factory = test_client
    product_id, _ = await add_product(factory)
    async with factory() as db:
        product = await db.get(Product, product_id)
        product.reservation_deadline = date.today() - timedelta(days=1)
        product.production_status = "target_missed"
        await db.commit()

    response = await client.post(
        f"/v1/products/{product_id}/preorder-reminders",
        headers={"X-CSRF-Token": await csrf_token(client)},
        json={"email": "friend@example.com"},
    )

    assert response.status_code == 409


@pytest.mark.asyncio
async def test_due_reminder_is_queued_once_and_cancelled_after_unsubscribe(test_client, monkeypatch):
    _, factory = test_client
    now = datetime(2026, 11, 11, 12, tzinfo=timezone.utc)
    product_id, _ = await add_product(factory)
    async with factory() as db:
        product = await db.get(Product, product_id)
        product.reservations_open = True
        product.reservation_deadline = now.date()
        product.production_status = "collecting"
        reminder = ProductPreorderReminder(product_id=product_id, email="friend@example.com")
        db.add(reminder)
        await db.commit()
        reminder_id = reminder.id

    monkeypatch.setattr(settings, "storefront_base_url", "https://shop.example.test")
    monkeypatch.setattr("app.preorder_reminders.get_settings", lambda: settings)
    async with factory() as db:
        assert await enqueue_due_preorder_deadline_reminders(db, now) == 1
    async with factory() as db:
        assert await enqueue_due_preorder_deadline_reminders(db, now) == 0
        notification = await db.scalar(select(EmailNotification))
        assert notification.template == "preorder_deadline_reminder"
        assert notification.payload["productUrl"] == f"https://shop.example.test/products/test-bunny"
        reminder = await db.get(ProductPreorderReminder, reminder_id)
        assert reminder.sent_at is not None
        reminder.active = False
        await db.commit()

    sent = []

    async def capture(*args, **_kwargs):
        sent.append(args)
        return True

    monkeypatch.setattr("app.email_queue.send_transactional_email", capture)
    async with factory() as db:
        assert await send_one(db) is True
    assert sent == []
    async with factory() as db:
        notification = await db.scalar(select(EmailNotification))
        assert notification.status == "cancelled"


def test_preorder_reminder_email_escapes_product_and_includes_stop_link():
    notification = EmailNotification(template="preorder_deadline_reminder", payload={
        "productName": "Plush <Bunny>",
        "productUrl": "https://shop.example.test/products/bunny",
        "reservationDeadline": "2026-11-11",
        "unsubscribeUrl": "https://shop.example.test/preorder-reminders/unsubscribe?token=signed-token",
    })

    subject, text, html = _content(notification)

    assert subject == "A reminder: Plush <Bunny> preorder closes soon"
    assert "within the next 24 hours" in text
    assert "Stop this reminder: https://shop.example.test/preorder-reminders/unsubscribe?token=signed-token" in text
    assert "Plush &lt;Bunny&gt;" in html
    assert 'href="https://shop.example.test/preorder-reminders/unsubscribe?token=signed-token"' in html


@pytest.mark.asyncio
async def test_unsubscribe_token_deactivates_only_its_consent(test_client, monkeypatch):
    client, factory = test_client
    product_id, _ = await add_product(factory)
    async with factory() as db:
        reminder = ProductPreorderReminder(product_id=product_id, email="friend@example.com")
        db.add(reminder)
        await db.commit()
        token = unsubscribe_token(reminder)
        reminder.created_at = reminder.created_at + timedelta(seconds=1)
        await db.commit()

    monkeypatch.setattr("app.preorder_reminders.get_settings", lambda: settings)
    stale = await client.post("/v1/preorder-reminders/unsubscribe", json={"token": token})
    assert stale.status_code == 400

    async with factory() as db:
        reminder = await db.scalar(select(ProductPreorderReminder))
        token = unsubscribe_token(reminder)
    response = await client.post("/v1/preorder-reminders/unsubscribe", json={"token": token})
    assert response.status_code == 200
    async with factory() as db:
        reminder = await db.scalar(select(ProductPreorderReminder))
        assert reminder.active is False
