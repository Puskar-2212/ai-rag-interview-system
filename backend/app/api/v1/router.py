from fastapi import APIRouter

from app.api.v1 import bookings, chat, ingestion

router = APIRouter()
router.include_router(ingestion.router, tags=["documents"])
router.include_router(chat.router, tags=["chat"])
router.include_router(bookings.router, tags=["bookings"])
