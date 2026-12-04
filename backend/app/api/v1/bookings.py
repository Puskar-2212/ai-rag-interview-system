from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session
from app.repositories.booking_repo import BookingRepository
from app.schemas.booking import BookingListResponse

router = APIRouter()


@router.get("/bookings", response_model=BookingListResponse)
async def list_bookings(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    email: str | None = Query(None, max_length=320),
    session: AsyncSession = Depends(get_session),
) -> BookingListResponse:
    """List confirmed bookings, optionally filtered by email."""
    items, total = await BookingRepository(session).list(limit, offset, email)
    return BookingListResponse(items=items, total=total, limit=limit, offset=offset)
