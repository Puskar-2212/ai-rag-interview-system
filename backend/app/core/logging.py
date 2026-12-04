from __future__ import annotations

import logging
import sys


def configure_logging(level: str) -> None:
    """Configure structured JSON logging without request or document contents."""
    logging.basicConfig(
        level=level.upper(),
        stream=sys.stdout,
        format='{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","message":"%(message)s"}',
        force=True,
    )
