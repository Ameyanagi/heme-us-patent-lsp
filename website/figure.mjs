// Draw the collector from examples/collector.uspat as a patent figure. A small
// projection keeps every line sharp and lets the drawing follow the theme.
const { sin, cos, PI, max } = Math
const slope = 0.52
const width = 10
const length = 11
const tab = { left: 3.75, right: 6.25, length: 3.1 }

function project(x, y, z) {
  const turn = 0.62
  const right = x * cos(turn) - y * sin(turn)
  const depth = x * sin(turn) + y * cos(turn)
  return [262 + right * 20, 148 + depth * 10.4 - z * 17.2]
}

// Follow the plate from its upper edge. Negative distances lie on the tab.
const plate = (x, along, height = 0) =>
  project(x, along * cos(slope), (length - along) * sin(slope) + height)

// Five grooves run down the plate. The middle one continues into the tab.
const groove = x => -0.42 * max(0, cos((x / width) * 10 * PI + PI)) ** 0.7

const path = (points, close = "") =>
  "M" + points.map(p => p.map(n => n.toFixed(1)).join(" ")).join("L") + close
const range = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count)

function surface(left, right, top, bottom, rows) {
  const across = range(left, right, Math.round((right - left) * 12))
  let mesh = ""
  for (const along of range(top, bottom, rows)) mesh += path(across.map(x => plate(x, along, groove(x))))
  for (const x of range(left, right, Math.round((right - left) * 4))) {
    mesh += path([plate(x, top, groove(x)), plate(x, bottom, groove(x))])
  }
  const edge = [...across.map(x => plate(x, bottom, groove(x))), plate(right, bottom, -0.75), plate(left, bottom, -0.75)]
  const outline = [plate(left, top), plate(right, top), plate(right, bottom), plate(right, bottom, -0.75),
    plate(left, bottom, -0.75), plate(left, bottom)]
  return { mesh, edge: path(edge, "Z"), outline: path(outline, "Z") }
}

function tray() {
  const near = length * cos(slope) + 2.3
  const far = near - 3.6
  const box = (z, inset = 0) => [[-0.4 + inset, far + inset], [width + 0.4 - inset, far + inset],
    [width + 0.4 - inset, near - inset], [-0.4 + inset, near - inset]].map(([x, y]) => project(x, y, z))
  const [rim, inner, water, base] = [box(-1), box(-1, 0.25), box(-1.9, 0.25), box(-2.7)]
  const walls = [[rim[1], rim[2], base[2], base[1]], [rim[2], rim[3], base[3], base[2]], [rim[3], rim[0], base[0], base[3]]]
  return `<path class="face" d="${walls.map(wall => path(wall, "Z")).join("")}"/>
    <path class="face" d="${path(rim, "Z")}"/><path d="${path(inner, "Z")}${path([inner[1], water[1]])}"/>
    <path class="fine" d="${path(water, "Z")}"/>`
}

// Reference numerals in the order a reader meets the parts from the top.
function numeral(text, [x, y], [across, down], bend) {
  const [a, b] = [Math.round(x + across), Math.round(y + down)]
  const side = a > x ? 6 : -6
  return `<path class="lead" d="M${x.toFixed(1)} ${y.toFixed(1)}Q${((x + a) / 2).toFixed(1)} ${((y + b) / 2 + bend).toFixed(1)} ${a} ${b}"/>
    <text x="${a + side}" y="${b + 5}" text-anchor="${a > x ? "start" : "end"}">${text}</text>`
}

export function figure() {
  const sheet = surface(0, width, 0, length, 26)
  const flap = surface(tab.left, tab.right, -tab.length, 0, 8)
  const score = path([plate(tab.left, 0, 0.05), plate(tab.right, 0, 0.05)])
  return `<svg class="figure" viewBox="0 0 510 400" role="img"
    aria-label="Line drawing of the fictional collector. A grooved, sloped plate has a narrow tab at its upper edge and a tray below.">
    ${tray()}
    <path class="face" d="${flap.outline}"/><path class="mesh" d="${flap.mesh}"/><path class="rim" d="${flap.outline}"/>
    <path class="face" d="${sheet.outline}"/><path class="mesh" d="${sheet.mesh}"/><path class="face" d="${sheet.edge}"/>
    <path class="rim" d="${sheet.outline}"/>
    <path class="score" d="${score}"/>
    <g class="numerals" aria-hidden="true">
      ${numeral("14", plate(tab.right, -2.2), [58, -6], -10)}
      ${numeral("16", plate(tab.right, 0), [92, -8], -10)}
      ${numeral("10", plate(width, 4), [52, 10], 8)}
      ${numeral("12", plate(1, 3.4), [-78, -22], -10)}
      ${numeral("18", project(10.4, 9.6, -1.9), [54, 12], 10)}
    </g>
  </svg>`
}
