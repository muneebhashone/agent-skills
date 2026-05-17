# agent-skills

My personal collection of [Claude Code](https://claude.com/claude-code) agent skills.

Skills are modular capabilities that extend Claude Code — each one bundles instructions, examples, and optional scripts that the agent can invoke on demand via the `Skill` tool.

## Skills

| Skill | Description |
| --- | --- |
| [codex-imagegen](./codex-imagegen) | Generate or edit images via the Codex CLI's built-in image generation (gpt-image-2). Supports text-to-image and image-to-image workflows. |
| [auren/research-strategy](./auren/research-strategy) | Plan a week of social-media content: research signals (last 7 days), feedback analysis on prior posts, brief suggestion, and a slot-by-slot WeekPlan. |
| [auren/content-pipeline](./auren/content-pipeline) | Render one planned slot into a polished post: writer → hook critic → polish → sanitize → rationale with citations. |
| [auren/rewrite](./auren/rewrite) | Rewrite a raw user dump into six variants — LinkedIn / X / Reddit × polished (persona voice) / faithful (user's own voice). Optional fact-check pre-step. |

### The `auren/` bundle

Three sibling skills ported from the [auren-content](https://github.com/muneebhashone/auren-content) Next.js app. They are platform-agnostic (prompts + Python helpers; the host agent owns LLM transport), stateless (no DB), and progressive-disclosure (short `SKILL.md`, deeper material under `references/`, `scripts/`, `examples/`). Compose them: research-strategy plans the week, content-pipeline ships each slot, rewrite handles ad-hoc dumps.

## Installation

Clone into your Claude Code skills directory:

```bash
git clone https://github.com/muneebhashone/agent-skills.git ~/.claude/skills/agent-skills
```

Or copy individual skill folders into `~/.claude/skills/`.

## Usage

Once installed, Claude Code will auto-discover the skills. Invoke them by name via the `Skill` tool, or let Claude pick the right one based on your request.

## Author

**Muneeb Hussain** — [@muneebhashone](https://github.com/muneebhashone)

## License

MIT
