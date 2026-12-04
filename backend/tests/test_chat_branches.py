from __future__ import annotations

from datetime import date, timedelta
from typing import cast

import pytest
from test_booking_conversation import FakeBookings, FakeDrafts, FakeLLM, FakeMemory, FakeRag

from app.core.exceptions import BookingConflictError
from app.services.chat_service import ChatService


class ConflictingBookings:
    async def create(self, session_id: str, name: str, email: str, day: date, at: object) -> object:
        del session_id, name, email, day, at
        raise BookingConflictError("slot taken")


@pytest.mark.asyncio
async def test_chat_can_cancel_a_booking_draft() -> None:
    drafts = FakeDrafts()
    drafts.values["s"] = {"name": "Ada"}
    service = ChatService(
        FakeLLM([{"tool_calls": [{"name": "cancel_booking_flow", "arguments": {}}], "text": None}]),
        FakeRag(),
        FakeMemory(),
        drafts,
        FakeBookings(),
    )
    response = await service.chat("s", "Cancel that")
    assert response["answer"] == "The interview booking has been cancelled."
    assert "s" not in drafts.values


@pytest.mark.asyncio
async def test_chat_answers_unrelated_question_and_reminds_booking_is_pending() -> None:
    drafts = FakeDrafts()
    drafts.values["s"] = {"name": "Ada"}
    memory = FakeMemory()
    service = ChatService(
        FakeLLM([{"tool_calls": [], "text": "Tell me more."}]),
        FakeRag(),
        memory,
        drafts,
        FakeBookings(),
    )
    response = await service.chat("s", "What does the document say?")
    assert "still pending" in str(response["answer"])
    assert response["sources"] == []
    assert len(memory.messages["s"]) == 2


@pytest.mark.asyncio
async def test_chat_reports_duplicate_booking_slot() -> None:
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    drafts = FakeDrafts()
    drafts.values["s"] = {
        "name": "Ada Lovelace",
        "email": "ada@example.com",
        "date": tomorrow,
        "time": "14:30",
    }
    service = ChatService(
        FakeLLM(
            [{"tool_calls": [{"name": "update_booking_details", "arguments": {}}], "text": None}]
        ),
        FakeRag(),
        FakeMemory(),
        drafts,
        cast(FakeBookings, ConflictingBookings()),
    )
    response = await service.chat("s", "Confirm this slot")
    assert "already booked" in str(response["answer"])
    assert response["booking"]["status"] == "collecting"  # type: ignore[index]
