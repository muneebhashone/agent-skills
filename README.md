# agent-skills

My personal collection of [Claude Code](https://claude.com/claude-code) agent skills.

Skills are modular capabilities that extend Claude Code — each one bundles instructions, examples, and optional scripts that the agent can invoke on demand via the `Skill` tool.

## Skills

| Skill | Description |
| --- | --- |
| [codex-imagegen](./codex-imagegen) | Generate or edit images via the Codex CLI's built-in image generation (gpt-image-2). Supports text-to-image and image-to-image workflows. |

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
