import assert from "node:assert/strict"
import { readFileSync, statSync } from "node:fs"
import test from "node:test"
import { parse } from "parse5"
import { pages } from "../navigation.mjs"
import { search } from "../search.js"
import { base, family, framework, origin, read, root, url, versions } from "../site.mjs"

function* elements(node) {
  if (node.tagName) yield { name: node.tagName, ...Object.fromEntries(node.attrs.map(a => [a.name, a.value])) }
  for (const child of node.childNodes ?? []) yield* elements(child)
}

const index = JSON.parse(read("dist/site/search.json"))
const pagePaths = [...pages.map(p => url(p.slug)), base + "404.html"]
const html = path => read("dist/site/" + path.slice(base.length) + (path.endsWith("/") ? "index.html" : ""))

const targets = new Map(pagePaths.map(path => {
  const errors = []
  const all = [...elements(parse(html(path), { onParseError: error => errors.push(error.code) }))]
  const ids = new Set(all.filter(e => e.id).map(e => e.id))
  return [path, { ids, all, errors }]
}))

// Explain why an address on this site is broken, or return nothing.
const siblingDocs = family.map(item => item.docs)
function broken(ref, path = base) {
  const address = new URL(ref, origin + path)
  if (address.origin !== origin || siblingDocs.some(prefix => address.href.startsWith(prefix))) return
  const { pathname, hash } = address
  if (!pathname.startsWith(base)) return `${path} escapes site: ${ref}`
  if (targets.has(pathname)) {
    const id = decodeURIComponent(hash.slice(1))
    return id && !targets.get(pathname).ids.has(id) ? `${path}: ${ref}` : undefined
  }
  const asset = statSync(root + "/dist/site/" + pathname.slice(base.length), { throwIfNoEntry: false })
  return asset?.isFile() && asset.size ? undefined : `${path}: ${ref}`
}

test("every document parses, with a unique title heading and addressable sections", () => {
  for (const [path, { ids, all, errors }] of targets) {
    assert.deepEqual(errors, [], path)
    assert.equal(all.filter(e => e.name === "h1").length, 1, path)
    assert.equal(all.filter(e => e.id).length, ids.size, `Duplicate id on ${path}`)
  }
})

test("links, navigation, search results and assets resolve under the project path", () => {
  const failures = new Set()
  for (const [path, { all, ids }] of targets) {
    for (const element of all) {
      for (const attr of ["href", "src"]) if (attr in element) failures.add(broken(element[attr], path))
      for (const attr of ["aria-controls", "aria-labelledby"]) {
        if (attr in element) assert.ok(ids.has(element[attr]), `Missing ${element[attr]} in ${path}`)
      }
    }
  }
  for (const result of index) failures.add(broken(result.href))
  failures.delete(undefined)
  assert.deepEqual([...failures], [])
  const addresses = new Set(index.map(s => s.href))
  for (const p of pages) {
    assert.ok(addresses.has(url(p.slug)), p.slug)
    assert.ok(read("dist/site/sitemap.xml").includes(`<loc>${origin}${url(p.slug)}</loc>`))
  }
})

test("the README links to every guide, and the site links to Heme and its sibling servers", () => {
  const links = [...read("README.md").matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1]).filter(href => href.startsWith(origin + base))
  for (const { slug } of pages) assert.ok(links.includes(origin + url(slug)), slug || "home")
  assert.deepEqual(links.map(href => broken(href)).filter(Boolean), [])
  for (const path of [base, url("protocol")]) {
    const refs = new Set(targets.get(path).all.map(e => e.href))
    assert.ok(refs.has(framework), path)
    for (const { slug, docs, repo } of family) {
      assert.ok(refs.has(docs), `${slug} docs on ${path}`)
      assert.ok(refs.has(repo), `${slug} repo on ${path}`)
    }
  }
})

test("versions come from the extension and the package manifest", () => {
  const { version } = JSON.parse(read("editors/vscode/package.json"))
  const manifest = read("package.blood")
  assert.equal(versions.extension, version)
  assert.ok(manifest.includes(`toolchain: "${versions.blood}"`))
  assert.match(versions.heme, /^[0-9a-f]{8}$/)
  assert.ok(manifest.includes(`rev: "${versions.heme}`))
  assert.ok(html(base).includes(`Version ${version} `))
  for (const path of pagePaths) {
    assert.ok(html(path).includes(`Heme US Patent ${version} · Blood ${versions.blood} · Heme ${versions.heme}`), path)
  }
  // The guides name the pinned revision and toolchain in prose.
  assert.ok(html(url("protocol")).includes(versions.heme))
  for (const slug of ["getting-started", "protocol"]) assert.ok(html(url(slug)).includes(`Blood ${versions.blood}`), slug)
})

test("the guides use the commands, artifact and capability that the project ships", () => {
  const guide = read("docs/getting-started.md")
  const titles = JSON.parse(read("editors/vscode/package.nls.json"))
  for (const key of ["command.openExample", "command.openSpecification"]) {
    assert.ok(guide.includes(`**Heme US Patent: ${titles[key]}**`), key)
  }
  assert.ok(read(".github/workflows/ci.yml").includes("name: heme-us-patent-linux-x64\n"))
  assert.ok(guide.includes("`heme-us-patent-linux-x64`"))
  const caps = [...read("package.blood").matchAll(/^ {4}(?: {4})?(caps: .+)$/gm)].map(m => m[1])
  assert.deepEqual(new Set(caps), new Set(["caps: [.Stdio]", "caps: []"]))
  assert.ok(read("docs/protocol.md").includes(caps[0]))
})

test("VS Code images are original PNGs with accurate dimensions and useful alt text", () => {
  for (const path of [base, url("getting-started")]) {
    const images = targets.get(path).all.filter(e => e.name === "img" && e.src?.endsWith(".png"))
    assert.equal(images.length, 1, path)
    for (const { src, alt, width, height } of images) {
      const name = src.slice(base.length)
      const file = readFileSync(root + "/dist/site/" + name)
      assert.ok(file.equals(readFileSync(root + "/docs/" + name)))
      assert.equal(file.toString("ascii", 1, 4), "PNG")
      assert.equal(file.readUInt32BE(16), Number(width))
      assert.equal(file.readUInt32BE(20), Number(height))
      assert.ok(alt.length > 30, src)
    }
  }
})

test("the site serves its own fonts with their license", () => {
  const css = read("dist/site/style.css")
  assert.doesNotMatch(css, /https?:/)
  for (const family of ["geist", "geist-mono"]) {
    assert.ok(css.includes(`url(${family}.woff2)`))
    assert.equal(readFileSync(`${root}/dist/site/${family}.woff2`).toString("ascii", 0, 4), "wOF2")
    assert.match(read(`dist/site/${family}-LICENSE.txt`), /SIL OPEN FONT LICENSE/i)
  }
  for (const [path, { all }] of targets) {
    const loaded = all.filter(e => e.src || (e.name === "link" && e.rel !== "canonical"))
    for (const e of loaded) assert.ok((e.src ?? e.href).startsWith(base), `${path}: ${e.src ?? e.href}`)
  }
})

test("search ranks guides and section titles above incidental mentions", () => {
  for (const [query, target] of [
    ["getting-started", url("getting-started")], ["install", url("getting-started")],
    ["specification", url("specification")], ["Claim references", url("claims")],
    ["inlay", url("specification") + "#unit-conversion-hints"],
    ["18000 nm", url("getting-started") + "#try-the-specification-example"],
    ["collector.uspat", url("getting-started") + "#try-the-specification-example"],
    ["quick fix", url("claims") + "#quick-fixes"], ["call hierarchy", url("features") + "#claim-dependency-call-hierarchy"],
    ["Shift+Alt+H", url("features")],
    ["unit conversion", url("specification") + "#unit-conversion-hints"], ["missing-claim", url("claims") + "#warnings"],
    ["preference-range", url("specification") + "#nested-preferred-ranges"],
    ["LocationLink", url("features") + "#go-to-definition"], ["push diagnostics", url("protocol") + "#push-diagnostics"],
    ["heme-patent-us", url("protocol") + "#language-id"],
  ]) assert.equal(search(index, query)[0]?.href, target, query)
  assert.deepEqual(search(index, "doesNotExistInTheDraft"), [])
  assert.deepEqual(search(index, "").map(r => r.href), pages.slice(1).map(p => url(p.slug)))
})
