# agent-skills

[![skills.sh](https://skills.sh/b/muneebhashone/agent-skills)](https://skills.sh/muneebhashone/agent-skills)

A collection of portable [agent skills](https://agentskills.io) — reusable instruction sets that extend AI coding agents. Each skill is a directory containing a `SKILL.md` file with YAML frontmatter (`name`, `description`) plus optional references, scripts, and examples.

Skills here are platform-agnostic: they work with **Claude Code, Cursor, Codex, OpenCode, GitHub Copilot, Cline, Windsurf, Gemini CLI, Goose, Kiro, Trae** and 40+ other agents supported by the [skills.sh](https://www.skills.sh/) CLI.

## Install (any supported agent)

The fastest way is the [skills.sh](https://www.skills.sh/) CLI:

```bash
# Install all skills from this repo into the current project
npx skills add muneebhashone/agent-skills

# List skills before installing
npx skills add muneebhashone/agent-skills --list

# Install a specific skill globally for a specific agent
npx skills add muneebhashone/agent-skills --skill auren-rewrite -g -a claude-code

# Install everything to every detected agent, non-interactively
npx skills add muneebhashone/agent-skills --all
```

The CLI auto-detects which agents you have installed and writes to each agent's skills directory (e.g. `~/.claude/skills/` for Claude Code, `~/.cursor/skills/` for Cursor, `.agents/skills/` for project-scoped installs). See [supported agents and install paths](https://github.com/vercel-labs/skills#supported-agents).

### Manual install

If you'd rather not use the CLI, copy individual skill directories from `skills/` into your agent's skills directory. For Claude Code:

```bash
git clone https://github.com/muneebhashone/agent-skills.git
cp -r agent-skills/skills/auren-rewrite ~/.claude/skills/
```

## Skills

| Skill | Description |
| --- | --- |
| [codex-imagegen](./skills/codex-imagegen) | Generate or edit images via the Codex CLI's built-in image generation (gpt-image-2). Supports text-to-image and image-to-image workflows. |
| [md-to-pdf](./skills/md-to-pdf) | Convert Markdown (single file, ZIP, or folder) into a typographically polished PDF — clickable TOC, cover page, vendored Mermaid diagrams, syntax highlighting, in-PDF anchor links. Questions-based page/cover config; no CDN dependency. |
| [auren-research-strategy](./skills/auren-research-strategy) | Plan a week of social-media content: research signals (last 7 days), feedback analysis on prior posts, brief suggestion, and a slot-by-slot WeekPlan. |
| [auren-content-pipeline](./skills/auren-content-pipeline) | Render one planned slot into a polished post: writer → hook critic → polish → sanitize → rationale with citations. |
| [auren-rewrite](./skills/auren-rewrite) | Rewrite a raw user dump into six variants — LinkedIn / X / Reddit × polished (persona voice) / faithful (user's own voice). Optional fact-check pre-step. |

### The `auren-*` bundle

Three sibling skills ported from the [auren-content](https://github.com/muneebhashone/auren-content) Next.js app. They are platform-agnostic (prompts + Python helpers; the host agent owns LLM transport), stateless (no DB), and progressive-disclosure (short `SKILL.md`, deeper material under `references/`, `scripts/`, `examples/`). Each ships an interactive `clarifying-questions.md` so the host knows what to ask the user before running. Compose them: `research-strategy` plans the week, `content-pipeline` ships each slot, `rewrite` handles ad-hoc dumps.

## Usage

Once installed, the agent auto-discovers the skills. Invoke them by name (or let the agent pick the right one based on your request). In Claude Code, use the `Skill` tool. In other agents, see their respective docs.

## Repository layout

```
agent-skills/
├── README.md                       # this file
├── skills/                         # skills.sh auto-discovery root
│   ├── codex-imagegen/
│   │   └── SKILL.md
│   ├── md-to-pdf/
│   │   ├── SKILL.md
│   │   ├── references/             # progressive disclosure
│   │   ├── scripts/                # Node converter + vendored Mermaid, tests
│   │   └── examples/
│   ├── auren-research-strategy/
│   │   ├── SKILL.md
│   │   ├── references/             # progressive disclosure
│   │   ├── scripts/                # stdlib-only Python helpers
│   │   └── examples/
│   ├── auren-content-pipeline/
│   │   └── ...
│   └── auren-rewrite/
│       └── ...
```

The `skills/` directory is the canonical [skills.sh discovery location](https://github.com/vercel-labs/skills#skill-discovery). Every subdirectory with a valid `SKILL.md` is auto-detected by `npx skills add`.

## Author

**Muneeb Hussain** — [@muneebhashone](https://github.com/muneebhashone)

## License

MIT
