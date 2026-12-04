from __future__ import annotations

from datetime import date, timedelta

import pytest

from app.core.exceptions import UnsupportedFileTypeError
from app.services.booking_flow import merge_and_validate, missing_fields
from app.services.chunking import FixedSizeChunker, SentenceChunker
from app.services.extraction import DocumentTextExtractor


def test_fixed_size_respects_window_and_overlap() -> None:
    chunks = FixedSizeChunker(size=10, overlap=2).chunk("abcdefghijklmnop")
    assert chunks == ["abcdefghij", "ijklmnop"]


def test_chunkers_handle_empty_and_long_sentence() -> None:
    assert FixedSizeChunker().chunk("  ") == []
    assert SentenceChunker(max_chars=5).chunk("abcdefghijk") == ["abcde", "fghij", "k"]


def test_sentence_chunker_packs_and_overlaps() -> None:
    assert SentenceChunker(15).chunk("One. Two. Three.") == ["One. Two.", "Two. Three."]


def test_chunker_rejects_invalid_sizes() -> None:
    with pytest.raises(ValueError):
        FixedSizeChunker(4, 4)
    with pytest.raises(ValueError):
        SentenceChunker(0)


@pytest.mark.asyncio
async def test_text_extractor_txt_fallback_and_unsupported() -> None:
    extractor = DocumentTextExtractor()
    assert await extractor.extract("x.txt", b"hello") == "hello"
    assert await extractor.extract("x.txt", b"caf\xe9") == "café"
    with pytest.raises(UnsupportedFileTypeError):
        await extractor.extract("x.doc", b"x")


def test_booking_draft_merges_and_validates() -> None:
    today = date.today()
    draft, invalid = merge_and_validate(
        {},
        {
            "name": "Ada Lovelace",
            "email": "bad",
            "date": (today + timedelta(days=1)).isoformat(),
            "time": "09:30",
        },
        today,
    )
    assert set(draft) == {"name", "date", "time"}
    assert invalid == ["email"]
    assert missing_fields(draft) == ["email"]


def test_booking_rejects_past_date_and_accepts_email() -> None:
    today = date.today()
    draft, invalid = merge_and_validate(
        {}, {"email": "person@example.com", "date": (today - timedelta(days=1)).isoformat()}, today
    )
    assert draft == {"email": "person@example.com"}
    assert invalid == ["date"]
