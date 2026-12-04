from __future__ import annotations

from app.services.embeddings import EmbeddingClient
from app.services.llm import LLMClient
from app.services.prompts import CONDENSE_PROMPT, SYSTEM_RAG_PROMPT
from app.services.vector_store import SearchHit, VectorStore


class RAGPipeline:
    """Hand-written retrieval, prompt construction, generation, and memory."""

    def __init__(
        self,
        embeddings: EmbeddingClient,
        vector_store: VectorStore,
        llm: LLMClient,
        top_k: int,
        min_score: float,
    ) -> None:
        self._embeddings = embeddings
        self._vectors = vector_store
        self._llm = llm
        self._top_k = top_k
        self._min_score = min_score

    async def answer(
        self, message: str, history: list[dict[str, str]]
    ) -> tuple[str, list[SearchHit]]:
        standalone = message
        if history:
            standalone = await self._llm.complete(
                [*history, {"role": "user", "content": message}], CONDENSE_PROMPT
            )
        query_vector = await self._embeddings.embed_one(standalone)
        sources = await self._vectors.search(query_vector, self._top_k, self._min_score)
        context = "\n\n".join(
            f"[{index}] {hit.filename}#{hit.chunk_index}: {hit.text}"
            for index, hit in enumerate(sources, 1)
        )
        system = f"{SYSTEM_RAG_PROMPT}\n\nDocument context:\n{context or '(no matching documents)'}"
        answer = await self._llm.complete([*history, {"role": "user", "content": message}], system)
        return answer, sources
