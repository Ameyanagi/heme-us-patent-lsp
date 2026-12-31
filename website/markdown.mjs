import { readFileSync, statSync } from "node:fs"
import { posix } from "node:path"
import GithubSlugger from "github-slugger"
import hljs from "highlight.js/lib/core"
import bash from "highlight.js/lib/languages/bash"
import json from "highlight.js/lib/languages/json"
import MarkdownIt from "markdown-it"
import { base, escape, icon, read, repository, url } from "./site.mjs"

const md = new MarkdownIt({ html: false })
hljs.registerLanguage("bash", bash)
hljs.registerLanguage("json", json)
// Color the parts of a draft that the server reads, not its legal meaning.
hljs.registerLanguage("uspat", () => ({
  case_insensitive: true,
  contains: [
    { className: "comment", match: /^\s*#(?!\d).*$|(?:^|\s)\/\/.*$/ },
    { className: "title", match: /^(?:Detailed Description|What is claimed is:|(?:Alternative |Comparative |Illustrative )?(?:Embodiment|Example) (?:[A-Z]|\d+))$/ },
    { className: "meta", match: /^\[\d{4}\]/ },
    { className: "type", match: /^\d+\.(?=\s)/ },
    { className: "keyword", match: /\b(?:(?:even )?more )?preferably\b|\bclaims?(?= \d)/ },
    { className: "number", match: /\b\d+(?:\.\d+)?(?: ?(?:nm|µm|um|mm|°C|(?:wt|mol)?%))?/ },
  ],
}))

const rules = md.renderer.rules
rules.table_open = (tokens, i) =>
  `<div class="table-scroll" tabindex="0" role="group" aria-labelledby="${escape(tokens[i].meta.heading)}"><table>`
rules.table_close = () => "</table></div>"
rules.fence = (tokens, i) => {
  const { info, content } = tokens[i]
  const lang = info.trim() || "text"
  const label = { sh: "Shell", json: "JSON", uspat: "US draft", text: "Text" }[lang]
  if (!label) throw new Error(`Unknown code block language: ${lang}`)
  const code = lang === "text" ? escape(content) : hljs.highlight(content, { language: lang }).value
  return `<div class="example"><div class="code-bar"><span>${label}</span>
    <button type="button" class="copy" aria-label="Copy code">${icon("copy")}<span aria-live="polite">Copy</span></button>
    </div><pre tabindex="0"><code class="language-${lang}">${code}</code></pre></div>\n`
}

function resolve(href, { page, routes }) {
  if (/^(https?:|mailto:)/i.test(href)) return href
  const [relative, hash] = href.split("#", 2)
  const target = relative ? posix.join(posix.dirname(page.source), decodeURIComponent(relative)) : page.source
  if (target.startsWith("../") || posix.isAbsolute(relative)) {
    throw new Error(`Link outside repository in ${page.source}: ${href}`)
  }
  const fragment = hash ? "#" + hash : ""
  if (routes.has(target)) return url(routes.get(target)) + fragment
  if (/^docs\/screenshots\/[\w-]+\.png$/.test(target)) return base + target.slice(5)
  const kind = statSync(target).isDirectory() ? "tree" : "blob"
  return `${repository}/${kind}/main/${target}${fragment}`
}

rules.link_open = (tokens, i, options, env, renderer) => {
  const token = tokens[i]
  token.attrSet("href", resolve(token.attrGet("href"), env))
  return renderer.renderToken(tokens, i, options)
}

rules.image = (tokens, i, options, env) => {
  const src = resolve(tokens[i].attrGet("src"), env)
  if (!src.startsWith(base + "screenshots/")) throw new Error(`Unexpected image: ${src}`)
  const path = src.slice(base.length)
  const data = readFileSync("docs/" + path)
  const width = data.readUInt32BE(16)
  const height = data.readUInt32BE(20)
  const alt = escape(plain(tokens[i]))
  if (!alt || data.toString("ascii", 1, 4) !== "PNG") throw new Error(`Invalid screenshot: ${path}`)
  const html = `<a class="screenshot" href="${src}" data-enlarge>
    <img src="${src}" alt="${alt}" width="${width}" height="${height}" loading="lazy">
    <span>${icon("expand")}<span class="sr-only">Enlarge screenshot</span></span></a>`
  env.page.screenshots.push({ path, html })
  return html
}

rules.heading_close = (tokens, i, options, env, renderer) => {
  const token = tokens[i - 2]
  const link = token.tag === "h1" ? "" :
    `<a class="permalink" href="#${escape(token.attrGet("id"))}" aria-label="Link to ${escape(plain(tokens[i - 1]))}">${icon("link")}</a>`
  return link + renderer.renderToken(tokens, i, options)
}

function plain(token) {
  return token.children.map(t => t.type.endsWith("break") ? " " : t.content).join("").trim()
}

function parse(page, source) {
  const slugger = new GithubSlugger()
  const tokens = md.parse(source, {})
  const headings = []
  let section
  let description
  for (const [i, token] of tokens.entries()) {
    if (token.type === "heading_open") {
      const title = plain(tokens[i + 1])
      section = { title, id: slugger.slug(title), level: Number(token.tag[1]), text: [] }
      headings.push(section)
      token.attrSet("id", section.id)
    } else if (token.type === "inline" && tokens[i - 1].type !== "heading_open") {
      const text = plain(token)
      if (!text && tokens[i - 1].type === "th_open") {
        throw new Error(`Empty table heading in ${page.source} under "${section.title}"`)
      }
      if (tokens[i - 1].type === "paragraph_open") description ??= text
      section?.text.push(text)
    } else if (token.type === "table_open") {
      token.meta = { heading: section.id }
    } else if (token.type === "fence") {
      section?.text.push(token.content)
    }
  }
  if (headings[0]?.level !== 1 || headings.slice(1).some(h => h.level === 1)) {
    throw new Error(`Expected one title in ${page.source}`)
  }
  return { ...page, title: headings[0].title, description, headings, tokens, screenshots: [] }
}

export function guides(pages) {
  const docs = pages.filter(p => p.slug).map(p => parse(p, read(p.source)))
  const routes = new Map(docs.map(p => [p.source, p.slug]))
  for (const page of docs) page.html = md.renderer.render(page.tokens, md.options, { page, routes })
  return docs
}
