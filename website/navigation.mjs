// Slugs double as stable page URLs. The build checks this list against docs/.
export const groups = [
  ["Getting started", {
    "": "Overview",
    "getting-started": "Install and first draft",
  }],
  ["Drafting", {
    "specification": "Specification checks",
    "claims": "Claim references",
  }],
  ["In the editor", {
    "features": "Editor features",
  }],
  ["Server", {
    "protocol": "Protocol and verification",
  }],
]

export const pages = groups.flatMap(([group, links]) =>
  Object.entries(links).map(([slug, label]) => ({
    slug, label, group, source: slug && `docs/${slug}.md`,
  })),
)
