import logging
from typing import Any

from app.security.redaction import redact_mapping


class RedactingLogger:
    def __init__(self, logger: logging.Logger) -> None:
        self._logger = logger

    def info(self, message: str, **extra: Any) -> None:
        self._logger.info(message, extra={"fields": redact_mapping(extra)})

    def warning(self, message: str, **extra: Any) -> None:
        self._logger.warning(message, extra={"fields": redact_mapping(extra)})

    def error(self, message: str, **extra: Any) -> None:
        self._logger.error(message, extra={"fields": redact_mapping(extra)})


def get_logger(name: str) -> RedactingLogger:
    logging.basicConfig(level=logging.INFO)
    return RedactingLogger(logging.getLogger(name))

