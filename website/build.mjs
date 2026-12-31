import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { article, home, missing, overview } from "./layout.mjs"
import { guides } from "./markdown.mjs"
import { pages } from "./navigation.mjs"
import { origin, root, url } from "./site.mjs"

process.chdir(root)
// Only this folder is replaced. The packaged VSIX sits beside it in dist/.
const output = join(root, "dist/site")
function emit(path, data) {
  const file = join(output, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, data)
}

const slugs = new Set(pages.map(p => p.slug))
if (slugs.size !== pages.length) throw new Error("Duplicate guide slug")
for (const file of readdirSync("docs").filter(name => name.endsWith(".md"))) {
  if (!pages.some(p => p.source === "docs/" + file)) throw new Error(`Add ${file} to website/navigation.mjs`)
}

const docs = guides(pages)
rmSync(output, { recursive: true, force: true })
emit("index.html", home(docs.find(p => p.slug === "getting-started")))
emit("404.html", missing())
for (const file of ["mark.svg", "style.css", "client.js", "search.js"]) {
  copyFileSync("website/" + file, join(output, file))
}
for (const family of ["geist", "geist-mono"]) {
  const dir = `website/node_modules/@fontsource-variable/${family}`
  copyFileSync(`${dir}/files/${family}-latin-wght-normal.woff2`, join(output, family + ".woff2"))
  copyFileSync(dir + "/LICENSE", join(output, family + "-LICENSE.txt"))
}

mkdirSync(join(output, "screenshots"))
for (const { path } of docs.flatMap(page => page.screenshots)) {
  copyFileSync(join("docs", path), join(output, path))
}

const index = [{ label: overview.label, title: overview.title, href: url(""), text: overview.description }]
for (const page of docs) {
  emit(page.slug + "/index.html", article(page))
  for (const section of page.headings) {
    const href = url(page.slug) + (section.level === 1 ? "" : "#" + section.id)
    const terms = section.text.join(" ").toLowerCase().match(/[\p{L}\p{N}_./-]+(?:\+[\p{L}\p{N}_./-]*)*/gu) ?? []
    index.push({ label: page.label, title: section.title, href, text: [...new Set(terms)].join(" ") })
  }
}
emit("search.json", JSON.stringify(index))
emit("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url><loc>${origin}${url(p.slug)}</loc></url>`).join("\n")}
</urlset>\n`)
console.log(`Built ${pages.length} pages and indexed ${index.length} sections in dist/site`)
