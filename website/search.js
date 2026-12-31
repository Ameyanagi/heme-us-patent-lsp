// Rank page names and section titles above incidental mentions in the text.
export function search(index, query) {
  const phrase = query.toLowerCase().trim()
  const terms = phrase.match(/[\p{L}\p{N}_./-]+(?:\+[\p{L}\p{N}_./-]*)*/gu)
  if (!terms) return index.filter(item => !item.href.includes("#")).slice(1, 7)
  const name = phrase.replace(/[\s_-]+/g, "")
  const matches = []
  for (const entry of index) {
    const title = entry.title.toLowerCase()
    const label = entry.label.toLowerCase()
    // Treat “getting-started” and “Getting started” as the same name.
    const guide = entry.href.split("#")[0].split("/").at(-2).replaceAll("-", "")
    if (!entry.href.includes("#") && (name === guide || name === label.replaceAll(" ", ""))) {
      matches.push({ score: 100, entry })
      continue
    }
    let score = title === phrase || label === phrase ? 24 : 0
    if (title.includes(phrase)) score += 12
    if (label.includes(phrase)) score += 8
    if (!entry.href.includes("#")) score += 4
    for (const term of terms) {
      if (title.includes(term)) score += 6
      else if (label.includes(term)) score += 4
      else if (entry.text.toLowerCase().includes(term)) score += 1
      else { score = 0; break }
    }
    if (score) matches.push({ score, entry })
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, 20).map(m => m.entry)
}
