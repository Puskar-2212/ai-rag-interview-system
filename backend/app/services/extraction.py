from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Protocol

from pypdf import PdfReader


class TextExtractor(Protocol):
    """Extract text from a supported document asynchronously."""

    async def extract(self, filename: str, content: bytes) -> str: ...


class DocumentTextExtractor:
    """Extract UTF text or PDF page text based on the filename extension."""

    async def extract(self, filename: str, content: bytes) -> str:
        suffix = Path(filename).suffix.lower()
        if suffix == ".txt":
            try:
                return content.decode("utf-8-sig").strip()
            except UnicodeDecodeError:
                return content.decode("latin-1").strip()
        if suffix == ".pdf":
            return await asyncio.to_thread(self._extract_pdf, content)
        from app.core.exceptions import UnsupportedFileTypeError

        raise UnsupportedFileTypeError("Only PDF and TXT files are supported.")

    @staticmethod
    def _extract_pdf(content: bytes) -> str:
        from io import BytesIO

        reader = PdfReader(BytesIO(content))
        return "\n".join(page.extract_text() or "" for page in reader.pages).strip()
