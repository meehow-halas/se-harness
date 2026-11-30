"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const md = require("./md");

const FORMATS = {
  adf: (text) => md.adfToMarkdown(md.markdownToAdf(text)),
  html: (text) => md.htmlToMarkdown(md.markdownToHtml(text)),
};

function template(name) {
  return fs.readFileSync(path.join(__dirname, "..", "references", name), "utf8").trimEnd();
}

function nodes(node, out = []) {
  out.push(node);
  (node.content || []).forEach((n) => nodes(n, out));
  return out;
}

describe("md", () => {
  for (const [name, roundTrip] of Object.entries(FORMATS)) {
    test(`${name}: the spec and prompt templates come back as written`, () => {
      for (const file of ["spec.feature.md", "prompt.prompt.md"]) {
        assert.equal(roundTrip(template(file)), template(file), file);
      }
    });

    test(`${name}: names, globs and unsupported syntax stay as text`, () => {
      const text = [
        "Run /_planit or _doit on src/*.js, lib/* and 2*3*4 with __init__.",
        "![shot](https://x.test/a.png) and [relative](docs/a.md)",
        "> quoted",
        "***",
        "\\*literal\\*",
      ].join("\n");
      assert.equal(roundTrip(text), text);
    });

    test(`${name}: nothing is dropped from ragged tables, deep lists or an open fence`, () => {
      const text = "| a |\n|---|\n| 1 | extra |\n\n- a\n  more of a\n\n  second para\n    - deep\n\n```\nunclosed";
      const out = roundTrip(text);
      for (const word of ["extra", "more of a", "second para", "deep", "unclosed"]) {
        assert.ok(out.includes(word), `${word} in ${out}`);
      }
      assert.equal(roundTrip(out), out);
    });
  }

  test("a code block that starts a list item is code, not text", () => {
    const source = "- ```sh\n  npm test\n\n  npm run x\n  ```\n- b";
    for (const doc of [md.markdownToAdf(source)]) {
      const code = nodes(doc).find((n) => n.type === "codeBlock");
      assert.equal(code.content[0].text, "npm test\n\nnpm run x");
    }
    assert.match(md.markdownToHtml(source), /<li><pre><code class="language-sh">npm test\n\nnpm run x<\/code><\/pre><\/li>/);
    for (const roundTrip of Object.values(FORMATS)) {
      assert.equal(roundTrip(source), source);
    }
  });

  test("bold and italic are formatted next to words, punctuation and across lines", () => {
    const cases = [
      "a **long\nwrapped** end",
      "pre**fix**ed",
      "\u201e**Zapisz**\u201d",
      "\u201c**x**\u201d",
      "a/b \u2013**x** y:**z**, **w**s",
      "**x *y***",
      "[a](HTTPS://x.test)**b**",
    ];
    for (const source of cases) {
      const html = md.markdownToHtml(source);
      assert.ok(html.includes("<strong>"), source);
      assert.doesNotMatch(html, /\*/, source);
    }
    for (const source of ["src/**/*.js and lib/**", "2**3 and 4**5"]) {
      assert.doesNotMatch(md.markdownToHtml(source), /<strong>|<em>/, source);
    }
  });

  test("editor content keeps code lines, image names and dates", () => {
    assert.equal(md.htmlToMarkdown("<pre><div>one</div><div>two</div></pre>"), "```\none\ntwo\n```");
    const doc = {
      type: "doc",
      content: [
        { type: "mediaSingle", content: [{ type: "media", attrs: { alt: "diagram.png" } }] },
        { type: "paragraph", content: [{ type: "date", attrs: { timestamp: "1767225600000" } }] },
      ],
    };
    assert.equal(md.adfToMarkdown(doc), "diagram.png\n2026-01-01");
  });

  test("odd input still gives valid, stable output", () => {
    for (const row of md.markdownToAdf("|\n|---|").content[0].content) {
      assert.ok(row.content.length);
    }
    assert.equal(FORMATS.html("```a&b\nx\n```"), "```a&b\nx\n```");
    assert.equal(md.htmlToMarkdown('<ol start="abc"><li>a</li></ol>'), "1. a");
  });

  test("ADF follows Jira's nesting rules", () => {
    const doc = md.markdownToAdf("- **`a`** [`b`](https://x.test)\n-\n\n| h |\n|---|\n|   |\n\n```\n```");
    for (const n of nodes(doc)) {
      if (n.type === "text") {
        assert.ok(n.text, "no empty text node");
        const marks = (n.marks || []).map((m) => m.type);
        if (marks.includes("code")) {
          assert.deepEqual(marks.filter((m) => m !== "code" && m !== "link"), []);
        }
      }
      if (n.type === "listItem" || n.type === "tableCell" || n.type === "tableHeader") {
        assert.equal(n.content[0].type, "paragraph");
      }
    }
  });

  test("content made in the Jira editor keeps its text", () => {
    const text = (t) => ({ type: "text", text: t });
    const para = (t) => ({ type: "paragraph", content: [text(t)] });
    const doc = {
      type: "doc",
      content: [
        { type: "panel", content: [para("in panel")] },
        {
          type: "taskList",
          content: [{ type: "taskItem", attrs: { state: "DONE" }, content: [text("task")] }],
        },
        { type: "paragraph", content: [{ type: "mention", attrs: { text: "@ada" } }] },
        { type: "expand", attrs: { title: "More" }, content: [para("hidden")] },
      ],
    };
    assert.equal(md.adfToMarkdown(doc), "in panel\n\n- [x] task\n\n@ada\nMore\nhidden");
  });

  test("HTML from the ADO editor reads as markdown", () => {
    const html =
      "<div><b>Bold </b>text</div><div><br></div><ul>\n<li><div>a</div></li>\n<ul><li>b</li></ul>\n</ul>" +
      "<table><tbody><tr><td><div>h</div></td></tr><tr><td>v</td></tr></tbody></table>";
    assert.equal(md.htmlToMarkdown(html), "**Bold** text\n\n- a\n  - b\n\n| h |\n|---|\n| v |");
  });

  test("a table is a separator line outside code fences", () => {
    for (const yes of ["|---|", "| a |\n| :-: |", "a|b\n-|-", "> |--|--|", "```\nx\n```\n|---|"]) {
      assert.equal(md.hasTable(yes), true, yes);
    }
    for (const no of ["a | b", "---", "a || b - c", "```\n|---|\n```", "````\n```\n|---|\n````", "| - not a row"]) {
      assert.equal(md.hasTable(no), false, no);
    }
  });
});
