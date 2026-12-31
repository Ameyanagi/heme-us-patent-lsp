# Heme US Patent documentation site

[Read the published guides](https://ameyanagi.github.io/heme-us-patent-lsp/). The renderer and visual design follow the [Heme documentation site](https://github.com/Ameyanagi/heme-lsp/tree/main/website).

## Edit a guide

Keep the content in [docs](../docs/) and use repository-relative Markdown links. Add new files to [the navigation](navigation.mjs). A file named `docs/claims.md` becomes `/heme-us-patent-lsp/claims/`. The build checks for missing guides, duplicate page names and missing linked source files.

Use `uspat` for a code block that shows a draft. Quote server output only after you have seen it in the editor or a test. The [project README](../README.md) links to pages and sections of the site, and the tests check those links.

Store PNG screenshots in `docs/screenshots/` and describe the visible result in the Markdown alt text. The home page reuses the first screenshot in `docs/getting-started.md`. The current one shows `examples/dew.uspat` in a clean VS Code profile.

## Build and check

Use Node.js 24 or newer and npm. The browser tests use an installed Google Chrome. Run the commands from the repository root.

```sh
npm ci --prefix website --ignore-scripts
npm test --prefix website
```

The test command rebuilds `dist/site/` and leaves the VSIX in `dist/` alone. It validates the generated HTML, links, anchors, search entries, versions and screenshot dimensions, then exercises the site in headless Chrome. Browser requests resolve to generated files locally under the GitHub Pages project path. For a build alone, run `npm run build --prefix website`.

## Publish

The [Documentation workflow](../.github/workflows/pages.yml) checks pull requests. On `main`, changes to the guides, examples, renderer, version files or workflows publish only `dist/site/` to GitHub Pages. A manual run on `main` can republish the same tree. The repository must use **Settings → Pages → GitHub Actions**.

The site serves its own CSS, JavaScript and fonts. Search loads its index when opened and runs locally. The build copies the SIL Open Font License for Geist and Geist Mono beside their WOFF2 files.
