# Heme US Patent

Navigate numbered references in local US patent claim drafts, inspect missing or duplicate numbers and choose a replacement for a single missing number.

```text
1. A collector with a removable tray.
2. The collector of claim 1, wherein the tray has two guides.
```

**Migrating from Heme Patent Claims?** Disable or uninstall `heme-local.heme-patent` first to avoid duplicate results.

## Try the example

Press **Ctrl+Shift+P** and choose **Heme US Patent: Open Example**. The command opens a fresh, unsaved copy of a synthetic draft in **US Patent Claims** mode. Its last claim has a deliberate broken reference.

1. Place the caret on the underlined `9` in Claim 5 and press **Ctrl+.** for **Quick Fix**.
2. Review the excerpts. For this exercise, choose **Change reference to Claim 2**. Only the reference number changes.
3. Press **F12** to follow the corrected reference. Use **Shift+F12** on Claim 2 to see its references, including the interval in Claim 4.
4. Press **Ctrl+Z** once to restore the original text and warning.

日本語版の VS Code では、コマンドパレットで **Heme US Patent: 米国の請求項のサンプルを開く** を選択します。米国形式の英語の草稿が未保存のコピーとして開きます。最後の `claim 9` の `9` にカーソルを置き、**Ctrl+.** を押して抜粋を確認します。練習として **Change reference to Claim 2** を選ぶと番号だけが変わります。**Ctrl+Z** を１回押すと、元の文章と警告が戻ります。

## Use your own draft

Open a local `.uspat` file. In an unsaved editor, a local `.txt` file or a file without an extension, press **Ctrl+K**, **M** and choose **US Patent Claims**. Plain text stays inactive by default. A conflicting `.jppat` suffix excludes a document even when US mode is selected.

Each draft has a separate index. Choose a claim in **Outline** to jump to its heading. Hover over a number for a preview. Press **Ctrl+Space** after `claim ` for earlier numbers. Prose wraps by default. Hover over **Language Status** near the language name to see whether local checks are starting, active or stopped.

The status explains when a `.jppat` filename excludes a draft. Status messages and the example command are available in English and Japanese. US mode allows en and em dashes and curly quotation marks in Unicode highlighting, while keeping other Unicode settings in effect.

With the caret on a claim number, press **Shift+Alt+H** to see which claims refer to it and which claims it refers to in the same draft. Highlights distinguish defining headings, base ranges and `For example` listings from their uses. Sections, embodiments, examples, longer claims and comment blocks fold. **Shift+Alt+Right** grows a selection from a number to its citation, line, claim and section. Inline unit-conversion hints appear beside example values whose length unit differs from their governing base range and link back to it.

Quick Fixes preserve digit width and show up to four earlier headings in document order. You decide which reference is appropriate. Ranges, groups, status labels and ambiguous references can suppress these choices.

This extension runs in Restricted Mode. It starts the bundled Linux x64 server over standard I/O, with no workspace command. The server works offline on the text supplied by the editor.

This is an experimental structural editing aid. It gives no legal advice or assessment of patent validity or filing requirements. See the [project guide](https://github.com/Ameyanagi/heme-us-patent-lsp) for supported forms and limits.
