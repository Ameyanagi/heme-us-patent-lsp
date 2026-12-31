# Claim references

Number your claims as usual. The server indexes the headings and references in the open draft, warns about broken numbers and suggests earlier claims.

```uspat
What is claimed is:
1. A dew collector comprising a sloped plate.
2. The dew collector of claim 1, wherein the plate carries ribs.
3. The dew collector of any one of claims 1–2, further comprising a tray.
```

It draws on the forms in [USPTO MPEP §608.01(n)](https://www.uspto.gov/web/offices/pac/mpep/s608.html) and makes no judgment about which ones to use in an application.

## Claim sections

A heading such as `Claims`, `What is claimed is:`, `We claim:`, `In the Claims:` or `Listing of Claims:` starts a claim section. The first claim can follow the colon on the same line. Numbered text before the section is ignored.

`Abstract`, `Background`, `Remarks` and the [specification headings](specification.md) end the section. If a draft has no claim heading at all, the server reads numbered claims from the start. This suits a pasted extract.

## Headings

Use `1.`, `Claim 1.` or `Claim 1:` at the start of a line, followed by a space or a line break. The body can continue over several lines. Blank lines, comments and the next heading end a wrapped reference.

A deeper numbered list after a colon or `steps of` is read as method steps. A less indented number or a named heading ends the list. A bare `Claim 2` on its own line counts as an unfinished heading, unless the line before it ends with a connector such as `of` or `according to`.

Numbers have up to six digits, in ASCII or full width. Comments start with `//` or a leading `#`. A `#` directly before a digit, as in `#8 screw`, is ordinary text.

## Lists and ranges

| Text | Claims it refers to |
| --- | --- |
| `claim 1 or 2` | 1 and 2 |
| `claims 1, 2, or 4–6` | 1, 2 and every heading from 4 to 6 |
| `claims 1 through 3`, `claims 1 to 3` | Every heading from 1 to 3 |
| `claims 1; 2; or 9`, `claims 1/9`, `claims 1, 2 & 9` | Each number shown |
| `claim 1 and 4 of the sensors` | 1 only, because 4 counts sensors |
| `claim 1 and 20–30 mm spacing` | 1 only, because the range is a measurement |

A list can wrap on either side of its last conjunction. Punctuation and nearby words separate references from quantities, so unfamiliar wording can still confuse the scanner. Repeat `claim` before a number to make the reference explicit.

Phrases such as “any preceding claim” do not create links.

## Status and listing rows

Labels such as `Claim 3 (original):` and `Claim 4 (withdrawn – currently amended):` stay in the outline. Rows that mark a claim as canceled, deleted, reserved or not entered supply no link target. Examples are `Claims 4, 5 and 7–9 (canceled)`, `4. - 6. (canceled)` and `5. (Reserved)`.

The server uses these labels for navigation and to hold back Quick Fixes. It does not determine the status of any claim. The forms follow [USPTO MPEP §714, subsection II.C](https://www.uspto.gov/web/offices/pac/mpep/s714.html).

## Citations of other patents

A publication number or source name near a reference can keep it out of the local index.

- `U.S. Pat. No. 9,123,456, as recited in claim 9`
- `claims 9–12 of the ’456 patent`
- `the parent application, claim 9`
- `claim 9 of PCT/US2024/012345`

The source can also end on the line just before the reference. Unfamiliar wording, a paragraph in between or another line break can leave the scope unclear, so check these references yourself.

## Completions

Press **Ctrl+Space** after `claim `. The list contains earlier headings whose number is unique, with an excerpt of each. Completion replaces only the number, keeps ASCII or full-width digits as you typed them and adds a space if a word follows directly.

## Warnings

| Code | Meaning |
| --- | --- |
| `missing-claim` | The target has no heading in this draft. A range reports the first absent number. |
| `duplicate-claim` | The number already has a heading. The warning links to the first one. |
| `repeated-reference` | One list prints the same number in separate entries. |
| `self-reference` | A claim refers to its own number, directly or within a range. |
| `reversed-range` | The first number in a range is larger than the last. |
| `preference-range` | A preferred range extends past the range it narrows. |
| `empty-measure-range` | The bounds of a measurement range are reversed or exclude every value. |

The last two come from the [specification checks](specification.md#nested-preferred-ranges). Each citation entry gets at most one warning. Overlapping intervals cause a warning only when a printed endpoint repeats.

Four informational messages explain a limit.

| Code | Limit |
| --- | --- |
| `draft-limit` | 4,096 headings or 16,384 citation entries. No partial index is kept. |
| `specification-limit` | 1,024 sections, 4,096 measurements or 4,096 alternative mentions |
| `warning-limit` | The first 100 warnings |
| `measurement-warning-limit` | 24 measurement warnings |

## Quick Fixes

A `missing-claim` warning can offer up to four earlier claims, in document order. Place the caret on the number or select exactly its digits, then press **Ctrl+.**. Each choice changes that number and nothing else. The [claims example](getting-started.md#try-the-claims-example) walks through one.

No choice is marked as preferred. When more than four claims qualify, the last title shows how many were left out.

The rules are stricter than for navigation. The fix appears only when all of these hold:

- The claim contains a single explicit reference, on one line and with no list or range.
- Every heading number in the draft is unique, and no status label appears.
- The claim does not mention a patent, application or publication before the reference.
- The suggested claim has an excerpt, comes earlier and has a lower number.
- The suggested claim has no references, or leads through a single chain of earlier ones.

Use completion when no fix appears. It works in more drafts.

### Change annotations

In a client that supports change annotations, each fix carries the label **Change claim reference** and a description such as `Change reference to Claim 2 — The dew collector of claim 1, …`. An edit preview can show them. The annotation never asks for confirmation, so choosing a fix applies it at once. Other clients receive the same edit without the note.

Every edit names the document version it was made for. An editor can reject it if the draft has changed since.
