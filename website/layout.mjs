import { figure } from "./figure.mjs"
import { groups, pages } from "./navigation.mjs"
import { base, escape, family, framework, icon, origin, repository, url, versions } from "./site.mjs"

const brand = `<a href="${base}" class="brand" aria-label="Heme US Patent home">
  <img src="${base}mark.svg" width="35" height="35" alt=""><span>Heme<small>US Patent</small></span></a>`

function header({ slug }) {
  const tabs = ["specification", "claims"]
  const active = slug === undefined ? null : tabs.includes(slug) ? slug : ""
  const link = (to, text) => `<a href="${url(to)}"${active === to ? ' class="active"' : ""}${slug === to ? ' aria-current="page"' : ""}>${text}</a>`
  return `<header class="site-header"><div class="bar">
    <button type="button" class="menu-toggle" aria-label="Open navigation" aria-haspopup="dialog">${icon("menu")}</button>
    ${brand}
    <nav aria-label="Main">${link("", "Documentation")}${link("specification", "Specification")}${link("claims", "Claims")}</nav>
    <button type="button" class="search-button" aria-keyshortcuts="Control+k Meta+k /" aria-haspopup="dialog">
      ${icon("search")}<span>Search docs</span><kbd>Ctrl K</kbd>
    </button>
    <a class="source" href="${repository}">GitHub ${icon("external")}</a>
    <button type="button" class="theme" aria-label="Switch color theme">${icon("moon")}${icon("sun")}</button>
  </div></header>`
}

function navigation(page) {
  return `<nav id="guides" aria-label="Documentation">
    ${groups.map(([group, entries]) => `<details open>
      <summary>${group}${icon("chevron")}</summary>
      ${Object.entries(entries).map(([slug, label]) =>
        `<a href="${url(slug)}"${page.slug === slug ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
    </details>`).join("")}
    <div class="nav-repo"><a href="${repository}">GitHub repository ${icon("external")}</a>
    <a href="${framework}">Heme framework guides ${icon("external")}</a></div>
  </nav>`
}

const dialogs = `<dialog id="mobile-nav" aria-label="Guide navigation">
  <div class="dialog-bar">${brand}<button type="button" data-close aria-label="Close navigation">${icon("close")}</button></div>
</dialog>
<dialog id="search" aria-label="Search documentation">
  <div class="dialog-bar">${icon("search")}
    <input type="search" placeholder="Search the guides…" aria-label="Search the guides"
      aria-controls="matches" autocomplete="off" spellcheck="false" autofocus>
    <button type="button" data-close aria-label="Close search">${icon("close")}</button></div>
  <p role="status" id="feedback"></p>
  <div id="matches"></div>
  <div class="keys"><kbd>↑</kbd> <kbd>↓</kbd> Navigate <kbd>Enter</kbd> Open <kbd>Esc</kbd> Close</div>
</dialog>
<dialog id="photo" aria-label="VS Code screenshot">
  <button type="button" data-close aria-label="Close screenshot">${icon("close")}</button>
  <figure tabindex="0"><img alt=""><figcaption></figcaption></figure>
</dialog>`

export function layout(page, content, kind) {
  const title = escape(page.title === "Heme US Patent" ? page.title : page.title + " · Heme US Patent")
  const description = escape((page.description || page.label).replace(/\s+/g, " ").slice(0, 230))
  const pageUrl = `${origin}${url(page.slug)}`
  const canonical = kind === "missing" ? '<meta name="robots" content="noindex">' :
    `<link rel="canonical" href="${pageUrl}">\n  <meta property="og:url" content="${pageUrl}">`
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  ${canonical}
  <meta property="og:type" content="${kind === "reader" ? "article" : "website"}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${origin}${base}screenshots/us-patent.png">
  <link rel="icon" href="${base}mark.svg">
  <link rel="preload" href="${base}geist.woff2" as="font" type="font/woff2" crossorigin>
  <script>
    const site = document.documentElement
    site.classList.add("js")
    try { site.dataset.theme = localStorage.getItem("heme-theme") || "" } catch {}
  </script>
  <link rel="stylesheet" href="${base}style.css">
  <script type="module" src="${base}client.js"></script>
</head>
<body class="${kind}">
  <a href="#content" class="skip">Skip to content</a>
  ${header(page)}
  <div class="layout">
    <div id="sidebar">${navigation(page)}</div>
    ${content}
  </div>
  <footer><div><span>Heme US Patent ${versions.extension} · Blood ${versions.blood} · Heme ${versions.heme}</span>
    <a href="${framework}">Heme framework</a>
    <a href="${repository}#license">License</a>
    <a href="${repository}">GitHub ${icon("external")}</a></div></footer>
  ${dialogs}
</body>
</html>`
}

export const overview = {
  ...pages[0], title: "Heme US Patent",
  description: "Draft a US patent specification and its claims in VS Code. Compare preferred ranges with example values and follow numbered claim references, offline.",
}

export function home(tutorial) {
  const [shot] = tutorial.screenshots
  if (!shot) throw new Error("The home page needs the VS Code screenshot in docs/getting-started.md")
  const steps = [
    ["Find the broken reference", "Claim 5 cites claim 9, which has no heading in the draft."],
    ["Read the candidates", "Quick Fix lists earlier claims with an excerpt from each one."],
    ["Choose a claim", "Only the reference number changes and the warning clears."],
    ["Undo it", "One Undo brings back the original number and its warning."],
  ]
  const cards = [
    ["layers", "specification/#nested-preferred-ranges", "Compare preferred ranges", "See each range beside the values in your examples."],
    ["ruler", "specification/#unit-conversion-hints", "Read exact conversions", "Beside a range in µm, 18000 nm also reads = 18 µm."],
    ["link", "claims/#warnings", "Catch broken references", "Find missing, duplicate and self-referring claims."],
    ["tree", "features/#claim-dependency-call-hierarchy", "Trace claim dependencies", "List the claims that cite a claim, or that it cites."],
    ["book", "features/", "Move through a draft", "Use definitions, highlights, folds and the outline."],
    ["check", "protocol/#offline-capability-model", "Work offline", "The server reads only the text your editor sends."],
  ]
  return layout(overview, `<main id="content">
    <section class="hero">
      <div>
        <div class="eyebrow"><span class="dot"></span> Version ${versions.extension} <span class="muted">/</span> Experimental</div>
        <h1>Draft US patents with the numbers <em>in view.</em></h1>
        <p>Compare preferred ranges with the values in each example, and follow numbered claims in both directions. All in VS Code, from the text you have open.</p>
        <div class="actions"><a class="primary" href="${url("getting-started")}">Get started ${icon("next")}</a>
          <a class="secondary" href="${url("specification")}">What it checks</a></div>
      </div>
      <div class="model">${figure()}</div>
    </section>
    <section class="tour" aria-labelledby="tour-heading">
      <div class="tour-text">
        <div class="eyebrow">Claims example</div>
        <h2 id="tour-heading">Fix a broken claim reference</h2>
        <ol class="steps">${steps.map(([name, text]) => `<li><strong>${name}</strong><span>${text}</span></li>`).join("")}</ol>
        <a href="${url("getting-started")}#try-the-claims-example" class="more">Follow the example ${icon("next")}</a>
      </div>
      <figure>${shot.html}
        <figcaption>Quick Fix in VS Code, with the bundled <code>dew.uspat</code> draft in Restricted Mode.</figcaption>
      </figure>
    </section>
    <section class="explore">
      <h2>What you can do</h2><div>
      ${cards.map(([symbol, path, title, subtitle]) => `<a href="${base}${path}">
        ${icon(symbol)}<strong>${title}</strong><span>${subtitle}</span>${icon("next")}</a>`).join("")}
      </div>
    </section>
    <section class="related">
      <h2>Related projects</h2>
      <ul>${family.map(({ name, docs, repo, summary }) => `<li>
        <a href="${docs}">${name} ${icon("external")}</a>
        <span>${summary}</span>
        <a class="repo-link" href="${repo}" aria-label="${name} on GitHub">GitHub ${icon("external")}</a>
      </li>`).join("")}</ul>
      <p>Heme US Patent is an experimental editing aid. It does not give legal advice, assess patent validity or check filing requirements. A quiet editor only means that the supported checks found no issue.</p>
    </section>
  </main>`, "home")
}

export function article(page) {
  const i = pages.findIndex(p => p.slug === page.slug)
  const adjacent = (p, prev) => p ? `<a href="${url(p.slug)}" rel="${prev ? "prev" : "next"}">
    <small>${prev ? icon("back") + " Previous" : "Next " + icon("next")}</small>${p.label}</a>` : "<span></span>"
  const sections = page.headings.slice(1)
  const list = sections.map(h =>
    `<a href="#${escape(h.id)}"${h.level > 2 ? ' class="subsection"' : ""}>${escape(h.title)}</a>`).join("")
  const source = `<a class="source" href="${repository}/blob/main/${page.source}">View source ${icon("external")}</a>`
  return layout(page, `<main id="content">
    <div class="crumb"><a href="${base}">Docs</a> ${icon("chevron")} ${page.group}</div>
    ${sections.length ? `<details class="compact-toc"><summary>On this page</summary>${list}</details>` : ""}
    <article>${page.html}</article>
    <div class="article-end">${source}</div>
    <nav class="adjacent" aria-label="More guides">${adjacent(pages[i - 1], true)}${adjacent(pages[i + 1], false)}</nav>
  </main>
  <aside>${sections.length ? `<nav aria-label="On this page"><strong>On this page</strong>${list}</nav>` : ""}${source}</aside>`, "reader")
}

export function missing() {
  return layout({ title: "Page not found", description: "Find a guide in the Heme US Patent documentation." },
    `<main id="content"><div class="eyebrow">404</div><h1>Page not found</h1>
    <p>Search the guides or return to the documentation.</p><a class="primary" href="${base}">Heme US Patent documentation ${icon("next")}</a></main>`, "missing")
}
