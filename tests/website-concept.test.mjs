// Prevent illustrative business content being indexed or mistaken for a real client.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { parse } from "parse5";
import { walk, attr } from "../scripts/markdown.mjs";

for (const [route, illustration] of [["example", "component"], ["fabrication", "fabrication"]]) {
test(`${route} concept is disclosed, excluded from search and linked to real Porul contact`, async () => {
  const html = await readFile(new URL(`../dist/website-development/${route}/index.html`, import.meta.url), "utf8");
  const nodes = walk(parse(html));
  assert.ok(nodes.some(n => n.tagName === "meta" && attr(n,"name") === "robots" && attr(n,"content").includes("noindex")));
  assert.equal(nodes.filter(n => n.tagName === "h1").length, 1);
  assert.match(html, /Not client work/);
  assert.match(html, new RegExp(`AI-generated ${illustration} illustration`));
  assert.match(html, /Nothing here is sent or saved/);
  assert.ok(nodes.some(n => n.tagName === "a" && attr(n,"href") === "/enquire/?service=website"));
  const map = JSON.parse(await readFile(new URL("../.generated/routes.json", import.meta.url), "utf8"));
  assert.equal(map[`/website-development/${route}/`], undefined);
  const sitemap = await readFile(new URL("../dist/sitemap-0.xml", import.meta.url), "utf8");
  assert.ok(!sitemap.includes(`/website-development/${route}/`));
  for (const node of nodes) {
    const href = attr(node,"href");
    if (href?.startsWith("#")) assert.ok(nodes.some(n => attr(n,"id") === href.slice(1)), `Missing concept destination: ${href}`);
    const src = attr(node,"src");
    if (src?.startsWith("/")) await access(new URL("../dist" + src, import.meta.url));
  }
});

}
