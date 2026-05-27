from __future__ import annotations

import smtplib
from email.message import EmailMessage

from app.core.config import get_settings


class EmailDelivery:
    def send_otp(self, *, to_email: str, code: str) -> None:
        raise NotImplementedError


class ConsoleEmailDelivery(EmailDelivery):
    def send_otp(self, *, to_email: str, code: str) -> None:
        print(f"[local-email-otp] to={to_email} code={code}")


class SmtpEmailDelivery(EmailDelivery):
    def send_otp(self, *, to_email: str, code: str) -> None:
        settings = get_settings()
        message = EmailMessage()
        message["Subject"] = "QuanTriTaiChinh login code"
        message["From"] = settings.email_from
        message["To"] = to_email
        message.set_content(f"Your login code is {code}. It expires in {settings.otp_ttl_seconds // 60} minutes.")

        with smtplib.SMTP(settings.email_smtp_host, settings.email_smtp_port, timeout=10) as smtp:
            if settings.email_smtp_username:
                smtp.starttls()
                smtp.login(settings.email_smtp_username, settings.email_smtp_password)
            smtp.send_message(message)


def get_email_delivery() -> EmailDelivery:
    if get_settings().email_delivery_mode == "smtp":
        return SmtpEmailDelivery()
    return ConsoleEmailDelivery()

