<!-- source: auren-content/lib/llm/prompts/writer.ts:52-178 + app/api/rewrite/route.ts:107-118,137 -->

# Writer prompt — POLISHED mode

This is the same writer prompt as in `auren-content-pipeline/references/prompts/writer.md`. For rewrite, the caller fills it with:

- The persona's real voice fields (`persona.voiceProfileMd`, `dos`, `donts`, `samplePhrases`)
- `brandVoiceGlobal` from the business profile
- `theme = dump.length > 300 ? dump.slice(0,300) + "…" : dump`
- `hookAngle = "Rewrite the user's dump. Keep their angle and claims, but sharpen the hook and tighten the prose into the persona's voice. Make it scroll-stopping for the platform."`
- `weekTheme = ""`
- `contentType = "research"` (use the writer's `research` content-type rule block)
- `storyBankEntry = null` (no source-material block)
- `signals` = output of optional research step (or `[]`)

Refer to the full writer prompt + sub-block formatters in the content-pipeline skill at `skills/auren-content-pipeline/references/prompts/writer.md`. The system and user messages are byte-identical; only the slot fields differ.

## Quick summary of what differs from content-pipeline

| Field | Rewrite (polished) | content-pipeline |
|---|---|---|
| `weekTheme` | `""` | from WeekPlan |
| `theme` | first 300 chars of dump | slot's `theme` |
| `hookAngle` | the polished angle string above | slot's `hook_angle` |
| `contentType` | always `"research"` | slot's `content_type` |
| `storyBankEntry` | always `null` | per slot |
| `topPerformers` | usually unset | optional |
| Sub-formatter `signalsText` | `(no specific signals)` when factCheck off | always populated |

Everything else (system message, output schema, banned vocab/patterns, register block) is verbatim copy of the content-pipeline writer prompt.

## Writer prompt — full text (for self-containment)

The full writer system + user prompt (verbatim) lives in [`../../../auren-content-pipeline/references/prompts/writer.md`](../../../auren-content-pipeline/references/prompts/writer.md) (sibling-skill relative path). The rewrite skill MAY follow that link, or — for total isolation — copy the file into this directory. The auren-rewrite skill is designed to operate even without auren-content-pipeline installed; if you need a self-contained copy, drop the content-pipeline file's contents here verbatim.
