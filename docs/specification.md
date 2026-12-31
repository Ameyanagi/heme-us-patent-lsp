# Specification checks

Compare the ranges and alternatives in a description with the values in its embodiments and examples. The server matches wording and does exact arithmetic. It does not interpret test results or decide whether a range is supported, enabled or patentable.

These checks need one of the following headings on its own line, with or without a final colon:

- `Detailed Description`, `Description` or `Specification`
- `Description of the Invention` or `Detailed Description of the Invention`
- `Summary`, `Summary of the Invention` or `Brief Summary of the Invention`
- `Examples`

## Cases

A case heading separates one embodiment or example from the next. It stands alone or ends in a colon.

| Heading | Shown as |
| --- | --- |
| `Embodiment A`, `Alternative Embodiment B` | An embodiment |
| `Example 1`, `Illustrative Example 1`, `Alternative Example 2` | An example |
| `Comparative Example 1` | A comparative example |

The identifier is a number or a single letter. You can leave it out. Mentioning `Example 1` in a sentence does not start a case.

A lead-in labels a single statement in the description or an embodiment. The server recognizes `In one embodiment,`, `In an alternative embodiment,`, `In another embodiment,`, `For example,`, `In one example,`, `In an alternative example,` and `In a comparative example,`.

## Properties

A statement starts with a noun phrase of up to five words. After it comes `is`, `is in the range of`, `may be`, `can be`, `ranges` or a colon. The last word of the phrase selects the kind of unit.

| Last word | Units |
| --- | --- |
| `thickness`, `width`, `length`, `depth`, `height`, `diameter`, `radius`, `pitch`, `spacing`, `distance`, `roughness` | `nm`, `µm` or `um`, `mm` |
| `temperature` | `°C` |
| `content`, `concentration`, `fraction`, `porosity` | `%`, `wt%`, `mol%` |

The whole phrase identifies the property. `coating thickness` and `dry coating thickness` are different properties. An initial article, capitalization and extra spaces do not matter.

Matching uses the property name alone. Check that the conditions in the draft are comparable.

## Ranges

| Form | Endpoints |
| --- | --- |
| `at least 10 µm and less than 30 µm` | Lower included, upper excluded |
| `greater than 10 µm and at most 30 µm` | Lower excluded, upper included |
| `12 to 25 µm inclusive` | Both included |
| `between 10 and 30 µm exclusive` | Both excluded |
| `10–30 µm`, `from 10 to 30 µm`, `between 10 and 30 µm` | Unspecified |

When the text leaves an endpoint unspecified, a value exactly on it is reported as `endpoint inclusion unspecified`. The server does not guess.

If both numbers share a unit, write it once after the second number. Approximate values, tolerances, grouped digits such as `1,200 nm` and unfamiliar units are skipped.

## Nested preferred ranges

`preferably`, `more preferably` and `even more preferably` follow a base range in that order. Each one belongs to the range directly before it.

```uspat
The coating thickness is at least 10 µm and less than 30 µm,
    preferably 12 to 25 µm inclusive,
    more preferably 15 to 22 µm inclusive,
    and even more preferably 17 to 20 µm inclusive.
```

A blank line, new paragraph number, heading, comment, skipped level or unreadable value ends the chain.

A preferred range that extends past the one it narrows gets a `preference-range` warning with a link to that range. Reversed bounds, or bounds that exclude every value, get `empty-measure-range`. There is no Quick Fix for either one, and the editor never proposes a number. Example values never cause warnings, whether or not they fall inside a range.

Hover over any range or value to compare it with the others. **Even more preferably** in the bundled example lists these values:

| Source | Value | Result |
| --- | --- | --- |
| Embodiment A | `20 µm` | inside range |
| Alternative Embodiment B | `0.028 mm` | `28 µm` · above range |
| Example 1 | `12 µm` | below range |
| Alternative Example 2 | `18000 nm` | `18 µm` · inside range |
| Comparative Example 1 | `30 µm` | above range |

The hover shows up to 12 matches. **Find All References** lists them all.

## Unit conversion hints

`nm`, `µm` and `mm` convert exactly. The server moves the decimal point in the digits you typed and never rounds. Numbers can have up to 19 digits. `%`, `wt%`, `mol%` and `°C` only compare with the same unit.

An inline inlay hint appears after a value in an embodiment or example when its length unit differs from the base range that governs it. In the bundled example, `18000 nm` shows `= 18 µm` beside the text. The hint is not part of your draft. Its tooltip quotes the base range, and **Ctrl+Click** goes there.

The hint needs a single, unambiguous base range for the same property. The server looks in this order and stops at the first place that has one or more:

1. The section that contains the value
2. The description
3. The embodiments

If that place has two or more base ranges for the property, no hint appears. A value in either unit of the base range also has no hint, and claim references never have one. The server returns hints only for the part of the draft that the editor asks about, normally the visible lines.

## Listed alternatives

Start a list with `For example,`, a material property and `may be`.

```uspat
[0003] For example, the plate material may be copper, aluminum, stainless steel, brass, or titanium.
```

The property is `material`, `metal`, `resin`, `polymer`, `binder`, `solvent`, `additive`, `substrate` or a phrase ending in `material`. A list has 2 to 16 different names, each up to four words, with `or` or `and` before the last. If one entry cannot be read, the server skips the whole list.

Uses are matched from statements such as `The plate material is copper.` in a labeled case. Hover over the list to see where each alternative appears.

| Alternative | Shown in hover |
| --- | --- |
| copper | Embodiment A, Example 1 |
| aluminum | Alternative Example 2 |
| stainless steel | Alternative Embodiment B |
| brass | Comparative Example 1 · comparative only |
| titanium | listed only |

**F12** on a listed name opens its uses, and **F12** on a use returns to the list. Only explicit matches in the same draft count.

## Claim ranges

A claim line that ends in `wherein the coating thickness is` and a range appears beside the matching values in hover and references.

```uspat
2. The dew collector of claim 1, wherein the coating thickness is at least 10 µm and less than 30 µm.
```

The server shows this range for context. It never compares it with the description or warns about it. Claims with a status label such as `(withdrawn)` are left out.

## Complete the wording

Press **Ctrl+Space** after at least three letters of a supported phrase. `more pre` after a preferred range becomes `more preferably`, and `For ex` or `In one emb` at the start of a sentence becomes the full lead-in. Completion offers only the next preference level and never inserts a value.

## Limits

A draft with a specification heading has that text read again after every edit. Above 1,024 sections, 4,096 measurements or 4,096 alternative mentions, a `specification-limit` message replaces the results. At most 24 measurement warnings appear at once.

See [specification.blood](../src/specification.blood) and [measurements.blood](../src/measurements.blood) for the full grammar.
