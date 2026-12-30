# Heme US Patent

Edit a US patent claim draft in VS Code. Follow numbered claims in either direction, see where references break and choose a replacement for a single missing number. The [Blood](https://github.com/anomalyco/blood) server uses [Heme](https://github.com/Ameyanagi/heme-lsp) over standard I/O. Each open draft has its own in-memory index.

```text
1. A collector with a removable tray.
2. The collector of claim 1, wherein the tray has two guides.
```

This is an experimental editing aid. It does not give legal advice, assess patent validity or check filing requirements. A quiet editor only means the supported checks found no issue.

## Install in VS Code

If you used the combined **Heme Patent Claims** extension, uninstall or disable `heme-local.heme-patent` first. Both extensions register the same US language ID, so running both can duplicate results.

Use Linux x64, Blood 0.0.26, Clang 16+, Git, Node.js 22+ with npm, Bash, unzip and desktop VS Code. CI pins Node 24.13.1 and VS Code 1.151.1. The first build fetches the locked dependencies. Run the following from the repository root.

```sh
scripts/package.sh
code --install-extension "$PWD/dist/heme-us-patent-linux-x64.vsix"
```

The first command builds the native server and packages a **local, unsigned Linux x64 VSIX**. The second installs it in the selected VS Code profile. There is no Marketplace publishing step.

To try the development extension without installing it, use these commands instead.

```sh
scripts/build.sh
code --extensionDevelopmentPath="$PWD/editors/vscode" examples/dew.uspat
```

## Follow a broken reference

Press **Ctrl+Shift+P** and choose **Heme US Patent: Open Example**. The command opens a fresh, unsaved copy of the [synthetic draft](examples/dew.uspat) in **US Patent Claims** mode. It works in Restricted Mode.

1. Open **Outline** and select Claim 2. **Find All References** (**Shift+F12**) includes the range in Claim 4, where 2 is implicit in `1–3`.
2. Hover over a printed reference number to see the target's line number, first nonempty body line and reference count. **Go to Definition** (**F12**) opens the corresponding heading. For a duplicate number you can inspect all matching headings. Place the caret on a number or just after its last digit.
3. Place the caret on the underlined `9` in Claim 5 and press **Ctrl+.** for **Quick Fix**. Read the excerpts. For this exercise, choose **Change reference to Claim 2**. Only the reference number changes. The warning clears and **F12** leads to the second heading.
4. Press **Ctrl+Z** once to restore the original text and warning. To try completion, delete the number, press **Ctrl+Space** after `claim ` and choose Claim 2.

日本語版の VS Code では、コマンドパレットで **Heme US Patent: 米国の請求項のサンプルを開く** を選択します。米国形式の英語の草稿が未保存のコピーとして開きます。最後の `claim 9` の `9` にカーソルを置き、**Ctrl+.** を押して抜粋を確認します。練習として **Change reference to Claim 2** を選ぶと番号だけが変わります。**Ctrl+Z** を１回押すと、元の文章と警告が戻ります。

## Work on your own draft

Open a local `.uspat` file. For an unsaved draft, press **Ctrl+N**, then **Ctrl+K**, **M** and select **US Patent Claims**. The same language picker works on a local `.txt` file or an extensionless file. Plain text stays inactive by default. Switching back to **Plain Text** clears the warnings.

Hover over **Language Status** near the language name to see whether the service is starting, active or stopped. Manually choosing US mode on a `.jppat` file shows an inactive status and explains the exclusion. The extension description, example command and status messages are available in English and Japanese.

US Patent Claims mode wraps prose and allows six punctuation marks in Unicode highlighting by default. These are the en dash (–), em dash (—), single quotation marks (‘ ’) and double quotation marks (“ ”). Other Unicode settings, including highlights for invisible and bidirectional controls, remain in effect. The extension does not write settings files.

The client activates on the US draft language or the example command. It sends only `file` and `untitled` documents in that language. The server requires the explicit language ID `heme-patent-us`. A conflicting `.jppat` suffix also excludes a draft, even if a client sends the US language ID. The server checks the URI string without opening files.

The extension starts its own bundled binary in its binary directory. Workspace settings cannot supply a command or download URL. The server declares only `.Stdio` and analyzes the editor's text offline. Other editor features and extensions have their own behavior.

## What the server recognizes

- **Scope.** Start a claim on its own line. Indentation is optional. A body may continue for several lines. A reference can wrap before a number if the preceding line ends in a claim keyword, list separator or range operator. Blank lines, comments, named headings such as `Claim 3.` and numeric headings with body text stop the continuation.
- **Sections.** Headings such as `Claims`, `What is claimed:`, `What is claimed is:`, `In the Claims:` and `Listing of Claims:` start a claim section. The first heading can follow the colon on the same line, as in `What is claimed is: 1. A lamp.`. When a section marker exists, the parser ignores earlier numbered text. Otherwise it starts in a claim extract. Headings such as `Abstract of the Disclosure`, `Summary of the Invention`, `Remarks` and `Remarks/Arguments` end a section. Only status markers inside the claim section affect Quick Fixes. See [index.blood](src/index.blood) for the full vocabulary.
- **Headings.** Use `1.`, `Claim 1.` or `Claim 1:` followed by whitespace or a line break. A deeper numbered list after a colon or `steps of` is treated as method steps until a less indented numbered line or a named heading appears. A bare `Claim 2` on its own line is treated as an unfinished heading unless the preceding line ends with a connector such as `of` or `according to`.
- **References.** Within the body, `claim` and `claims` ignore ASCII case. Examples include `claim 1 or 2`, `claims 1, 2, or 4–6`, `claims 1; 2; or 9`, `claims 1 and/or 2`, `claims 1 through 3` and `claims 1 to 3 characterized in that …`. The scanner looks ahead up to 32 items to identify short lists such as `claim 1, 2, or 3`. A matching opening quote within 256 bytes on the same line helps distinguish a quoted citation from an inch measurement.
- **Lists.** A list can wrap on either side of the final conjunction, as in `claim 1, 2,` followed by `or 3`. The parser also recognizes `claims 1, 2 & 9`, `claim 1, 2–3, or 9` and the plural form `claims 1/9`. After a conjunction the scanner requires another conjunction or keyword to accept a further number. In `claim 1 and 3 or more screws` and `claim 1 and 4 of the sensors`, only 1 is a target. Repeat the keyword before a number to disambiguate it.
- **Listing rows.** The parser recognizes labels such as `Claim 3 (original):` and `Claim 4 (withdrawn – currently amended):`. A standalone row such as `Claims 4, 5 and 7–9 (canceled)`, `4. - 6. (canceled)` or `Claim 7 (not entered)` supplies no link target. See the examples in [USPTO MPEP §714, subsection II.C](https://www.uspto.gov/web/offices/pac/mpep/s714.html). The editor also skips standalone draft labels such as `1. [Canceled]`, `2. (canceled without prejudice)`, `3. (previously canceled)`, `4. [Deleted]` and `5. (Reserved)`. It makes no determination about any claim's status.
- **Numbers and notes.** Positive numbers can contain up to six ASCII or full-width decimal digits. Both widths have the same numeric value. Figure labels, component numbers and standalone measurements do not start links. Use `//` at line start or after whitespace for comments. A leading `#` after optional indentation also starts a note unless followed by a digit, as in `#8 screw`. These comments and the `.uspat` extension are conventions of this editor.
- **External references.** Nearby publication identifiers or source names can keep a citation out of the local index. Examples include `U.S. Pat. No. 9,123,456, as recited in claim 9`, `claims 9–12 of the ’456 patent`, `the parent application, claim 9`, `U.S. Patent No. RE45,123 claim 9` and `claim 9 of PCT/US2024/012345`. The source can end on the line immediately before the reference. On the same line the parser can look past up to 32 additional numbers for a trailing source. Unfamiliar wording, intervening paragraphs and other line breaks can make the scope ambiguous.
- **Completions.** Recognized references offer earlier, unambiguous headings. Completion adds a separating space when inserting a number directly before a word. It preserves mixed-width prefixes and continues in the width of the last typed digit. Forward links can still resolve.

The scanner uses punctuation and nearby words to distinguish references from quantities. In `claim 1 and 20–30 mm spacing`, only 1 is a target. A measurement split across lines, an unfamiliar phrase after a range or an ambiguous quotation can still confuse it. Repeating `claim` before each number makes the link explicit.

The parser draws on examples in [USPTO MPEP §608.01(n)](https://www.uspto.gov/web/offices/pac/mpep/s608.html). It makes no judgment about which forms to use in an application.

## Warnings and limits

| Code | Meaning |
| --- | --- |
| `missing-claim` | The target has no heading here. The warning names the referring claim when its heading is unique. Ranges report the first absent number. |
| `duplicate-claim` | A heading number occurred earlier in the draft. The warning links to the first heading in VS Code. |
| `repeated-reference` | The same printed number occurs in separate entries of one list. |
| `self-reference` | A claim references its own number, directly or in a range. |
| `reversed-range` | A range's first endpoint exceeds its last. |

The server reports at most one warning per citation entry and shows the first 100 warnings. Larger results carry a summary. Hover omits a missing-claim message already shown by a warning at the same position. If a range warning names a different missing number, hover still describes the selected endpoint.

**Quick Fix** works on a visible `missing-claim` warning for a single explicit reference. Select exactly its digits or place the caret on or just after them. You choose among up to four earlier headings in document order. The last choice shows the number of additional eligible headings omitted. No choice is preferred. One edit preserves the original ASCII or full-width digits and leaves headings untouched.

The choices use a narrower grammar than navigation. Ranges, lists, duplicate headings, status markers, wrapped or partially deleted references, mixed-width digits and leading zeroes can suppress them. A target must have an excerpt, come earlier in the document, have a lower number, and have either no apparent dependencies or a single resolved chain of earlier references. This structural check cannot determine which claim you intended. Completion remains available for a wider range of drafts.

An unfamiliar leading label such as `[amended in part]` can block Quick Fixes for the draft while leaving the heading in Outline. The server also withholds Quick Fixes when a possible source appears earlier in the referring claim, even if it cannot resolve that source. This conservative check can omit choices for ordinary prose containing `patent`, `application` or `publication`.

Overlapping intervals trigger a duplicate warning only when a printed endpoint repeats. Gaps alone, implied relationships such as “any preceding claim,” legal dependency rules, amendment status and cross-file links are outside the checks. Use one claim set per document. There is no PDF, DOCX or XML importer.

For local edits, the server uses Heme's changed lines to rescan from the preceding heading through the next unchanged heading. It shifts later positions and rechecks diagnostics across the draft, so adding a heading can clear warnings elsewhere. A changed section label, an ambiguous boundary or a lost heading at the end of that scan triggers a full rebuild.

A range occupies one index entry. Documents above 4,096 headings or 16,384 citation entries get an informational message and no partial index. Heme limits LSP payloads to 16 MiB.

## Other LSP clients

Run the following commands and start the resulting executable over stdio. Set the language ID to `heme-patent-us`. The Heme API is experimental. The [manifest](package.blood) and [lock](package.lock) pin a public Git revision.

```sh
scripts/fetch.sh
blood build --frozen --release -o heme-us-patent-lsp
```

Quick Fixes require [Heme's versioned edit support](https://github.com/Ameyanagi/heme-lsp/blob/4b8d98a3406b5c0f436a84c4fa15c7e2d9861f6a/docs/actions.md). The client must advertise `textDocument.codeAction.codeActionLiteralSupport` and `workspace.workspaceEdit.documentChanges`. The VS Code client discards a pending response if the document closes, its language or version changes, or the request is canceled.

## Verify a clean checkout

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

The seed sweep runs the randomized tests, including comparisons with a fresh parse after each edit. The ordinary run covers the remaining regressions and the public Heme session. [CI](.github/workflows/ci.yml) also checks the shell scripts. Install Xvfb and xauth for the isolated editor tests. Set `VSCODE_BIN` to the VS Code executable if it is outside PATH.

To compare update costs, run `blood bench --frozen --samples 15 --warmup-ms 25 --min-ms 100`. The [paired Blood benchmarks](src/benchmark_tests.blood) alternate a reference edit and undo in 32- and 512-claim drafts. The `lines` pairs insert and remove a continuation in 512-claim drafts. The `full` and `edit` paths both compute diagnostics. The timings exclude snapshot creation and editor communication.

Both editor tests run in disposable profiles in Restricted Mode. The first links the built source extension. The second installs only the packaged VSIX. A metadata-only development extension hosts the tests. Each run checks two cold starts, one by filename and one by command. The tests verify that plain text and unrelated files stay inactive. They apply and undo the second Quick Fix on files and unsaved copies, follow the changed links, switch languages, check the child executable and restart it. They also verify that settings and files remain unchanged on disk.

## License

You may use the original code under either the [MIT License](LICENSE-MIT) or the [Apache License, Version 2.0](LICENSE-APACHE), at your option. The SPDX expression is `MIT OR Apache-2.0`. Third-party components retain their own licenses. See [third-party notices](THIRD-PARTY-NOTICES.md).
