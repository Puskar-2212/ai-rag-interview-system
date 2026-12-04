from __future__ import annotations

from io import BytesIO

import pytest
from pypdf import PdfWriter

from app.services.extraction import DocumentTextExtractor


@pytest.mark.asyncio
async def test_empty_pdf_returns_empty_text() -> None:
    writer = PdfWriter()
    writer.add_blank_page(width=72, height=72)
    output = BytesIO()
    writer.write(output)
    assert await DocumentTextExtractor().extract("empty.pdf", output.getvalue()) == ""
