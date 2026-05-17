<!-- source: auren-content/lib/llm/router.ts:17-43 + lib/llm/types.ts:64-72 -->

# Task → model recommendations

The host agent owns LLM transport and is free to substitute providers. These
are the source project's defaults, included so a fresh skill invocation can
start with sensible choices.

| Task | Default model (OpenRouter id) | Why | Temperature | Notes |
|---|---|---|---|---|
| `research` | `openrouter/perplexity/sonar-pro` | Built-in live web search with citations | 0.2 | Set `extraBody: { search_recency_filter: "week" }` for Perplexity-family models. Fall back to GPT-4o with browsing if Perplexity unavailable. |
| `feedback-analysis` | `openrouter/anthropic/claude-opus-4.1` | Pattern-finding over messy structured text rewards a strong reasoning model | 0.3 | Substitute Sonnet 4.5 if cost matters; substitute GPT-4o if no Anthropic access. |
| `strategy` | `openrouter/anthropic/claude-sonnet-4.5` | Long-context multi-constraint planning | 0.5 | Used for both brief-suggester and strategy. ~3500 max tokens for strategy, ~1800 for brief. |

If the host uses a different model identifier scheme (raw OpenAI, raw Anthropic, vLLM, etc.), the mapping is the same — pick the equivalent model class.

## Reasoning effort

The source project supports an optional `reasoningEffort` parameter (`low | medium | high | xhigh | max`) for models that honor it. For strategy/feedback-analysis, `medium` is the source default. The skill imposes no requirement; raise it only if the LLM's first attempt fails the validation checks.

## JSON-mode

All four prompts say `Return ONLY a JSON object`. Use the host's JSON-mode / response-format setting where supported — it reduces parsing retries materially.

When JSON-mode is unavailable, the host should be prepared to extract the first balanced `{...}` block from the model's response and retry once on parse failure with a corrective message ("Your previous response was not valid JSON. Return ONLY the JSON object.").
