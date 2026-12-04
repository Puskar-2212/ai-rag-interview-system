from __future__ import annotations

import json
from typing import TypedDict

from redis.asyncio import Redis


class Message(TypedDict):
    role: str
    content: str


class ChatMemory:
    """Redis-backed chat history with bounded length and TTL refresh."""

    def __init__(self, redis: Redis, max_messages: int, ttl_seconds: int) -> None:
        self._redis = redis
        self._max_messages = max_messages
        self._ttl = ttl_seconds

    @staticmethod
    def _key(session_id: str) -> str:
        return f"chat:{session_id}"

    async def get(self, session_id: str) -> list[Message]:
        values = await self._redis.lrange(self._key(session_id), 0, -1)
        return [json.loads(value) for value in values]

    async def append(self, session_id: str, *messages: Message) -> None:
        key = self._key(session_id)
        async with self._redis.pipeline(transaction=True) as pipeline:
            for message in messages:
                pipeline.rpush(key, json.dumps(message))
            pipeline.ltrim(key, -self._max_messages, -1)
            pipeline.expire(key, self._ttl)
            await pipeline.execute()

    async def clear(self, session_id: str) -> None:
        await self._redis.delete(self._key(session_id))


class BookingDraftStore:
    """Redis-backed booking draft storage."""

    def __init__(self, redis: Redis, ttl_seconds: int) -> None:
        self._redis = redis
        self._ttl = ttl_seconds

    async def get(self, session_id: str) -> dict[str, str]:
        value = await self._redis.get(f"booking:{session_id}")
        return json.loads(value) if value else {}

    async def set(self, session_id: str, draft: dict[str, str]) -> None:
        await self._redis.set(f"booking:{session_id}", json.dumps(draft), ex=self._ttl)

    async def clear(self, session_id: str) -> None:
        await self._redis.delete(f"booking:{session_id}")
