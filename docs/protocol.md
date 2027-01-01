# Protocol and verification

Heme US Patent is a language server that speaks LSP over standard I/O. The VS Code extension bundles it. Any other client can start the same executable.

## Run the server

Build it from a clean checkout with Blood 0.0.30 and Clang 16 or later.

```sh
scripts/fetch.sh
blood build --frozen --release -o heme-us-patent-lsp
```

Start `heme-us-patent-lsp` as a child process and exchange LSP messages over stdin and stdout. It takes no arguments. Payloads can be up to 16 MiB.

The server uses [Heme](https://ameyanagi.github.io/heme-lsp/), an experimental LSP framework for Blood. The [manifest](../package.blood) and [lock file](../package.lock) pin one public revision, [70396398](https://github.com/Ameyanagi/heme-lsp/tree/70396398deb96905ba6fb223763d5fe6eb5f3915). Handlers are registered with `Server.checked`, which [validates them](https://ameyanagi.github.io/heme-lsp/registration/) before the first message. A registration mistake stops startup with an error that names the field, so a feature cannot silently disappear.

## Language ID

Send `heme-patent-us` as the `languageId` in `textDocument/didOpen`. The server ignores documents in any other language. The VS Code client sends only `file` and `untitled` documents.

A name that ends in `.jppat` excludes a document, even with the US language ID. The server checks the URI text, including percent-encoded and uppercase forms, and does not open the file. Excluded documents receive no diagnostics, and requests for them return no results.

## One draft at a time

Each document has its own in-memory index, which is removed when the document closes. References, hierarchy items, hints and edits never cross from one open draft to another.

Edits arrive as incremental changes. For a local claim edit, the server scans again from the preceding heading to the next unchanged one, shifts later positions and checks the diagnostics for the whole draft. A changed section label or an ambiguous boundary causes a full rebuild. A specification is read again after every edit.

## Supported requests

| Feature | Method |
| --- | --- |
| Hover | `textDocument/hover` |
| Definitions | `textDocument/definition` |
| References | `textDocument/references` |
| Highlights | `textDocument/documentHighlight` |
| Outline | `textDocument/documentSymbol` |
| Completion | `textDocument/completion` |
| Quick Fixes | `textDocument/codeAction`, kind `quickfix` |
| Unit hints | `textDocument/inlayHint` |
| Folding | `textDocument/foldingRange` |
| Selection steps | `textDocument/selectionRange` |
| Claim dependencies | `textDocument/prepareCallHierarchy`, `callHierarchy/incomingCalls`, `callHierarchy/outgoingCalls` |

Some results depend on what the client advertises.

- **Quick Fixes** need `textDocument.codeAction.codeActionLiteralSupport` and `workspace.workspaceEdit.documentChanges`. Without both, the list is empty.
- **Edit descriptions** need `workspace.workspaceEdit.changeAnnotationSupport`. They never ask for confirmation.
- **Definition links** need `textDocument.definition.linkSupport`. Other clients receive ordinary locations.

## Push diagnostics

The server sends `textDocument/publishDiagnostics` after a draft opens or changes. It does not advertise pull diagnostics, because VS Code would then list each warning twice. Every diagnostic has the source `heme-us-patent` and one of the [documented codes](claims.md#warnings).

## Offline capability model

Blood requires a package to declare the system capabilities it uses. This package and its Heme dependency declare one, `.Stdio`.

```text
caps: [.Stdio]
```

The server has no file, network or process capability. It analyzes the text that the editor sends and does not open the files that URIs name. The VS Code extension starts its own bundled binary, and workspace settings cannot replace it. Other extensions and editor features have their own behavior.

## Verify a checkout

Install Xvfb and xauth for the editor tests. Set `VSCODE_BIN` if the VS Code executable is outside `PATH`.

```sh
scripts/fetch.sh
blood check --frozen
blood lint --frozen
blood test --frozen --engine native
blood test --frozen --engine vm
blood test --frozen --engine native --seeds 4096
blood test --frozen --release
blood test --frozen --asan
blood test --frozen --ubsan
scripts/package.sh
scripts/test-vscode.sh
scripts/test-vscode.sh --packaged
```

The seed sweep compares incremental updates with a fresh parse after randomized edits. Both editor runs use disposable profiles in Restricted Mode. The second installs only the packaged VSIX.

[CI](../.github/workflows/ci.yml) runs these commands and checks the shell scripts. On `main` it then uploads the VSIX it tested. A separate [workflow](../.github/workflows/pages.yml) builds and tests this site.

## Related projects

- [Heme](https://ameyanagi.github.io/heme-lsp/) ([GitHub](https://github.com/Ameyanagi/heme-lsp)) is the framework. Its guides cover [navigation and structure](https://ameyanagi.github.io/heme-lsp/structure/), [quick fixes](https://ameyanagi.github.io/heme-lsp/actions/) and [change annotations](https://ameyanagi.github.io/heme-lsp/change-annotations/).
- [Heme JP Patent](https://ameyanagi.github.io/heme-jp-patent-lsp/) ([GitHub](https://github.com/Ameyanagi/heme-jp-patent-lsp)) checks ranges and claims in Japanese patent drafts.
- [Heme US Law](https://ameyanagi.github.io/heme-us-law-lsp/) ([GitHub](https://github.com/Ameyanagi/heme-us-law-lsp)) follows section references between US Code drafts.
- [Heme JP Law](https://ameyanagi.github.io/heme-jp-law-lsp/) ([GitHub](https://github.com/Ameyanagi/heme-jp-law-lsp)) follows article references between Japanese statutes.

The code is available under the [MIT License](../LICENSE-MIT) or the [Apache License 2.0](../LICENSE-APACHE), at your option.
