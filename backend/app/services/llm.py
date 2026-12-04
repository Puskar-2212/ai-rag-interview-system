from __future__ import annotations

from typing import Protocol, TypedDict


class ToolCall(TypedDict):
    name: str
    arguments: dict[str, str | None]


class LLMResult(TypedDict):
    text: str | None
    tool_calls: list[ToolCall]


class LLMClient(Protocol):
    """Provider-independent chat completion interface."""

    async def complete(self, messages: list[dict[str, str]], system: str) -> str: ...
    async def complete_with_tools(self, messages: list[dict[str, str]], system: str, tools: list[dict[str, object]]) -> LLMResult: ...


class OpenAILLMClient:
    """OpenAI chat completion adapter with native tool calling."""

    def __init__(self, api_key: str, model: str) -> None:
        from openai import AsyncOpenAI

        self._client = AsyncOpenAI(api_key=api_key, max_retries=3, timeout=60.0)
        self._model = model

    async def complete(self, messages: list[dict[str, str]], system: str) -> str:
        from app.core.exceptions import LLMError

        try:
            response = await self._client.chat.completions.create(model=self._model, messages=[{"role": "system", "content": system}, *messages])
            return response.choices[0].message.content or ""
        except Exception as exc:
            raise LLMError("The language model request failed.") from exc

    async def complete_with_tools(self, messages: list[dict[str, str]], system: str, tools: list[dict[str, object]]) -> LLMResult:
        import json
        from app.core.exceptions import LLMError

        try:
            response = await self._client.chat.completions.create(model=self._model, messages=[{"role": "system", "content": system}, *messages], tools=tools, tool_choice="auto")
            message = response.choices[0].message
            calls: list[ToolCall] = []
            for call in message.tool_calls or []:
                if call.type == "function":
                    args = json.loads(call.function.arguments)
                    calls.append({"name": call.function.name, "arguments": args})
            return {"text": message.content, "tool_calls": calls}
        except Exception as exc:
            raise LLMError("The language model request failed.") from exc
