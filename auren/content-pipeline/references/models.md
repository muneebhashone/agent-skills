<!-- source: auren-content/lib/llm/router.ts:17-43 + lib/llm/types.ts:64-72 -->

# Task → model recommendations

The five steps of the per-slot pipeline correspond to four LLM tasks. The host owns transport and may substitute providers; these are the source project's defaults.

| Step | Task | Default model | Temp | Max tokens | Why |
|---|---|---|---|---|---|
| 1 Writer | `write` | `openrouter/anthropic/claude-sonnet-4.5` | 0.8 | 1200 | Voice fidelity at higher creativity. |
| 2 Hook critic | `hook` | `openrouter/openai/gpt-4o` | 0.9 | 500 | High-temp creative single-line generation; GPT-4o is cheap + diverse. |
| 3 Polish | `polish` | `openrouter/anthropic/claude-haiku-4.5` | 0.4 | 700 | Mechanical cleanup; Haiku is fast and disciplined. |
| 5 Rationale | `rationale` | `openrouter/anthropic/claude-sonnet-4.5` | 0.3 | 900 | Structured-output reliability matters more than creativity. |

## Substitutions

- No Anthropic access: substitute `gpt-4o` (write/rationale) and `gpt-4o-mini` (polish).
- No OpenAI access: substitute `claude-sonnet-4.5` (hook critic).
- Local / vLLM: use any 70B+ instruction-tuned model for write and rationale; a smaller 8-13B for polish and hook.

## JSON mode

All four prompts say `Return ONLY a JSON object`. Use the host's JSON response-format setting when available. On parse failure, retry once with: `"Your previous response was not valid JSON. Return ONLY the JSON object specified above."`

## Reasoning effort

The source project optionally sets `reasoningEffort` per task. For polish, `low` is fine; for rationale, `medium` is the default; for write, leave default.
