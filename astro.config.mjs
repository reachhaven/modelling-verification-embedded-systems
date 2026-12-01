import { readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import starlight from "@astrojs/starlight";
import rehypeKatex from "rehype-katex";
import rehypeMermaid from "rehype-mermaid";
import remarkMath from "remark-math";
import { frontmatter } from "./src/frontmatter.ts";

const base = "/modelling-verification-embedded-systems";
const scriptDir = new URL("./src/content/docs/script/", import.meta.url);

// One slide deck per script chapter, linked from the sidebar under the chapter's own title.
const decks = readdirSync(scriptDir)
  .filter((file) => file.endsWith(".md"))
  .sort()
  .map((file) => ({
    label: String(frontmatter(readFileSync(new URL(file, scriptDir), "utf8")).title ?? file),
    link: `/slides/${file.replace(/\.md$/, "")}/`,
  }));

export default defineConfig({
  site: "https://reachhaven.github.io",
  base,
  // `dist` holds the compiled npm package, so the site goes elsewhere.
  outDir: "./site",
  trailingSlash: "always",
  markdown: {
    syntaxHighlight: { type: "shiki", excludeLangs: ["mermaid", "math"] },
    // KaTeX and Mermaid are rendered at build time, so pages need no client-side script for them.
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [
        rehypeKatex,
        [rehypeMermaid, { strategy: "inline-svg", mermaidConfig: { theme: "neutral" } }],
      ],
    }),
  },
  integrations: [
    starlight({
      title: "Modelling and Verification of Embedded Systems",
      description:
        "An independent open course on transition systems, temporal properties and model checking, with a lab that applies them to TypeScript.",
      social: [
        {
          icon: "github",
          label: "Source repository",
          href: "https://github.com/reachhaven/modelling-verification-embedded-systems",
        },
      ],
      customCss: ["katex/dist/katex.min.css", "./src/styles/course.css"],
      // The highlighter has no grammar for Quint, so its code blocks are shown as plain text.
      expressiveCode: { shiki: { langAlias: { quint: "plaintext" } } },
      head: [{ tag: "script", attrs: { type: "module", src: `${base}/quiz.js` } }],
      sidebar: [
        { label: "Script", items: [{ autogenerate: { directory: "script" } }] },
        { label: "Slides", collapsed: true, items: decks },
        { label: "Tests", collapsed: true, items: [{ autogenerate: { directory: "tests" } }] },
        { label: "Lab: verify TypeScript", items: [{ autogenerate: { directory: "lab" } }] },
        { label: "The field today", link: "/research/" },
        { label: "Sources, credits and licence", link: "/credits/" },
      ],
    }),
  ],
});
