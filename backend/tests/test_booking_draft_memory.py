from __future__ import annotations

import pytest
from fakeredis.aioredis import FakeRedis

from app.services.memory import BookingDraftStore


@pytest.mark.asyncio
async def test_booking_draft_store_round_trip_and_expiry() -> None:
    redis = FakeRedis(decode_responses=True)
    store = BookingDraftStore(redis, ttl_seconds=60)
    assert await store.get("s2") == {}
    await store.set("s2", {"name": "Ada"})
    assert await store.get("s2") == {"name": "Ada"}
    assert await redis.ttl("booking:s2") > 0
    await store.clear("s2")
    assert await store.get("s2") == {}
