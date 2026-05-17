---
name: codex-imagegen
description: Generate or edit images via the Codex CLI's built-in image generation (gpt-image-2). Use when the user asks to "generate an image", "create an icon / banner / illustration / sprite sheet / placeholder art", "make a picture of...", "edit this image", "extend / restyle / combine these images", or provides reference images and asks for a new asset. Triggers on text-to-image AND image-to-image (vision input) tasks. Do NOT use for pure photo analysis with no generation, SVG/code-drawn graphics, or chart/plot rendering.
allowed-tools:
  - Bash(codex exec --skip-git-repo-check *)
  - Bash(codex --version)
  - Bash(mkdir *)
  - Bash(test *)
  - Bash(file *)
---

# codex-imagegen

Generate and edit raster images by dispatching to the Codex CLI's built-in image
generation feature (model: `gpt-image-2`, formats: PNG / JPEG).

Reference: https://developers.openai.com/codex/cli/features#image-generation

## When to use

- Text-to-image: "generate an icon of...", "make a banner for...", "create a
  placeholder illustration of..."
- Image-to-image: user attached / referenced one or more image files and wants
  a new asset that edits, restyles, extends, or combines them
- Sprite sheets, icon sets, hero images, mockup restyles

**Do NOT use for:** analyzing an image without producing a new one (use Claude's
built-in vision directly), SVG or code-drawn graphics, matplotlib/plot rendering.

## Prerequisites

Check the CLI is installed:

```bash
codex --version    # expect: codex-cli 0.130.0 (or newer)
```

If missing, point the user to https://developers.openai.com/codex/cli.
Authentication is whatever the user already configured for Codex (`codex login`
or `OPENAI_API_KEY` env var) — this skill does not manage auth.

## Core invocation

Always use `codex exec --skip-git-repo-check` (non-interactive — streams results to stdout, no TUI),
prefix the prompt with `$imagegen` to force the image-generation path, and tell
Codex the **exact output path** so the file lands where the user expects.

Generic shape:

```bash
codex exec --skip-git-repo-check -i <input1> [-i <input2> ...] \
  "$imagegen <description>. Save the generated image to <out-path>."
```

Omit `-i` flags for pure text-to-image. `-i` may be repeated for multiple inputs.

## Workflows

### 1. Text → image

```bash
mkdir -p ./out
codex exec --skip-git-repo-check "\$imagegen A flat-style icon of a blue rocket on a transparent background, 512x512 PNG. Save to ./out/rocket.png."
test -f ./out/rocket.png
```

> Escape `$imagegen` as `\$imagegen` inside double-quoted bash strings so the
> shell doesn't try to expand it as a variable. In single quotes it passes
> through literally.

### 2. Image → image (single input)

Use when the user supplies one reference image and wants an edit / restyle /
extension.

```bash
codex exec --skip-git-repo-check -i ./design.png \
  '$imagegen Restyle this UI mockup with a dark theme and neon accents, preserve layout exactly. Save to ./out/design-dark.png.'
```

### 3. Multi-image → image (combine / extend)

Use for sprite sheets, A/B compositions, "merge these references", etc.

```bash
codex exec --skip-git-repo-check -i frame1.png -i frame2.png -i frame3.png \
  '$imagegen Combine these three frames into a single horizontal sprite sheet at 3x1, transparent background. Save to ./out/sprite.png.'
```

The docs also show a comma-separated form (`--image a.png,b.jpg`); prefer
repeated `-i` for clarity.

## Output handling

1. `mkdir -p` the output directory before invoking Codex.
2. Pass a project-relative or absolute path inside the prompt — Codex won't
   guess where you want the file.
3. After the run, verify the file exists (`test -f <path>` / `file <path>`)
   before reporting success.
4. If Codex returns text describing an image but no file was written, re-run
   with a more explicit instruction ("You MUST save the generated PNG to
   `<path>` using your filesystem tools.").

## Tips and gotchas

- Image turns are 3-5x slower than text turns (per docs) — warn the user before
  long batches.
- The image model is fixed (`gpt-image-2`); `-m` / `-c model=...` only changes
  the text model that drives the generation, not the image model.
- Supported input formats: PNG, JPEG.
- For large batches, the docs recommend setting `OPENAI_API_KEY` to route
  through the API (standard API pricing applies) instead of consuming Codex
  plan usage.
- Do **not** pass `--dangerously-bypass-approvals-and-sandbox`. Codex's default
  sandbox already allows writing inside the working directory.

## Verification

```bash
codex --version
mkdir -p ./out
codex exec --skip-git-repo-check '$imagegen A simple red circle on white background, 256x256 PNG. Save to ./out/test.png.'
test -f ./out/test.png && file ./out/test.png   # expect "PNG image data"

codex exec --skip-git-repo-check -i ./out/test.png \
  '$imagegen Change the circle color to green, keep all else identical. Save to ./out/test-green.png.'
test -f ./out/test-green.png
```
