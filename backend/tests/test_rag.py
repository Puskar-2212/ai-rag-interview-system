from __future__ import annotations

import pytest
from fakes import FakeEmbeddingClient, FakeVectorStore

from app.services.rag import RAGPipeline


class RecordingLLM:
    def __init__(self) -> None:
        self.prompts: list[str] = []

    async def complete(self, messages: list[dict[str, str]], system: str) -> str:
        del messages
        self.prompts.append(system)
        return "Answer [1]"


@pytest.mark.asyncio
async def test_rag_uses_context_and_returns_sources() -> None:
    vectors = FakeVectorStore()
    await vectors.upsert(
        [
            (
                "p1",
                [1.0],
                {
                    "document_id": "doc",
                    "filename": "faq.txt",
                    "chunk_index": 2,
                    "text": "Support is open weekdays.",
                },
            )
        ]
    )
    llm = RecordingLLM()
    pipeline = RAGPipeline(FakeEmbeddingClient(), vectors, llm, 4, 0.2)
    answer, sources = await pipeline.answer("When is support open?", [])
    assert answer == "Answer [1]"
    assert sources[0].filename == "faq.txt"
    assert "[1] faq.txt#2: Support is open weekdays." in llm.prompts[0]


@pytest.mark.asyncio
async def test_rag_condenses_follow_up_with_history() -> None:
    class CondensingLLM(RecordingLLM):
        async def complete(self, messages: list[dict[str, str]], system: str) -> str:
            self.prompts.append(system)
            return (
                "What are the weekend support hours?"
                if system.startswith("Rewrite")
                else "No context."
            )

    llm = CondensingLLM()
    pipeline = RAGPipeline(FakeEmbeddingClient(), FakeVectorStore(), llm, 4, 0.2)
    await pipeline.answer(
        "What about weekends?", [{"role": "user", "content": "How are support hours?"}]
    )
    assert llm.prompts[0].startswith("Rewrite")
