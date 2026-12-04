from __future__ import annotations

from typing import Protocol, TypedDict, cast

from openai.types.chat import ChatCompletionMessageParam, ChatCompletionToolParam


class ToolCall(TypedDict):
    name: str
    arguments: dict[str, str | None]


class LLMResult(TypedDict):
    text: str | None
    tool_calls: list[ToolCall]


class LLMClient(Protocol):
    """Provider-independent chat completion interface."""

    async def complete(self, messages: list[dict[str, str]], system: str) -> str: ...
    async def complete_with_tools(
        self, messages: list[dict[str, str]], system: str, tools: list[dict[str, object]]
    ) -> LLMResult: ...


class OpenAILLMClient:
    """OpenAI chat completion adapter with native tool calling."""

    def __init__(self, api_key: str, model: str) -> None:
        from openai import AsyncOpenAI

        self._client = AsyncOpenAI(api_key=api_key, max_retries=3, timeout=60.0)
        self._model = model

    async def complete(self, messages: list[dict[str, str]], system: str) -> str:
        from app.core.exceptions import LLMError

        try:
            request_messages = cast(
                list[ChatCompletionMessageParam],
                [{"role": "system", "content": system}, *messages],
            )
            response = await self._client.chat.completions.create(
                model=self._model, messages=request_messages
            )
            return response.choices[0].message.content or ""
        except Exception as exc:
            raise LLMError("The language model request failed.") from exc

    async def complete_with_tools(
        self, messages: list[dict[str, str]], system: str, tools: list[dict[str, object]]
    ) -> LLMResult:
        import json

        from app.core.exceptions import LLMError

        try:
            request_messages = cast(
                list[ChatCompletionMessageParam],
                [{"role": "system", "content": system}, *messages],
            )
            request_tools = cast(list[ChatCompletionToolParam], tools)
            response = await self._client.chat.completions.create(
                model=self._model,
                messages=request_messages,
                tools=request_tools,
                tool_choice="auto",
            )
            message = response.choices[0].message
            calls: list[ToolCall] = []
            for call in message.tool_calls or []:
                if call.type == "function":
                    raw_arguments = json.loads(call.function.arguments)
                    if not isinstance(raw_arguments, dict):
                        continue
                    arguments: dict[str, str | None] = {
                        key: value
                        for key, value in raw_arguments.items()
                        if isinstance(key, str) and (value is None or isinstance(value, str))
                    }
                    calls.append({"name": call.function.name, "arguments": arguments})
            return {"text": message.content, "tool_calls": calls}
        except Exception as exc:
            raise LLMError("The language model request failed.") from exc
