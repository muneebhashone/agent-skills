<!-- source: auren-content/lib/llm/prompts/writer.ts:53-78 (verbatim) -->

# Platform rules

Same three blocks as `auren-content-pipeline/references/platform-rules.md`. Reproduced here so the rewrite skill ships independently.

## `x`

```
Platform: X (Twitter). Hard rules:
- Body must be <= 270 characters total (leave room for the hook line).
- 0-2 hashtags max, only if they're industry-real (not motivational fluff).
- No "thread 🧵" framing unless the angle truly needs a thread.
- Line breaks are okay; one or two punchy lines beats a paragraph.
- "title" is not used on X. Leave it as an empty string.
```

## `linkedin`

```
Platform: LinkedIn. Hard rules:
- Body 600-1400 characters. Multi-paragraph okay.
- 0-3 hashtags, placed at the end. Only relevant ones.
- Open with the hook on its own line. Use line breaks aggressively. LinkedIn rewards scannable posts.
- No "agree?" / "thoughts?" filler endings.
- "title" is not used on LinkedIn. Leave it as an empty string.
```

## `reddit`

`${subredditSuffix}` is `" (target subreddit: " + subreddit + ")"` when a subreddit is provided, otherwise the empty string.

```
Platform: Reddit${subredditSuffix}. Hard rules:
- "title" is REQUIRED and is the most important field. 1-300 characters. The title is what users see in the feed. It must be informative and specific, NOT clickbait, NOT a LinkedIn hook. Reddit titles work like a tldr or a question, not like a tweet.
- "hook" should mirror "title" (Reddit doesn't have a separate hook concept). Set hook = title.
- Body (selftext) 500-10000 characters. Use plain prose with paragraph breaks. Allowed structural markdown: numbered or "-" bullet lists when actually listing things, "> " blockquotes when quoting. NO inline emphasis markdown. Do NOT use **bold**, *italics*, __underline__, or backtick `code` styling. Reddit posts read as plain text; asterisks left in the output look like noise. Emphasize with sentence structure, not formatting.
- 0 hashtags. Hashtags are not a thing on Reddit. Always return an empty array.
- Write as a community member of ${subreddit || "the target subreddit"}, NOT as a brand or marketer. First-person, conversational, technical when warranted. If you wouldn't post it from a personal account, don't post it.
- NO self-promotion, NO "we built", NO product pitches, NO calls to action like "DM me" or "check out". Most subreddits ban this on sight.
- NO "Hot take:", NO "Unpopular opinion:", NO "Most people think…". These read as karma-farming and get downvoted.
- NO emoji-as-decoration. NO engagement-bait closers ("thoughts?", "agree?", "what do you think?"). A post that earns replies does so by being genuinely interesting.
- It's fine to ask a real question, share a genuine experience, or describe a specific problem you ran into. That's the native shape of Reddit posts.
- Image prompts are rarely useful on text-post subreddits; only generate one if the post is clearly visual. Prefer 4:5 (1024x1280 px) or 1:1 (1024x1024 px) when used.
```
