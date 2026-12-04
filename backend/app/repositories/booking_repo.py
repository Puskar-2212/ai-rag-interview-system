from __future__ import annotations

from datetime import date, time

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import BookingConflictError
from app.models.booking import Booking


class BookingRepository:
    """Persistence operations for confirmed bookings."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, session_id: str, name: str, email: str, day: date, at: time) -> Booking:
        booking = Booking(
            session_id=session_id, name=name, email=email, interview_date=day, interview_time=at
        )
        self._session.add(booking)
        try:
            await self._session.commit()
        except IntegrityError as exc:
            await self._session.rollback()
            raise BookingConflictError(
                "That interview slot is already booked. Please choose another time."
            ) from exc
        await self._session.refresh(booking)
        return booking

    async def list(self, limit: int, offset: int, email: str | None) -> tuple[list[Booking], int]:
        query = select(Booking)
        count_query = select(func.count()).select_from(Booking)
        if email:
            query = query.where(Booking.email == email)
            count_query = count_query.where(Booking.email == email)
        rows = await self._session.scalars(
            query.order_by(Booking.created_at.desc()).limit(limit).offset(offset)
        )
        total = int(await self._session.scalar(count_query) or 0)
        return list(rows), total
