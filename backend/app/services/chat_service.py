from __future__ import annotations

from datetime import date, time

from app.core.exceptions import BookingConflictError
from app.repositories.booking_repo import BookingRepository
from app.services.booking_flow import merge_and_validate, missing_fields
from app.services.llm import LLMClient
from app.services.memory import BookingDraftStore, ChatMemory
from app.services.prompts import BOOKING_PROMPT
from app.services.rag import RAGPipeline
from app.services.vector_store import SearchHit

TOOLS: list[dict[str, object]] = [
    {
        "type": "function",
        "function": {
            "name": "update_booking_details",
            "description": "Update interview booking details",
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "email": {"type": "string"},
                    "date": {"type": "string", "description": "ISO date YYYY-MM-DD"},
                    "time": {"type": "string", "description": "24-hour time HH:MM"},
                },
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "cancel_booking_flow",
            "description": "Cancel the current booking flow",
            "parameters": {"type": "object", "properties": {}, "additionalProperties": False},
        },
    },
]


class ChatService:
    """Orchestrate booking tools and document-grounded chat."""

    def __init__(
        self,
        llm: LLMClient,
        rag: RAGPipeline,
        memory: ChatMemory,
        drafts: BookingDraftStore,
        bookings: BookingRepository,
    ) -> None:
        self._llm = llm
        self._rag = rag
        self._memory = memory
        self._drafts = drafts
        self._bookings = bookings

    async def chat(self, session_id: str, message: str) -> dict[str, object]:
        history = await self._memory.get(session_id)
        draft = await self._drafts.get(session_id)
        tool_result = await self._llm.complete_with_tools(
            [*history, {"role": "user", "content": message}],
            BOOKING_PROMPT.format(today=date.today().isoformat(), draft=draft),
            TOOLS,
        )
        answer: str
        booking: dict[str, object] = {"status": "none", "missing_fields": [], "booking_id": None}
        calls = tool_result["tool_calls"]
        if calls and calls[0]["name"] == "cancel_booking_flow":
            await self._drafts.clear(session_id)
            answer = "The interview booking has been cancelled."
        elif calls and calls[0]["name"] == "update_booking_details":
            draft, invalid = merge_and_validate(draft, calls[0]["arguments"])
            missing = missing_fields(draft)
            if invalid:
                answer = f"Please correct: {', '.join(invalid)}."
                booking = {"status": "collecting", "missing_fields": missing, "booking_id": None}
                await self._drafts.set(session_id, draft)
            elif missing:
                answer = f"Please provide {', '.join(missing)}."
                booking = {"status": "collecting", "missing_fields": missing, "booking_id": None}
                await self._drafts.set(session_id, draft)
            else:
                try:
                    saved = await self._bookings.create(
                        session_id,
                        draft["name"],
                        draft["email"],
                        date.fromisoformat(draft["date"]),
                        time.fromisoformat(draft["time"]),
                    )
                    answer = f"Your interview is confirmed for {draft['date']} at {draft['time']}."
                    booking = {
                        "status": "confirmed",
                        "missing_fields": [],
                        "booking_id": str(saved.id),
                    }
                    await self._drafts.clear(session_id)
                except BookingConflictError:
                    answer = "That slot is already booked. Please choose another date or time."
                    await self._drafts.set(session_id, draft)
                    booking = {"status": "collecting", "missing_fields": [], "booking_id": None}
        else:
            answer, sources = await self._rag.answer(message, history)
            if draft:
                answer += " Your interview booking is still pending."
            await self._memory.append(
                session_id,
                {"role": "user", "content": message},
                {"role": "assistant", "content": answer},
            )
            return {
                "session_id": session_id,
                "answer": answer,
                "sources": [self._source(hit) for hit in sources],
                "booking": booking,
            }
        await self._memory.append(
            session_id,
            {"role": "user", "content": message},
            {"role": "assistant", "content": answer},
        )
        return {"session_id": session_id, "answer": answer, "sources": [], "booking": booking}

    @staticmethod
    def _source(hit: SearchHit) -> dict[str, object]:
        return {
            "document_id": hit.document_id,
            "filename": hit.filename,
            "chunk_index": hit.chunk_index,
            "score": hit.score,
        }

    async def clear(self, session_id: str) -> None:
        await self._memory.clear(session_id)
        await self._drafts.clear(session_id)
