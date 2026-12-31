import { readFileSync } from "node:fs"
import { join } from "node:path"

export const base = "/heme-us-patent-lsp/"
export const origin = "https://ameyanagi.github.io"
export const repository = "https://github.com/Ameyanagi/heme-us-patent-lsp"
export const framework = origin + "/heme-lsp/"
export const family = [
  { name: "Heme framework", slug: "heme-lsp", summary: "Guides for building language servers in Blood" },
  { name: "Heme JP Patent", slug: "heme-jp-patent-lsp", summary: "Ranges and claims in Japanese patent drafts" },
  { name: "Heme US Law", slug: "heme-us-law-lsp", summary: "Section references between US Code drafts" },
  { name: "Heme JP Law", slug: "heme-jp-law-lsp", summary: "Article references between Japanese statutes" },
].map(item => ({
  ...item,
  docs: `${origin}/${item.slug}/`,
  repo: `https://github.com/Ameyanagi/${item.slug}`,
}))
export const url = slug => slug ? base + slug + "/" : base
export const root = join(import.meta.dirname, "..")
export const read = path => readFileSync(join(root, path), "utf8")
export const escape = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;")

function field(path, pattern) {
  const found = read(path).match(pattern)
  if (!found) throw new Error(`Missing version in ${path}: ${pattern}`)
  return found[1]
}

// The extension carries the release version. The manifest pins the compiler
// and the exact Heme revision the server was built with.
export const versions = {
  extension: JSON.parse(read("editors/vscode/package.json")).version,
  blood: field("package.blood", /toolchain: "([^"]+)"/),
  heme: field("package.blood", /heme-lsp\.git", rev: "([0-9a-f]{40})", path: "heme"/).slice(0, 8),
}

const paths = {
  next: "M4 12h16m-7-7 7 7-7 7",
  back: "M20 12H4m7-7-7 7 7 7",
  external: "M6 18 18 6M7 6h11v11",
  chevron: "m9 6 6 6-6 6",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15.1 15.1 21 21",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5",
  moon: "M21 13a9 9 0 0 1-10-10A9.1 9.1 0 1 0 21 13Z",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M6 6l12 12M18 6 6 18",
  copy: "M8 9a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v11H8ZM4 15V4h11",
  link: "M9 15l6-6m-4-2 3-3a4.3 4.3 0 0 1 6 6l-3 3M7 11l-3 3a4.3 4.3 0 0 0 6 6l3-3",
  expand: "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5",
  ruler: "M2 8h20v8H2ZM6 8v3m4-3v4m4-4v3m4-3v4",
  tree: "M9 3h6v5H9ZM3 16h6v5H3ZM15 16h6v5h-6ZM12 8v4m-6 4v-4h12v4",
  book: "M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14",
  layers: "m12 3 10 5-10 5L2 8ZM2 12l10 5 10-5M2 16l10 5 10-5",
  check: "m8 12 3 3 5-6M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z",
}

export function icon(name) {
  return `<svg class="icon icon-${name}" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true"><path d="${paths[name]}"/></svg>`
}
