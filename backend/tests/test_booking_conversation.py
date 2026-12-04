from __future__ import annotations

from datetime import date, timedelta

import pytest

from app.services.chat_service import ChatService


class FakeLLM:
    def __init__(self, outputs: list[dict[str, object]]) -> None:
        self.outputs = outputs

    async def complete_with_tools(
        self, messages: list[dict[str, str]], system: str, tools: list[dict[str, object]]
    ) -> dict[str, object]:
        del messages, system, tools
        return self.outputs.pop(0)

    async def complete(self, messages: list[dict[str, str]], system: str) -> str:
        del messages, system
        return "No answer in documents."


class FakeRag:
    async def answer(self, message: str, history: list[dict[str, str]]) -> tuple[str, list[object]]:
        del message, history
        return "No answer in documents.", []


class FakeMemory:
    def __init__(self) -> None:
        self.messages: dict[str, list[dict[str, str]]] = {}

    async def get(self, session_id: str) -> list[dict[str, str]]:
        return self.messages.get(session_id, [])

    async def append(self, session_id: str, *messages: dict[str, str]) -> None:
        self.messages.setdefault(session_id, []).extend(messages)

    async def clear(self, session_id: str) -> None:
        self.messages.pop(session_id, None)


class FakeDrafts:
    def __init__(self) -> None:
        self.values: dict[str, dict[str, str]] = {}

    async def get(self, session_id: str) -> dict[str, str]:
        return self.values.get(session_id, {})

    async def set(self, session_id: str, draft: dict[str, str]) -> None:
        self.values[session_id] = draft

    async def clear(self, session_id: str) -> None:
        self.values.pop(session_id, None)


class FakeBookings:
    async def create(self, session_id: str, name: str, email: str, day: date, at: object) -> object:
        return type("Booking", (), {"id": "booking-id"})()


@pytest.mark.asyncio
async def test_booking_collection_confirms_and_stores_conversation() -> None:
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    llm = FakeLLM(
        [
            {
                "tool_calls": [
                    {
                        "name": "update_booking_details",
                        "arguments": {
                            "name": "Ada Lovelace",
                            "email": None,
                            "date": tomorrow,
                            "time": None,
                        },
                    }
                ],
                "text": None,
            },
            {
                "tool_calls": [
                    {
                        "name": "update_booking_details",
                        "arguments": {
                            "name": None,
                            "email": "ada@example.com",
                            "date": None,
                            "time": "14:30",
                        },
                    }
                ],
                "text": None,
            },
        ]
    )
    memory, drafts = FakeMemory(), FakeDrafts()
    service = ChatService(llm, FakeRag(), memory, drafts, FakeBookings())  # type: ignore[arg-type]
    first = await service.chat("s", "I want to book an interview")
    assert first["booking"]["status"] == "collecting"  # type: ignore[index]
    second = await service.chat("s", "My email is ada@example.com and time 14:30")
    assert second["booking"]["status"] == "confirmed"  # type: ignore[index]
    assert second["booking"]["booking_id"] == "booking-id"  # type: ignore[index]
    assert len(memory.messages["s"]) == 4
    assert "s" not in drafts.values
