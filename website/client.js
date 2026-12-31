import { search } from "./search.js"

const $ = selector => document.querySelector(selector)
const all = selector => document.querySelectorAll(selector)
const root = document.documentElement

const theme = $(".theme")
const dark = matchMedia("(prefers-color-scheme: dark)")
function isDark() {
  return root.dataset.theme ? root.dataset.theme === "dark" : dark.matches
}
function themeLabel() {
  theme.setAttribute("aria-label", `Use ${isDark() ? "light" : "dark"} theme`)
}
themeLabel()
dark.addEventListener("change", themeLabel)
theme.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark"
  // Heme's own guides share this origin and key, so the choice follows the reader.
  try { localStorage.setItem("heme-theme", root.dataset.theme) } catch {}
  themeLabel()
})

for (const dialog of all("dialog")) {
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close())
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close()
  })
}

const menu = $("#mobile-nav")
const guides = $("#guides")
function revealGuide() {
  const link = guides.querySelector('[aria-current="page"]')
  if (link) guides.scrollTop = Math.max(0, link.offsetTop - guides.clientHeight / 2)
}
revealGuide()
$(".menu-toggle").addEventListener("click", () => {
  menu.append(guides)
  menu.showModal()
  revealGuide()
})
menu.addEventListener("close", () => $("#sidebar").append(guides))
matchMedia("(min-width: 961px)").addEventListener("change", () => menu.close())

const toc = [...all("aside nav a")]
const sections = toc.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))))
if (sections.length) {
  let previous
  function followHeading() {
    const last = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
    const current = last ? toc.at(-1) : toc[sections.findLastIndex(h => h.getBoundingClientRect().top < 125)]
    if (current === previous) return
    previous?.removeAttribute("aria-current")
    current?.setAttribute("aria-current", "location")
    if (current) {
      const container = $("aside")
      const top = current.getBoundingClientRect().top
      if (top < container.getBoundingClientRect().top || top > window.innerHeight - 50) {
        container.scrollTop += top - window.innerHeight / 2
      }
    }
    previous = current
  }
  followHeading()
  window.addEventListener("scroll", followHeading, { passive: true })
}
for (const link of all(".compact-toc a")) {
  link.addEventListener("click", () => { $(".compact-toc").open = false })
}

for (const button of all(".copy")) {
  let reset
  button.addEventListener("click", async () => {
    const code = button.closest(".example").querySelector("code")
    const label = button.querySelector("span")
    try {
      await navigator.clipboard.writeText(code.textContent)
      label.textContent = "Copied"
    } catch {
      window.getSelection().selectAllChildren(code)
      label.textContent = "Selected"
    }
    clearTimeout(reset)
    reset = setTimeout(() => { label.textContent = "Copy" }, 1800)
  })
}

const photo = $("#photo")
for (const link of all("[data-enlarge]")) {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const original = link.querySelector("img")
    const big = photo.querySelector("img")
    big.src = original.src
    big.alt = original.alt
    photo.querySelector("figcaption").textContent = original.alt
    photo.showModal()
  })
}

const dialog = $("#search")
const input = dialog.querySelector("input")
const matches = $("#matches")
const feedback = $("#feedback")
let index
let selected
function select(link) {
  selected?.removeAttribute("aria-current")
  selected = link
  if (!link) return
  link.setAttribute("aria-current", "true")
  link.scrollIntoView({ block: "nearest" })
}
function renderResults() {
  if (!index) return
  matches.replaceChildren()
  for (const { href, title, label } of search(index, input.value)) {
    const link = document.createElement("a")
    const context = document.createElement("small")
    link.href = href
    context.textContent = label
    link.append(context, title)
    link.addEventListener("click", () => dialog.close())
    matches.append(link)
  }
  const count = matches.children.length
  feedback.textContent = !input.value.trim() ? "Suggested guides" : count ?
    `${count} result${count === 1 ? "" : "s"}` : "No results. Try a shorter term, such as “range” or “claim”."
  select(matches.firstElementChild)
}
async function openSearch() {
  input.value = ""
  matches.replaceChildren()
  selected = null
  feedback.textContent = "Loading guides…"
  dialog.showModal()
  input.focus()
  try {
    if (!index) {
      const response = await fetch(new URL("search.json", import.meta.url))
      if (!response.ok) throw new Error("Search unavailable")
      index = await response.json()
    }
    if (dialog.open) renderResults()
  } catch {
    feedback.textContent = "Could not load search. Reopen it to try again."
  }
}
input.addEventListener("input", renderResults)
input.addEventListener("keydown", event => {
  // The native search input consumes Escape to clear its value.
  if (event.key === "Escape") {
    event.preventDefault()
    dialog.close()
    return
  }
  if (!selected) return
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault()
    const down = event.key === "ArrowDown"
    select(down ? selected.nextElementSibling ?? matches.firstElementChild :
      selected.previousElementSibling ?? matches.lastElementChild)
  } else if (event.key === "Enter") {
    event.preventDefault()
    selected.click()
  }
})
if (/Mac|iPhone|iPad/.test(navigator.platform)) $(".search-button kbd").textContent = "⌘ K"
$(".search-button").addEventListener("click", openSearch)
document.addEventListener("keydown", event => {
  if ($("dialog[open]") || event.altKey ||
      (event.target instanceof Element && event.target.matches("input, textarea, [contenteditable]"))) return
  if ((!event.metaKey && !event.ctrlKey && event.key === "/") ||
      ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) {
    event.preventDefault()
    openSearch()
  }
})
