# Editor features

Move between claims, ranges and examples without leaving the draft. Every feature here reads only the document you are in, even if another open draft uses the same claim numbers.

| Action | VS Code shortcut on Linux |
| --- | --- |
| Go to Definition | **F12** |
| Find All References | **Shift+F12** |
| Peek Call Hierarchy | **Shift+Alt+H** |
| Quick Fix | **Ctrl+.** |
| Trigger Suggest | **Ctrl+Space** |
| Expand or shrink the selection | **Shift+Alt+Right**, **Shift+Alt+Left** |

Place the caret on a number or just after its last digit.

## Claim dependency call hierarchy

Press **Shift+Alt+H** on a claim number. Incoming calls are the claims that refer to it. Outgoing calls are the claims it refers to. In the [dew example](../examples/dew.uspat), Claim 2 has one incoming call from Claim 4, because `claims 1–3` includes 2, and one outgoing call to Claim 1.

Select a claim in the hierarchy to see each citation behind the relationship. Only claims with a heading in the same draft appear. Missing numbers, canceled rows and citations of other patents do not.

The hierarchy follows the references as printed. It does not decide whether a dependency is proper. If an edit moves or renumbers a claim while the view is open, its old entry returns nothing. Open the hierarchy again from the claim. A claim with more than 16,384 combined citations reports an error and no partial list.

## Go to Definition

The target depends on what is under the caret.

| Caret on | Goes to |
| --- | --- |
| A claim reference | The claim heading, or every heading with that number |
| A preferred range | The range it narrows |
| A base range | The embodiment and example values for the same property |
| A value or a claim range | The base ranges for the same property |
| A listed alternative | Its uses in embodiments and examples |
| A use of an alternative | The list that names it |

Results are `LocationLink` values. The editor underlines the exact number or range you came from, selects the matching heading or value, and can preview the whole claim or statement around it. A client without link support receives ordinary locations.

**Find All References** works from the same places. For a number implied by a range, the result marks the whole range, such as `1–3`.

## Document highlights

Rest the caret on a number, range or material to mark its related places. The editor receives two kinds of highlight, so a theme can color them differently.

| Highlight | Places |
| --- | --- |
| Write | Claim headings, base ranges and names in a `For example` list |
| Read | Claim references, preferred ranges, example values, claim ranges and uses of a material |

A duplicate claim number marks every heading that uses it.

## Unit hints

An inlay hint shows the exact conversion of a length in an embodiment or example when the governing base range uses another unit. See [unit conversion hints](specification.md#unit-conversion-hints) for the rules.

## Folding

Specification and claim sections, embodiments, examples and claims fold when they span more than one line. A block of two or more comment lines also folds.

## Selection steps

**Shift+Alt+Right** grows the selection one step at a time. Starting on the `1` in Claim 4 of the dew example, the first steps are `1`, `1–3`, `claims 1–3`, the line and the claim. After that come the claim section and the whole draft.

In a specification, `0.028` grows to `0.028 mm`, the full statement, the line, the embodiment, the section and the draft.

## Hover

Hover over a claim number to see the line of its heading, its reference count and the first line of the claim. Hover over a range, value or list of alternatives to [compare it with the examples](specification.md#nested-preferred-ranges).

Hovers use Markdown for emphasis and lists. Text from your draft is escaped first, so asterisks, brackets, HTML tags, web addresses and `@` signs appear as you typed them and never become formatting or links. A client without Markdown support receives plain text.

A missing claim shows its message once. When a warning already covers the number, the hover stays empty.

## Outline

**Outline** lists specification sections, embodiments, examples and claims in document order. Each claim shows the start of its text. Duplicate numbers appear as separate entries.
