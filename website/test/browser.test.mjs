import assert from "node:assert/strict"
import test, { after, before } from "node:test"
import { pages } from "../navigation.mjs"
import { launch, openPage, site } from "./browser.mjs"

let browser
before(async () => { browser = await launch() })
after(async () => { await browser?.close() })

async function fixture(t, options) {
  const { page, errors } = await openPage(browser, options)
  page.setDefaultTimeout(6000)
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  return page
}

const path = new URL(site).pathname

test("desktop search, deep links, copy and color preference", async t => {
  const page = await fixture(t, { colorScheme: "light", permissions: ["clipboard-read", "clipboard-write"] })
  await page.goto(site)
  assert.equal(await page.evaluate(() => performance.getEntriesByType("resource")
    .some(r => r.name.endsWith("/search.json"))), false)
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
  const light = await background()
  await page.getByRole("button", { name: "Use dark theme" }).click()
  assert.notEqual(await background(), light)
  await page.getByRole("button", { name: "Use light theme" }).waitFor()
  await page.keyboard.press("Control+k")
  const field = page.getByRole("searchbox")
  await field.fill("install")
  const first = page.locator("#matches a").first()
  await first.waitFor()
  assert.equal(await first.getAttribute("href"), path + "getting-started/")
  await page.keyboard.press("ArrowDown")
  assert.equal(await page.locator("#matches a").nth(1).getAttribute("aria-current"), "true")
  await page.keyboard.press("ArrowUp")
  await page.keyboard.press("Enter")
  await page.waitForURL(site + "getting-started/")
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark")
  await page.locator(".example .copy").first().click()
  const code = await page.locator(".example code").first().textContent()
  assert.ok(code.includes("scripts/package.sh"))
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), code)
  await page.locator(".example .copy").first().getByText("Copied").waitFor()
  const heading = page.locator("aside nav a").first()
  const hash = await heading.getAttribute("href")
  await heading.click()
  await page.waitForURL(site + "getting-started/" + hash)
  const top = await page.locator(hash).evaluate(el => el.getBoundingClientRect().top)
  assert.ok(top > 67 && top < 125, String(top))
  await page.keyboard.press("/")
  await field.fill("doesNotExistInTheDraft")
  await page.locator("#feedback").getByText("No results", { exact: false }).waitFor()
  await page.keyboard.press("Escape")
  assert.equal(await page.locator("dialog[open]").count(), 0)
})

test("a search result opens the matching section in place", async t => {
  const page = await fixture(t)
  await page.goto(site + "claims/")
  await page.getByRole("button", { name: "Search docs" }).click()
  await page.getByRole("searchbox").fill("quick fixes")
  await page.locator("#matches a").first().click()
  await page.waitForURL(site + "claims/#quick-fixes")
  assert.equal(await page.locator("dialog[open]").count(), 0)
  await page.locator('aside a[href="#quick-fixes"][aria-current="location"]').waitFor()
})

test("the VS Code screenshot enlarges on the home page and closes three ways", async t => {
  const page = await fixture(t)
  await page.goto(site)
  const shot = page.locator(".tour .screenshot")
  const open = page.locator("#photo[open]")
  const large = open.locator("img")
  await shot.click()
  await large.evaluate(img => img.decode())
  assert.equal(await large.getAttribute("src"), await shot.locator("img").evaluate(img => img.src))
  assert.match(await large.getAttribute("alt"), /Change reference to Claim 2/)
  const width = locator => locator.evaluate(img => img.getBoundingClientRect().width)
  assert.ok(await width(large) > await width(shot.locator("img")) * 1.3)
  await page.getByRole("button", { name: "Close screenshot" }).click()
  assert.equal(await open.count(), 0)
  await shot.focus()
  await page.keyboard.press("Enter")
  await open.waitFor()
  await page.keyboard.press("Escape")
  assert.equal(await open.count(), 0)
  assert.equal(await shot.evaluate(el => el === document.activeElement), true)
  await shot.click()
  await open.waitFor()
  await page.mouse.click(4, 4)
  assert.equal(await open.count(), 0)
  assert.equal(page.url(), site)
})

test("mobile drawer, contents list and screenshot work by touch", async t => {
  const page = await fixture(t, { viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true })
  await page.goto(site)
  await page.getByRole("link", { name: "Follow the example" }).tap()
  await page.waitForURL(site + "getting-started/#try-the-claims-example")
  await page.locator("article .screenshot").tap()
  const large = page.locator("#photo[open] img")
  await large.evaluate(img => img.decode())
  await page.getByRole("button", { name: "Close screenshot" }).tap()
  await page.getByRole("button", { name: "Open navigation" }).tap()
  const drawer = page.locator("#mobile-nav")
  assert.equal(await drawer.locator('[aria-current="page"]').textContent(), "Install and first draft")
  await drawer.getByRole("link", { name: "Claim references", exact: true }).tap()
  await page.waitForURL(site + "claims/")
  assert.equal(await drawer.isVisible(), false)
  await page.locator(".compact-toc summary").tap()
  await page.locator(".compact-toc").getByRole("link", { name: "Warnings", exact: true }).tap()
  await page.waitForURL(site + "claims/#warnings")
  await page.getByRole("button", { name: "Open navigation" }).tap()
  await drawer.getByRole("button", { name: "Close navigation" }).tap()
  assert.equal(await drawer.isVisible(), false)
  // The guides return to the sidebar in the dialog's asynchronous close event.
  await page.locator("#sidebar #guides").waitFor({ state: "attached" })
})

test("every page fits a 320px phone, with usable header controls", async t => {
  const page = await fixture(t, { viewport: { width: 320, height: 700 }, colorScheme: "dark" })
  for (const address of [...pages.map(({ slug }) => slug ? slug + "/" : ""), "404.html"]) {
    await page.goto(site + address)
    const { width, controls } = await page.evaluate(async () => {
      await document.fonts.ready
      const boxes = [...document.querySelectorAll(".bar > *")].map(el => el.getBoundingClientRect()).filter(r => r.width)
      return { width: document.documentElement.scrollWidth, controls: boxes.map(r => [r.left, r.right]) }
    })
    assert.equal(width, 320, address || "home")
    assert.equal(controls.length, 4, address || "home")
    for (const [i, [left, right]] of controls.entries()) {
      assert.ok(left >= (controls[i - 1]?.[1] ?? 0) && right <= 320, `Control ${i} on ${address || "home"}`)
    }
  }
})

test("guides stay readable and navigable without JavaScript", async t => {
  const page = await fixture(t, { javaScriptEnabled: false })
  await page.goto(site + "claims/")
  assert.equal(await page.locator(".copy, .theme, .search-button").filter({ visible: true }).count(), 0)
  await page.locator("#guides").getByRole("link", { name: "Editor features" }).click()
  await page.waitForURL(site + "features/")
  const mobile = await fixture(t, { javaScriptEnabled: false, viewport: { width: 320, height: 700 } })
  await mobile.goto(site + "claims/")
  const layout = await mobile.evaluate(() => {
    const nav = document.getElementById("guides").getBoundingClientRect()
    const main = document.getElementById("content").getBoundingClientRect()
    return { scrollWidth: document.documentElement.scrollWidth, navBottom: nav.bottom, mainTop: main.top }
  })
  assert.equal(layout.scrollWidth, 320)
  assert.ok(layout.navBottom <= layout.mainTop + 1, JSON.stringify(layout))
})
