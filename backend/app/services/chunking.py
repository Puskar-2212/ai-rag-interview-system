from __future__ import annotations

import re
from abc import ABC, abstractmethod
from enum import Enum


class ChunkingStrategy(str, Enum):
    """Available document chunking strategies."""

    FIXED = "fixed"
    SENTENCE = "sentence"


class Chunker(ABC):
    """Interface for splitting text into retrieval units."""

    @abstractmethod
    def chunk(self, text: str) -> list[str]:
        """Split text into non-empty chunks."""


class FixedSizeChunker(Chunker):
    """Split text into overlapping character windows."""

    def __init__(self, size: int = 800, overlap: int = 100) -> None:
        if size <= 0 or overlap < 0 or overlap >= size:
            raise ValueError("size must be positive and overlap must be in [0, size)")
        self.size = size
        self.overlap = overlap

    def chunk(self, text: str) -> list[str]:
        cleaned = text.strip()
        if not cleaned:
            return []
        step = self.size - self.overlap
        return [
            part.strip()
            for start in range(0, len(cleaned), step)
            if (part := cleaned[start : start + self.size].strip())
        ]


class SentenceChunker(Chunker):
    """Pack complete sentences with one sentence of inter-chunk overlap."""

    _splitter = re.compile(r"(?<=[.!?])\s+")

    def __init__(self, max_chars: int = 800) -> None:
        if max_chars <= 0:
            raise ValueError("max_chars must be positive")
        self.max_chars = max_chars

    def chunk(self, text: str) -> list[str]:
        sentences = [item.strip() for item in self._splitter.split(text.strip()) if item.strip()]
        if not sentences:
            return []
        expanded: list[str] = []
        for sentence in sentences:
            if len(sentence) <= self.max_chars:
                expanded.append(sentence)
            else:
                expanded.extend(
                    sentence[start : start + self.max_chars]
                    for start in range(0, len(sentence), self.max_chars)
                )
        result: list[str] = []
        current = ""
        previous = ""
        for sentence in expanded:
            candidate = f"{current} {sentence}".strip() if current else sentence
            if current and len(candidate) > self.max_chars:
                result.append(current)
                current = f"{previous} {sentence}".strip()
                if len(current) > self.max_chars:
                    current = sentence
            else:
                current = candidate
            previous = sentence
        if current:
            result.append(current)
        return result


def get_chunker(strategy: ChunkingStrategy) -> Chunker:
    """Construct a chunker for the requested strategy."""
    return FixedSizeChunker() if strategy is ChunkingStrategy.FIXED else SentenceChunker()
