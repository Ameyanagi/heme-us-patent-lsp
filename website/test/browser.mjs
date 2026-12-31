import { chromium } from "playwright-core"
import { join, normalize } from "node:path"
import { base, origin, root } from "../site.mjs"

export const site = origin + base
export async function launch() {
  return chromium.launch({ channel: "chrome", headless: true, chromiumSandbox: true })
}

// Exercise the real project subpath without a network dependency or local port.
export async function openPage(browser, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 940 }, ...options })
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  page.on("requestfailed", request => {
    if (request.failure()?.errorText !== "net::ERR_ABORTED") errors.push(request.url())
  })
  await page.route("**/*", async route => {
    const address = route.request().url()
    if (!address.startsWith(site)) return route.abort()
    const path = normalize(decodeURIComponent(new URL(address).pathname.slice(base.length)))
    if (path.startsWith("..") || path.startsWith("/")) return route.abort()
    const file = join(root, "dist/site", path)
    await route.fulfill({ path: address.split(/[?#]/)[0].endsWith("/") ? join(file, "index.html") : file })
  })
  return { page, errors }
}
