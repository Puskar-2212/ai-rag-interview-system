from __future__ import annotations

import pytest
from fakeredis.aioredis import FakeRedis

from app.services.memory import ChatMemory


@pytest.mark.asyncio
async def test_memory_appends_trims_refreshes_ttl_and_clears() -> None:
    redis = FakeRedis(decode_responses=True)
    memory = ChatMemory(redis, max_messages=2, ttl_seconds=60)
    await memory.append(
        "s1", {"role": "user", "content": "one"}, {"role": "assistant", "content": "two"}
    )
    await memory.append("s1", {"role": "user", "content": "three"})
    messages = await memory.get("s1")
    assert [item["content"] for item in messages] == ["two", "three"]
    assert await redis.ttl("chat:s1") > 0
    await memory.clear("s1")
    assert await memory.get("s1") == []
