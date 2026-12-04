from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.embeddings import OpenAIEmbeddingClient


class FakeOpenAIEmbeddings:
    def __init__(self) -> None:
        self.batch_sizes: list[int] = []

    async def create(self, model: str, input: list[str]) -> SimpleNamespace:
        del model
        self.batch_sizes.append(len(input))
        data = [
            SimpleNamespace(index=index, embedding=[float(index)])
            for index in reversed(range(len(input)))
        ]
        return SimpleNamespace(data=data)


@pytest.mark.asyncio
async def test_openai_embeddings_batch_and_sort_results() -> None:
    client = object.__new__(OpenAIEmbeddingClient)
    api = FakeOpenAIEmbeddings()
    client._client = SimpleNamespace(embeddings=api)
    client._model = "test"
    client._batch_size = 2
    vectors = await client.embed(["a", "b", "c"])
    assert api.batch_sizes == [2, 1]
    assert vectors == [[0.0], [1.0], [0.0]]
    assert await client.embed_one("a") == [0.0]
