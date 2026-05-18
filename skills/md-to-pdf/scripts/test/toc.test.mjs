import { test } from "node:test";
import assert from "node:assert/strict";
import { buildToc } from "../lib/render/toc.mjs";

const body = `<article id="d">
<h1 id="d--intro"><a class="anchor" href="#d--intro"></a>Intro</h1>
<h2 id="d--setup">Setup</h2>
<h3 id="d--deep">Deep</h3>
<h4 id="d--skip">Skip</h4>
</article>`;

test("builds nested nav with anchor links to heading ids, depth 3", () => {
  const toc = buildToc(body, { enabled: true, depth: 3 });
  assert.match(toc, /<nav class="toc">/);
  assert.match(toc, /href="#d--intro"/);
  assert.match(toc, />Intro</);
  assert.doesNotMatch(toc, /Skip/);
  assert.match(toc, /<ol>[\s\S]*<ol>/);
});

test("disabled → empty string", () => {
  assert.equal(buildToc(body, { enabled: false, depth: 3 }), "");
});
test("no headings → empty string", () => {
  assert.equal(buildToc("<article id='x'></article>", { enabled: true, depth: 3 }), "");
});

test("decodes HTML entities in heading text (e.g. &#x26; → &amp;)", () => {
  const bodyAmp = `<article id="d">
<h1 id="d--a">Tools &#x26; Tactics</h1>
<h2 id="d--b">A &amp; B</h2>
<h2 id="d--c">5 &lt; 6 &gt; 4</h2>
<h2 id="d--d">It&#39;s &quot;fine&quot;</h2>
</article>`;
  const toc = buildToc(bodyAmp, { enabled: true, depth: 3 });
  // Re-escaped once, not double-escaped:
  assert.match(toc, />Tools &amp; Tactics</);
  assert.match(toc, />A &amp; B</);
  assert.match(toc, />5 &lt; 6 &gt; 4</);
  assert.match(toc, />It's "fine"</);
  // Must not contain the raw numeric/named entity leaking through:
  assert.doesNotMatch(toc, /&amp;#x26;/);
  assert.doesNotMatch(toc, /&amp;amp;/);
});
