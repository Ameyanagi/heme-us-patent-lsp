# Install and first draft

Build the VS Code extension, then work through two bundled examples. The first compares measurements in a specification. The second repairs a broken claim reference.

Heme US Patent is an experimental editing aid. It does not give legal advice, assess patent validity or check filing requirements. A quiet editor only means that the supported checks found no issue.

## Install in VS Code

If you used the combined **Heme Patent Claims** extension, uninstall or disable `heme-local.heme-patent` first. Both extensions register the same US language ID, so running both can duplicate results.

You need Linux x64, Blood 0.0.30, Clang 16 or later, Git, Node.js 22 or later with npm, Bash, unzip and desktop VS Code. Clone the [repository](https://github.com/Ameyanagi/heme-us-patent-lsp) and run these commands from its root. The first build fetches the locked dependencies.

```sh
scripts/package.sh
code --install-extension "$PWD/dist/heme-us-patent-linux-x64.vsix"
```

The first command builds the native server and packages a local, unsigned Linux x64 VSIX. The second installs it in the selected VS Code profile. The extension is not on the Marketplace.

To try the extension without installing it, start a development window instead.

```sh
scripts/build.sh
code --extensionDevelopmentPath="$PWD/editors/vscode" examples/dew.uspat
```

### Use a build from CI

Each push to `main` runs the full test suite and then uploads the VSIX it tested. Open the latest successful run of the [US patent claim drafts workflow](https://github.com/Ameyanagi/heme-us-patent-lsp/actions/workflows/ci.yml?query=branch%3Amain+is%3Asuccess) and download `heme-us-patent-linux-x64`. GitHub asks you to sign in and keeps the artifact for 14 days. Extract the download and install the VSIX inside it.

## Try the specification example

Press **Ctrl+Shift+P** and choose **Heme US Patent: Open Specification Example**. An unsaved copy of the fictional collector draft ([collector.uspat](../examples/collector.uspat)) opens with the caret on `even more preferably`. Its dimensions are hypothetical. No device was built or tested.

```uspat
[0004] The coating thickness is at least 10 µm and less than 30 µm,
    preferably 12 to 25 µm inclusive,
    more preferably 15 to 22 µm inclusive,
    and even more preferably 17 to 20 µm inclusive.

Alternative Example 2
[0008] Two slots define a central bridge. The plate material is aluminum. The coating thickness is 18000 nm.
```

1. Hover over `even more preferably`. The list shows the enclosing ranges, the value in each embodiment and example, and the range in Claim 2. The row for Alternative Example 2 reads `18000 nm · 18 µm · inside range`.
2. Look for the inline hints. `0.028 mm` shows `= 28 µm` and `18000 nm` shows `= 18 µm`, because the base range is written in µm. Values already in µm have no hint. **Ctrl+Click** a hint to jump to the base range.
3. Press **F12** on `even more preferably` to go to the `more preferably` range that encloses it. On an example value, **F12** goes to the base range. **Shift+F12** lists every statement of the same property.
4. Change `22` to `19` in the `more preferably` range. The `17 to 20 µm` range now extends past it and gets a warning that links to the range it exceeds. Press **Ctrl+Z** to clear the warning.
5. Hover over `For example` in paragraph 0003. Each material shows where it is used. `brass` is marked `comparative only` and `titanium` is `listed only`.
6. Replace `even more preferably` with `even more pre` and press **Ctrl+Space**. Completion finishes the phrase and leaves the number after it unchanged.

The [specification guide](specification.md) lists the headings, properties and range forms the server reads.

## Try the claims example

Press **Ctrl+Shift+P** and choose **Heme US Patent: Open Example**. An unsaved copy of the synthetic dew draft ([dew.uspat](../examples/dew.uspat)) opens. Claim 5 refers to claim 9, which does not exist.

![VS Code shows three Quick Fix choices under the missing claim 9 in Claim 5. Change reference to Claim 2 is highlighted.](screenshots/us-patent.png)

1. Open **Outline** and select Claim 2. Press **Shift+F12** to find its references. The results include Claim 4, where `1–3` implies 2.
2. Place the caret on the underlined `9` in Claim 5 and press **Ctrl+.** for **Quick Fix**. Read the excerpts.
3. For this exercise, choose **Change reference to Claim 2**. Only the number changes. The warning clears, and **F12** leads to the second heading.
4. Press **Ctrl+Z** once to restore the original number and its warning.
5. To try completion, delete the number, press **Ctrl+Space** after `claim ` and choose Claim 2.

The server cannot tell which claim you meant. It offers earlier headings in document order and marks none as preferred. The [claims guide](claims.md) covers the forms it recognizes.

## Open your own draft

Open a local `.uspat` file and the extension starts. For an unsaved draft, press **Ctrl+N**, then **Ctrl+K**, **M** and select **US Patent Claims**. The same language picker works on a local `.txt` file or a file without an extension. Plain text stays inactive by default, and switching back to **Plain Text** clears the warnings.

Each draft has its own index. Use one claim set per document. There is no PDF, DOCX or XML importer.

- **Status.** Hover over **Language Status** near the language name to see whether the service is starting, active or stopped.
- **Restricted Mode.** The extension works in untrusted workspaces. Workspace settings cannot supply a command or a download URL.
- **Japanese drafts.** A `.jppat` file stays excluded even if you select US mode. The status explains why. Use [Heme JP Patent](https://ameyanagi.github.io/heme-jp-patent-lsp/) for those drafts.
- **Editor defaults.** US mode wraps prose and allows `µ`, en and em dashes and curly quotation marks in Unicode highlighting. Other Unicode warnings stay on. The extension does not write settings files.

The extension description, commands and status messages are available in English and Japanese.
