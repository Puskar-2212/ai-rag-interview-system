from __future__ import annotations

from datetime import date, timedelta

from app.services.booking_flow import merge_and_validate
from app.services.chunking import ChunkingStrategy, get_chunker


def test_factory_returns_each_chunking_strategy() -> None:
    assert get_chunker(ChunkingStrategy.FIXED).chunk("A sentence.") == ["A sentence."]
    assert get_chunker(ChunkingStrategy.SENTENCE).chunk("A sentence.") == ["A sentence."]


def test_booking_drops_invalid_name_and_time() -> None:
    next_day = (date.today() + timedelta(days=1)).isoformat()
    draft, invalid = merge_and_validate(
        {"name": "Ada Lovelace", "time": "09:00"},
        {"name": "A", "time": "25:99", "date": next_day},
    )
    assert draft == {"date": next_day}
    assert invalid == ["name", "time"]
