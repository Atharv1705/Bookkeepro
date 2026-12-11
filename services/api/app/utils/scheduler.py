"""
scheduler.py — Daily background job to send filing deadline reminders.

Checks for deadlines that are 7 days or 1 day away and sends reminder emails
to both the user and all admins/super-admins.
"""

import html
import logging
from datetime import date, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

logger = logging.getLogger(__name__)

_scheduler = BackgroundScheduler(timezone="UTC")


def _run_deadline_reminders():
    """Check all upcoming deadlines and dispatch reminder emails."""
    # Import inside to avoid circular imports at module load
    from app.db import SessionLocal
    from app.models import FilingDeadline, PersonalDocument, BusinessDocument, User, UserRole
    from app.utils.emailer import send_email
    import asyncio

    db = SessionLocal()
    try:
        today = date.today()
        thresholds = [
            (7, "notified_7d", "7 days"),
            (1, "notified_1d", "1 day"),
        ]

        # Fallback admin list when a client has no assigned admin
        all_admins = db.query(User).filter(
            User.role.in_([UserRole.admin, UserRole.super_admin])
        ).all()

        async def _dispatch_reminders():
            for days_out, flag_col, label in thresholds:
                target_date = today + timedelta(days=days_out)
                deadlines = (
                    db.query(FilingDeadline)
                    .filter(
                        FilingDeadline.deadline_date == target_date,
                        getattr(FilingDeadline, flag_col) == False,
                    )
                    .all()
                )

                for dl in deadlines:
                    user = db.query(User).filter(User.id == dl.user_id).first()
                    if not user:
                        continue

                    model_cls = PersonalDocument if dl.doc_type == "personal" else BusinessDocument
                    has_filed = db.query(model_cls.id).filter(
                        model_cls.user_id == user.id,
                        model_cls.deleted_at == None,
                        model_cls.review_status == "filed",
                    ).first()
                    has_open = db.query(model_cls.id).filter(
                        model_cls.user_id == user.id,
                        model_cls.deleted_at == None,
                        model_cls.review_status != "filed",
                    ).first()
                    if has_filed and not has_open:
                        db.delete(dl)
                        db.commit()
                        logger.info(
                            "Closed filed %s deadline for user %s without reminder.",
                            dl.doc_type, dl.user_id,
                        )
                        continue

                    doc_label = html.escape(dl.doc_type.capitalize())
                    safe_name = html.escape(user.name or "Sir/Ma'am")
                    safe_display = html.escape(user.name or user.email or "")
                    safe_email = html.escape(user.email or "")

                    # Email to user
                    user_body = f"""
                    <p>Dear {safe_name},</p>
                    <p>This is a reminder that your <strong>{doc_label} document filing deadline</strong>
                    is in <strong>{label}</strong> ({dl.deadline_date.strftime('%B %d, %Y')}).</p>
                    <p>Please ensure all outstanding actions are completed before the deadline.</p>
                    <p>Kind regards,<br><strong>Support Team</strong></p>
                    """
                    await send_email(
                        to=user.email,
                        subject=f"Reminder: {dl.doc_type.capitalize()} Filing Deadline in {label}",
                        body=user_body,
                    )

                    # Scope admin reminder to assigned admin when present
                    recipient_admins = all_admins
                    if user.assigned_admin_id:
                        assigned = next((a for a in all_admins if a.id == user.assigned_admin_id), None)
                        if assigned:
                            recipient_admins = [assigned]

                    admin_body = f"""
                    <p>Admin Notice:</p>
                    <p>The <strong>{doc_label} filing deadline</strong> for client
                    <strong>{safe_display}</strong> ({safe_email}) is in
                    <strong>{label}</strong> ({dl.deadline_date.strftime('%B %d, %Y')}).</p>
                    <p>Please review the client's status and take any necessary action.</p>
                    <p><strong>Admin System</strong></p>
                    """
                    for admin_user in recipient_admins:
                        await send_email(
                            to=admin_user.email,
                            subject=f"Admin Reminder: {user.email} — {dl.doc_type.capitalize()} Deadline in {label}",
                            body=admin_body,
                        )

                    # Mark as notified
                    setattr(dl, flag_col, True)
                    db.commit()

                    logger.info(
                        "Sent %s deadline reminder for user %s (%s)",
                        label, dl.user_id, dl.doc_type,
                    )

        asyncio.run(_dispatch_reminders())
    except Exception as exc:
        logger.error("Deadline reminder job failed: %s", exc)
    finally:
        db.close()


def start_scheduler():
    """Start the APScheduler. Called once at application startup."""
    if _scheduler.running:
        return

    # Run every day at 08:00 UTC
    _scheduler.add_job(
        _run_deadline_reminders,
        trigger=CronTrigger(hour=8, minute=0, timezone="UTC"),
        id="filing_deadline_reminders",
        replace_existing=True,
        misfire_grace_time=3600,  # If the server was down, run if missed by < 1 hr
    )
    _scheduler.start()
    logger.info("APScheduler started — filing deadline reminders active.")


def stop_scheduler():
    """Gracefully stop the scheduler at application shutdown."""
    if _scheduler.running:
        _scheduler.shutdown(wait=False)
        logger.info("APScheduler stopped.")
