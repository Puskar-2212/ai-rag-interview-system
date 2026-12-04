from __future__ import annotations

from typing import Protocol


class EmbeddingClient(Protocol):
    """Provider-independent text embedding interface."""

    async def embed(self, texts: list[str]) -> list[list[float]]: ...
    async def embed_one(self, text: str) -> list[float]: ...


class OpenAIEmbeddingClient:
    """OpenAI embedding adapter with bounded batches and SDK retries."""

    def __init__(self, api_key: str, model: str, batch_size: int = 64) -> None:
        from openai import AsyncOpenAI

        self._client = AsyncOpenAI(api_key=api_key, max_retries=3, timeout=45.0)
        self._model = model
        self._batch_size = batch_size

    async def embed(self, texts: list[str]) -> list[list[float]]:
        vectors: list[list[float]] = []
        for start in range(0, len(texts), self._batch_size):
            response = await self._client.embeddings.create(
                model=self._model, input=texts[start : start + self._batch_size]
            )
            vectors.extend(
                [item.embedding for item in sorted(response.data, key=lambda item: item.index)]
            )
        return vectors

    async def embed_one(self, text: str) -> list[float]:
        result = await self.embed([text])
        return result[0]
