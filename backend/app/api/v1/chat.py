from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import create_chat_service, get_settings_dependency
from app.core.config import Settings
from app.db.session import get_session
from app.repositories.booking_repo import BookingRepository
from app.schemas.chat import ChatRequest, ChatResponse

router = APIRouter()


@router.post("/chat", response_model=ChatResponse)
async def chat(
    body: ChatRequest,
    request: Request,
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings_dependency),
) -> ChatResponse:
    """Respond to a document question or booking request."""
    service = create_chat_service(request, BookingRepository(session), settings)
    return ChatResponse.model_validate(await service.chat(body.session_id, body.message))


@router.delete("/chat/{session_id}", status_code=204)
async def clear_chat(
    session_id: str, request: Request, settings: Settings = Depends(get_settings_dependency)
) -> Response:
    """Clear the chat history and active booking draft."""
    service = create_chat_service(request, object(), settings)
    await service.clear(session_id)
    return Response(status_code=204)
