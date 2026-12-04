from __future__ import annotations

from collections.abc import Mapping

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Base domain error with a stable machine-readable code."""

    status_code = 400
    code = "application_error"

    def __init__(self, message: str) -> None:
        super().__init__(message)


class UnsupportedFileTypeError(AppError):
    status_code = 400
    code = "unsupported_file_type"


class EmptyDocumentError(AppError):
    status_code = 422
    code = "empty_document"


class LLMError(AppError):
    status_code = 502
    code = "llm_error"


class BookingConflictError(AppError):
    status_code = 409
    code = "booking_conflict"


class PayloadTooLargeError(AppError):
    status_code = 413
    code = "payload_too_large"


def error_payload(code: str, message: str) -> Mapping[str, Mapping[str, str]]:
    """Build the shared error response shape."""
    return {"error": {"code": code, "message": message}}


def install_exception_handlers(app: FastAPI) -> None:
    """Register consistent domain and validation error handlers."""

    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content=error_payload(exc.code, str(exc)))

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        del exc
        return JSONResponse(
            status_code=422,
            content=error_payload(
                "validation_error", "The request did not match the expected format."
            ),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected(_: Request, exc: Exception) -> JSONResponse:
        del exc
        return JSONResponse(
            status_code=500,
            content=error_payload("internal_error", "An unexpected error occurred."),
        )
