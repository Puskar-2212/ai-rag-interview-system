from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.core.exceptions import LLMError
from app.services.llm import OpenAILLMClient


class FakeCompletions:
    def __init__(self, response: object | Exception) -> None:
        self.response = response
        self.calls = 0

    async def create(self, **kwargs: object) -> object:
        del kwargs
        self.calls += 1
        if isinstance(self.response, Exception):
            raise self.response
        return self.response


def llm_with_response(response: object | Exception) -> tuple[OpenAILLMClient, FakeCompletions]:
    client = object.__new__(OpenAILLMClient)
    completions = FakeCompletions(response)
    client._client = SimpleNamespace(chat=SimpleNamespace(completions=completions))
    client._model = "test"
    return client, completions


@pytest.mark.asyncio
async def test_openai_llm_complete_and_tool_calls() -> None:
    response = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content="hello", tool_calls=[]))]
    )
    client, _ = llm_with_response(response)
    assert await client.complete([], "system") == "hello"
    assert await client.complete_with_tools([], "system", []) == {"text": "hello", "tool_calls": []}


@pytest.mark.asyncio
async def test_openai_llm_parses_function_tool_arguments() -> None:
    function = SimpleNamespace(name="update_booking_details", arguments='{"name":"Ada"}')
    call = SimpleNamespace(type="function", function=function)
    response = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=None, tool_calls=[call]))]
    )
    client, _ = llm_with_response(response)
    result = await client.complete_with_tools([], "system", [])
    assert result["tool_calls"] == [
        {"name": "update_booking_details", "arguments": {"name": "Ada"}}
    ]


@pytest.mark.asyncio
async def test_openai_llm_maps_provider_errors() -> None:
    client, _ = llm_with_response(RuntimeError("provider details"))
    with pytest.raises(LLMError):
        await client.complete([], "system")
    with pytest.raises(LLMError):
        await client.complete_with_tools([], "system", [])
