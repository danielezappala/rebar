import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.core.celery import celery

logger = logging.getLogger(__name__)


def _do_send(to: str, subject: str, body_html: str, body_text: str | None = None) -> None:
    """Send an email via SMTP. Raises on failure."""
    from app.core.config import settings

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to

    if body_text:
        msg.attach(MIMEText(body_text, "plain"))
    msg.attach(MIMEText(body_html, "html"))

    if settings.SMTP_TLS:
        server = smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT)
    else:
        server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT)

    try:
        if settings.SMTP_USER and settings.SMTP_PASSWORD:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.sendmail(settings.SMTP_FROM, [to], msg.as_string())
    finally:
        server.quit()


@celery.task(name="emails.send_email")
def send_email(to: str, subject: str, body_html: str, body_text: str | None = None) -> dict:
    from app.core.config import settings

    if not settings.EMAILS_ENABLED:
        logger.warning("EMAILS_ENABLED=False — email to %s skipped", to)
        return {"sent": False, "reason": "emails_disabled"}

    try:
        _do_send(to, subject, body_html, body_text)
        logger.info("Email sent to %s (subject: %s)", to, subject)
        return {"sent": True, "to": to}
    except Exception as exc:
        logger.exception("Failed to send email to %s: %s", to, exc)
        raise


@celery.task(name="emails.send_welcome_email")
def send_welcome_email(to: str, user_name: str) -> dict:
    subject = f"Benvenuto in Scaffolding, {user_name}!"
    body_html = f"""
    <html><body>
      <h2>Benvenuto, {user_name}!</h2>
      <p>Il tuo account è stato creato con successo.</p>
      <p>Puoi accedere alla piattaforma con il tuo account Google.</p>
    </body></html>
    """
    body_text = f"Benvenuto, {user_name}! Il tuo account è stato creato con successo."
    return send_email.apply_async(
        args=[to, subject, body_html, body_text], queue="emails"
    ).get(timeout=30)


@celery.task(name="emails.send_job_completed_email")
def send_job_completed_email(to: str, job_id: int, task_name: str, status: str) -> dict:
    status_label = {"success": "completato", "failed": "fallito", "cancelled": "annullato"}.get(status, status)
    subject = f"Job #{job_id} {status_label} — {task_name}"
    body_html = f"""
    <html><body>
      <h2>Aggiornamento Job #{job_id}</h2>
      <p>Il job <strong>{task_name}</strong> è <strong>{status_label}</strong>.</p>
    </body></html>
    """
    body_text = f"Job #{job_id} ({task_name}): {status_label}."
    return send_email.apply_async(
        args=[to, subject, body_html, body_text], queue="emails"
    ).get(timeout=30)
