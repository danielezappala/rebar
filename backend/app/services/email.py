import logging
from app.core.config import settings

logger = logging.getLogger(__name__)


class EmailService:
    def is_configured(self) -> bool:
        return settings.EMAILS_ENABLED

    def send_test_email(self, to: str) -> dict:
        from app.tasks.email_tasks import send_email

        subject = "Test email — Scaffolding"
        body_html = """
        <html><body>
          <h2>Test Email</h2>
          <p>Questa è una email di test inviata dallo Scaffolding Gestionale.</p>
          <p>Se hai ricevuto questo messaggio, la configurazione SMTP è corretta.</p>
        </body></html>
        """
        body_text = "Test email dallo Scaffolding. Se la ricevi, la configurazione SMTP è corretta."

        task = send_email.apply_async(
            args=[to, subject, body_html, body_text],
            queue="emails",
        )
        logger.info("Test email queued to %s (task_id=%s)", to, task.id)
        return {"queued": True, "to": to, "task_id": task.id}

    def get_status(self) -> dict:
        return {
            "emails_enabled": settings.EMAILS_ENABLED,
            "smtp_host": settings.SMTP_HOST,
            "smtp_port": settings.SMTP_PORT,
            "smtp_from": settings.SMTP_FROM,
            "smtp_tls": settings.SMTP_TLS,
            "smtp_auth": settings.SMTP_USER is not None,
        }
