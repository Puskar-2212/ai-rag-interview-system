from __future__ import annotations

from app.main import create_app


def test_openapi_exposes_required_api_routes_and_fields() -> None:
    schema = create_app(manage_lifespan=False).openapi()
    paths = schema["paths"]
    assert "/api/v1/ingest" in paths
    assert "/api/v1/documents" in paths
    assert "/api/v1/chat" in paths
    assert "/api/v1/bookings" in paths
    models = schema["components"]["schemas"]
    assert "answer" in models["ChatResponse"]["properties"]
    assert "sources" in models["ChatResponse"]["properties"]
    assert "booking" in models["ChatResponse"]["properties"]
    assert "num_chunks" in models["IngestResponse"]["properties"]
    assert "interview_date" in models["BookingResponse"]["properties"]
