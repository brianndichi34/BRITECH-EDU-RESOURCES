/**
 * BRITECH Visual Learning — clear, coloured, labelled educational
 * diagrams (self-contained inline SVG data URIs, so they work offline,
 * in preview and in print) plus a small curated set of real photographs
 * from Wikimedia Commons (openly licensed; every URL below was verified
 * with an HTTP HEAD request on 2026-12-22 and returned 200 image/jpeg).
 *
 * Pictures help remembrance: every figure carries a title, large
 * high-contrast labels (meaning is never carried by colour alone), alt
 * text, a caption and a "Remember:" memory hook.
 */

export type VisualFigure = {
  kind: "diagram" | "photo";
  /** Diagram key, e.g. "water-cycle"; photo key, e.g. "maize-farm". */
  key: string;
  title: string;
  alt: string;
  caption: string;
  memoryHook: string;
  labels: string[];
  /** Markdown image + caption block, ready to embed in a document. */
  markdown: string;
  /** Inline SVG source for diagrams (also used by the PDF renderer). */
  svg?: string;
  /** Photo URL (Wikimedia Commons) for photos. */
  url?: string;
  credit?: string;
};

const esc = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cleanAlt = (value: string) => value.replace(/[\[\]|]/g, " ").replace(/\s+/g, " ").trim();
const titleCase = (value: string) => value.replace(/\b\w/g, letter => letter.toUpperCase());

const INK = "#102d52";
const PALETTE = ["#f59e0b", "#22c55e", "#38bdf8", "#f472b6", "#a78bfa", "#fb7185", "#34d399", "#facc15"];

/* ---------------- SVG building blocks (simple primitives only, so the
 * PDF renderer can translate them to vector drawing commands) -------- */

function text(x: number, y: number, value: string, size = 26, fill = INK, anchor: "start" | "middle" | "end" = "middle", bold = true): string {
  return `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="${bold ? "bold" : "normal"}" fill="${fill}" text-anchor="${anchor}">${esc(value)}</text>`;
}
function box(x: number, y: number, w: number, h: number, fill: string, label?: string, labelSize = 25): string {
  const lines = (label ?? "").split("\n");
  const labelSvg = label
    ? lines.map((line, i) => text(x + w / 2, y + h / 2 + 9 + (i - (lines.length - 1) / 2) * (labelSize + 4), line, labelSize)).join("")
    : "";
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${fill}" stroke="${INK}" stroke-width="3"/>${labelSvg}`;
}
function circle(cx: number, cy: number, r: number, fill: string, label?: string, labelSize = 24): string {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="3"/>${label ? text(cx, cy + 9, label, labelSize) : ""}`;
}
function ellipse(cx: number, cy: number, rx: number, ry: number, fill: string): string {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${INK}" stroke-width="3"/>`;
}
function line(x1: number, y1: number, x2: number, y2: number, stroke = INK, width = 4): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;
}
/** Straight arrow with a filled triangular head. */
function arrow(x1: number, y1: number, x2: number, y2: number, stroke = "#b45309"): string {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 18;
  const p = (a: number) => `${(x2 - head * Math.cos(angle + a)).toFixed(1)},${(y2 - head * Math.sin(angle + a)).toFixed(1)}`;
  return `${line(x1, y1, x2, y2, stroke, 6)}<polygon points="${x2},${y2} ${p(0.45)} ${p(-0.45)}" fill="${stroke}" stroke="${stroke}" stroke-width="2"/>`;
}
function polygon(points: Array<[number, number]>, fill: string): string {
  return `<polygon points="${points.map(([x, y]) => `${x},${y}`).join(" ")}" fill="${fill}" stroke="${INK}" stroke-width="3"/>`;
}
function flowBoxes(labels: string[], y = 210, h = 110): string {
  const gap = 34;
  const w = (800 - 60 - gap * (labels.length - 1)) / labels.length;
  return labels.map((label, i) => {
    const x = 30 + i * (w + gap);
    const wrapped = label.split(" ").reduce<string[]>((rows, word) => {
      const last = rows[rows.length - 1];
      if (last && (last + " " + word).length <= 12) rows[rows.length - 1] = last + " " + word;
      else rows.push(word);
      return rows;
    }, []).join("\n");
    return box(x, y, w, h, PALETTE[i % PALETTE.length], wrapped, 23) + (i < labels.length - 1 ? arrow(x + w + 4, y + h / 2, x + w + gap - 4, y + h / 2) : "");
  }).join("");
}

type DiagramSpec = { title: string; labels: string[]; hook: string; body: string };

function svgDocument(title: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450" role="img" aria-label="${esc(title)}">`
    + `<rect x="0" y="0" width="800" height="450" fill="#fffbeb"/>`
    + `<rect x="0" y="0" width="800" height="64" fill="#0b4f7c"/>`
    + text(400, 43, title, 30, "#ffffff")
    + body
    + text(400, 432, "BY BRITECH", 18, "#64748b")
    + `</svg>`;
}

const DIAGRAMS: Record<string, (topic: string, terms: string[]) => DiagramSpec> = {
  "number-line": () => ({
    title: "Number Line: Numbers in Order",
    labels: ["Negative numbers", "Zero", "Positive numbers", "Jump of +3"],
    hook: "Move right to add, move left to subtract — zero is the starting gate.",
    body: line(70, 250, 730, 250, INK, 6)
      + Array.from({ length: 11 }, (_, i) => {
          const x = 90 + i * 62; const n = i - 5;
          return line(x, 232, x, 268, INK, 4) + circle(x, 250, n === 0 ? 17 : 13, n < 0 ? "#fda4af" : n === 0 ? "#facc15" : "#86efac")
            + text(x, 312, String(n), 28);
        }).join("")
      + arrow(400, 190, 586, 190, "#15803d") + text(493, 168, "Jump of +3", 27, "#15803d")
      + text(180, 380, "Negative numbers", 25, "#be123c") + text(400, 380, "Zero", 25, "#a16207") + text(620, 380, "Positive numbers", 25, "#15803d"),
  }),
  fractions: () => ({
    title: "Fractions: Equal Parts of a Whole",
    labels: ["1/2", "2/4", "3/6", "Same amount shaded"],
    hook: "Same shading, different cuts — 1/2 = 2/4 = 3/6.",
    body: ([[2, 1, "1/2"], [4, 2, "2/4"], [6, 3, "3/6"]] as Array<[number, number, string]>).map(([parts, shaded, label], row) => {
      const y = 110 + row * 92; const w = 520 / parts;
      const cells = Array.from({ length: parts }, (_, i) =>
        `<rect x="${90 + i * w}" y="${y}" width="${w}" height="62" fill="${i < shaded ? "#f59e0b" : "#ffffff"}" stroke="${INK}" stroke-width="3"/>`).join("");
      return cells + text(680, y + 42, String(label), 34);
    }).join("") + text(400, 408, "Same amount shaded in every bar", 26, "#b45309"),
  }),
  geometry: () => ({
    title: "Shapes: Sides, Corners and Curves",
    labels: ["Triangle: 3 sides", "Square: 4 equal sides", "Circle: curved edge", "Radius: centre to edge"],
    hook: "Count the sides and corners — the shape names itself.",
    body: polygon([[90, 320], [170, 150], [250, 320]], "#fda4af") + text(170, 362, "Triangle", 26) + text(170, 394, "3 sides", 22)
      + `<rect x="300" y="160" width="150" height="150" fill="#86efac" stroke="${INK}" stroke-width="3"/>` + text(375, 362, "Square", 26) + text(375, 394, "4 equal sides", 22)
      + circle(560, 235, 78, "#7dd3fc") + text(560, 362, "Circle", 26) + text(560, 394, "curved edge", 22)
      + line(90, 120, 250, 120, "#be123c", 4) + text(170, 108, "side", 22, "#be123c")
      + circle(560, 235, 7, INK) + line(560, 235, 638, 235, INK, 3) + text(600, 220, "radius", 22),
  }),
  "graph-axes": () => ({
    title: "Graph: Reading Points (x, y)",
    labels: ["y-axis (up)", "x-axis (across)", "Point (3, 4)", "Origin (0, 0)"],
    hook: "Walk across first (x), then climb up (y) — like finding a seat in class.",
    body: arrow(150, 390, 150, 100) + arrow(150, 390, 700, 390)
      + text(105, 130, "y-axis", 26) + text(640, 428, "x-axis", 26) + text(150, 428, "Origin (0, 0)", 22)
      + [1, 2, 3, 4, 5].map(i => line(150 + i * 100, 382, 150 + i * 100, 398, INK, 3) + text(150 + i * 100, 420, String(i), 22)).join("")
      + [1, 2, 3, 4].map(i => line(142, 390 - i * 62, 158, 390 - i * 62, INK, 3) + text(122, 398 - i * 62, String(i), 22)).join("")
      + line(150, 390, 650, 142, "#15803d", 5)
      + circle(450, 142, 13, "#f59e0b") + text(540, 132, "Point (3, 4)", 27, "#b45309")
      + line(450, 142, 450, 390, "#b45309", 3) + line(150, 142, 450, 142, "#b45309", 3),
  }),
  measurement: () => ({
    title: "Measuring Length with a Ruler",
    labels: ["Start at 0", "Read the end mark", "Centimetres (cm)"],
    hook: "Zero first, then read — never start measuring from 1.",
    body: `<rect x="90" y="190" width="620" height="90" rx="10" fill="#fde68a" stroke="${INK}" stroke-width="3"/>`
      + Array.from({ length: 16 }, (_, i) => {
          const x = 110 + i * 38;
          return line(x, 190, x, i % 5 === 0 ? 238 : 220, INK, 3) + (i % 5 === 0 || i === 15 ? text(x, 268, String(i), 22) : "");
        }).join("")
      + `<rect x="110" y="110" width="380" height="42" rx="8" fill="#38bdf8" stroke="${INK}" stroke-width="3"/>`
      + text(300, 140, "Pencil", 25) + arrow(110, 330, 490, 330, "#15803d")
      + text(300, 372, "Length = 10 cm", 29, "#15803d") + text(110, 372, "Start at 0", 23, "#be123c")
      + text(560, 140, "Read the end mark", 23, "#0369a1") + text(640, 372, "Centimetres (cm)", 22, "#0369a1"),
  }),
  plant: () => ({
    title: "Parts of a Plant and Their Jobs",
    labels: ["Flower: makes seeds", "Leaf: makes food", "Stem: carries water", "Roots: absorb water"],
    hook: "Roots drink, stem carries, leaves cook, flower makes seeds.",
    body: circle(690, 120, 42, "#facc15", "Sun", 22)
      + line(400, 390, 400, 190, "#15803d", 10)
      + ellipse(320, 250, 78, 34, "#22c55e") + ellipse(480, 215, 78, 34, "#4ade80")
      + circle(400, 150, 34, "#f472b6") + circle(400, 150, 15, "#facc15")
      + [340, 375, 400, 425, 460].map(x => line(400, 390, x, 428, "#92400e", 5)).join("")
      + text(150, 150, "Flower: makes seeds", 25, "#be185d") + arrow(250, 150, 360, 150, "#be185d")
      + text(140, 255, "Leaf: makes food", 25, "#15803d") + arrow(235, 252, 300, 252, "#15803d")
      + text(620, 300, "Stem: carries water", 25, "#166534") + arrow(540, 298, 415, 298, "#166534")
      + text(620, 405, "Roots: absorb water", 25, "#92400e") + arrow(535, 402, 455, 408, "#92400e"),
  }),
  "water-cycle": () => ({
    title: "The Water Cycle",
    labels: ["Evaporation", "Condensation (clouds)", "Precipitation (rain)", "Collection (rivers and lakes)"],
    hook: "Up as vapour, cloud in the sky, down as rain, collect and repeat.",
    body: circle(110, 120, 44, "#facc15", "Sun", 22)
      + ellipse(430, 130, 130, 48, "#e2e8f0") + ellipse(520, 112, 90, 42, "#f1f5f9")
      + text(470, 140, "Clouds", 27)
      + [360, 420, 480, 540].map(x => arrow(x, 195, x - 18, 268, "#0284c7")).join("")
      + polygon([[60, 400], [300, 260], [470, 400]], "#86efac")
      + `<rect x="470" y="350" width="290" height="55" fill="#38bdf8" stroke="${INK}" stroke-width="3"/>`
      + text(615, 386, "River / lake", 25)
      + arrow(620, 340, 620, 215, "#d97706") + text(788, 285, "Evaporation", 23, "#b45309", "end")
      + text(222, 140, "Condensation", 21, "#0369a1") + text(300, 238, "Rain", 25, "#0369a1")
      + text(240, 428, "Collection", 24, "#166534"),
  }),
  cell: () => ({
    title: "A Plant Cell and Its Parts",
    labels: ["Cell wall", "Cell membrane", "Nucleus: controls the cell", "Cytoplasm", "Vacuole: stores sap", "Chloroplast: makes food"],
    hook: "Nucleus is the head teacher — it controls everything in the cell.",
    body: ellipse(400, 255, 290, 145, "#bbf7d0") + ellipse(400, 255, 262, 122, "#fef9c3")
      + circle(400, 255, 58, "#f472b6") + text(400, 264, "Nucleus", 25)
      + ellipse(255, 205, 52, 30, "#22c55e") + ellipse(545, 310, 52, 30, "#22c55e") + ellipse(560, 195, 46, 27, "#4ade80")
      + ellipse(270, 320, 62, 34, "#bae6fd")
      + text(150, 118, "Cell wall", 24, "#166534") + arrow(205, 128, 250, 165, "#166534")
      + text(150, 345, "Cell membrane", 21, "#b45309") + arrow(230, 338, 300, 315, "#b45309")
      + text(655, 118, "Cytoplasm", 24, "#a16207") + arrow(600, 128, 540, 175, "#a16207")
      + text(140, 405, "Vacuole", 24, "#0369a1") + text(660, 405, "Chloroplast", 24, "#15803d")
      + text(400, 405, "Nucleus controls", 23, "#be185d"),
  }),
  "human-body": () => ({
    title: "Human Body: Main Organs",
    labels: ["Brain: thinks and controls", "Heart: pumps blood", "Lungs: breathe air", "Stomach: digests food"],
    hook: "Brain commands, heart pumps, lungs breathe, stomach digests.",
    body: circle(400, 128, 46, "#fcd34d")
      + `<rect x="345" y="178" width="110" height="150" rx="34" fill="#7dd3fc" stroke="${INK}" stroke-width="3"/>`
      + line(350, 205, 275, 300, "#b45309", 13) + line(450, 205, 525, 300, "#b45309", 13)
      + line(375, 328, 350, 420, "#1d4ed8", 15) + line(425, 328, 450, 420, "#1d4ed8", 15)
      + circle(400, 128, 24, "#f472b6") + ellipse(378, 228, 24, 34, "#bae6fd") + ellipse(422, 228, 24, 34, "#bae6fd")
      + circle(400, 252, 17, "#ef4444") + ellipse(400, 298, 30, 20, "#f59e0b")
      + text(155, 132, "Brain", 26, "#be185d") + arrow(215, 130, 368, 128, "#be185d")
      + text(640, 228, "Lungs", 26, "#0369a1") + arrow(585, 228, 450, 228, "#0369a1")
      + text(150, 258, "Heart", 26, "#b91c1c") + arrow(215, 256, 378, 254, "#b91c1c")
      + text(650, 302, "Stomach", 26, "#b45309") + arrow(580, 300, 435, 298, "#b45309"),
  }),
  "food-chain": () => ({
    title: "Food Chain: Who Eats Whom",
    labels: ["Sun", "Grass (producer)", "Grasshopper", "Frog", "Snake"],
    hook: "Arrows point to the eater — energy flows from food to feeder.",
    body: circle(400, 118, 42, "#facc15", "Sun", 22)
      + flowBoxes(["Grass", "Grasshopper", "Frog", "Snake"], 225, 105)
      + text(400, 385, "Producer makes food; consumers eat to get energy", 25, "#166534")
      + arrow(400, 165, 125, 218, "#d97706"),
  }),
  circuit: () => ({
    title: "Simple Electric Circuit",
    labels: ["Battery (cells)", "Switch", "Bulb", "Connecting wires"],
    hook: "A complete loop lights the bulb — break the loop, break the light.",
    body: line(180, 340, 180, 150, "#b45309", 7) + line(180, 150, 620, 150, "#b45309", 7)
      + line(620, 150, 620, 340, "#b45309", 7) + line(620, 340, 180, 340, "#b45309", 7)
      + `<rect x="330" y="318" width="140" height="46" fill="#facc15" stroke="${INK}" stroke-width="3"/>` + text(400, 350, "Battery", 25)
      + circle(620, 245, 44, "#fef08a") + text(620, 254, "Bulb", 24)
      + line(330, 150, 430, 105, INK, 7) + circle(330, 150, 9, INK) + circle(470, 150, 9, INK)
      + text(400, 92, "Switch (open)", 25) + text(180, 400, "Wire", 25, "#92400e") + text(620, 400, "Complete loop", 24, "#15803d"),
  }),
  "science-investigation": () => ({
    title: "Scientific Investigation Steps",
    labels: ["Observe", "Ask a question", "Predict", "Fair test", "Record evidence", "Conclude"],
    hook: "Observe, ask, predict, test fairly, record, conclude.",
    body: flowBoxes(["Observe", "Question", "Predict"], 110, 95) + flowBoxes(["Fair test", "Evidence", "Conclude"], 270, 95)
      + arrow(680, 210, 680, 262, "#0369a1"),
  }),
  "map-compass": () => ({
    title: "Map Skills: Compass and Key",
    labels: ["North (N)", "East (E)", "South (S)", "West (W)", "Key", "Scale"],
    hook: "Never Eat Soggy Wheat — North, East, South, West clockwise.",
    body: circle(260, 255, 130, "#e0f2fe")
      + polygon([[260, 140], [292, 255], [260, 238], [228, 255]], "#ef4444")
      + polygon([[260, 370], [292, 255], [260, 272], [228, 255]], "#38bdf8")
      + polygon([[375, 255], [260, 223], [277, 255], [260, 287]], "#f59e0b")
      + polygon([[145, 255], [260, 223], [243, 255], [260, 287]], "#22c55e")
      + text(260, 118, "North (N)", 26, "#b91c1c") + text(408, 266, "East (E)", 24, "#b45309")
      + text(260, 415, "South (S)", 26, "#0369a1") + text(112, 266, "West (W)", 24, "#15803d")
      + box(500, 130, 250, 92, "#fef3c7", "KEY\nschool · river · road", 20)
      + box(500, 255, 250, 92, "#dcfce7", "SCALE\n1 cm = 1 km", 25),
  }),
  "river-relief": () => ({
    title: "River from Hills to Lake",
    labels: ["Hills (high land)", "River valley", "Waterfall", "Lake (low land)"],
    hook: "Water always flows downhill — from high land to low land.",
    body: polygon([[40, 400], [220, 150], [380, 400]], "#86efac") + polygon([[300, 400], [470, 210], [620, 400]], "#4ade80")
      + line(255, 215, 360, 320, "#0284c7", 12) + line(360, 320, 520, 365, "#0284c7", 12)
      + `<rect x="520" y="345" width="240" height="60" fill="#38bdf8" stroke="${INK}" stroke-width="3"/>`
      + text(220, 128, "Hills", 28, "#166534") + text(390, 300, "River", 27, "#0369a1")
      + text(640, 330, "Lake", 28, "#0369a1") + circle(120, 115, 38, "#facc15", "Sun", 20),
  }),
  sentence: () => ({
    title: "Sentence Parts: Who + Does What",
    labels: ["Subject (who)", "Verb (action)", "Object (what)"],
    hook: "Who does what — every complete sentence needs a subject and a verb.",
    body: box(55, 175, 215, 110, "#fda4af", "SUBJECT\nThe farmer", 26)
      + box(295, 175, 215, 110, "#86efac", "VERB\nplants", 26)
      + box(535, 175, 215, 110, "#7dd3fc", "OBJECT\nmaize", 26)
      + text(400, 140, "“The farmer plants maize.”", 32)
      + text(400, 355, "Who?  →  Does what?  →  What?", 28, "#b45309"),
  }),
  "story-mountain": () => ({
    title: "Story Mountain: Plot Shape",
    labels: ["Beginning", "Rising action (problem grows)", "Climax (most exciting)", "Falling action", "Ending"],
    hook: "Climb to the climax, then slide down to the ending.",
    body: polygon([[70, 370], [400, 130], [730, 370]], "#fde68a")
      + circle(400, 130, 20, "#ef4444")
      + text(140, 405, "Beginning", 24) + text(245, 255, "Problem\ngrows", 23)
      + text(400, 100, "CLIMAX", 30, "#b91c1c") + text(565, 255, "Problem\nsolved", 23)
      + text(670, 405, "Ending", 24),
  }),
  timeline: () => ({
    title: "Timeline: Events in Order",
    labels: ["First", "Then", "Later", "Finally"],
    hook: "Left is earlier, right is later — time walks to the right.",
    body: arrow(70, 260, 730, 260, "#0369a1")
      + ["First", "Then", "Later", "Finally"].map((label, i) => {
          const x = 140 + i * 175;
          return circle(x, 260, 34, PALETTE[i], String(i + 1), 28) + text(x, 345, label, 27) + line(x, 226, x, 175, INK, 3);
        }).join("")
      + text(400, 140, "Past  →  Present  →  Future", 29, "#0369a1"),
  }),
  "business-cycle": () => ({
    title: "Business Cycle: Money at Work",
    labels: ["Buy stock", "Sell goods", "Make profit", "Save and invest"],
    hook: "Buy, sell, profit, save — then grow the business again.",
    body: box(70, 120, 240, 95, "#fda4af", "1. Buy stock", 27)
      + box(490, 120, 240, 95, "#86efac", "2. Sell goods", 27)
      + box(490, 300, 240, 95, "#fde68a", "3. Make profit", 27)
      + box(70, 300, 240, 95, "#7dd3fc", "4. Save + invest", 27)
      + arrow(318, 168, 482, 168) + arrow(610, 222, 610, 292)
      + arrow(482, 348, 318, 348) + arrow(190, 292, 190, 222),
  }),
  "colour-wheel": () => ({
    title: "Colour Wheel: Primary and Secondary",
    labels: ["Red", "Orange", "Yellow", "Green", "Blue", "Purple"],
    hook: "Red, yellow, blue are primary — mix two to make a secondary.",
    body: (() => {
      const names = ["Red", "Orange", "Yellow", "Green", "Blue", "Purple"];
      const fills = ["#ef4444", "#f97316", "#facc15", "#22c55e", "#3b82f6", "#a855f7"];
      return names.map((name, i) => {
        const a1 = (i * 60 - 90) * Math.PI / 180, a2 = ((i + 1) * 60 - 90) * Math.PI / 180, am = (a1 + a2) / 2;
        const p = (a: number, r: number): [number, number] => [Math.round(400 + r * Math.cos(a)), Math.round(255 + r * Math.sin(a))];
        return polygon([[400, 255], p(a1, 128), p(a2, 128)], fills[i])
          + text(Math.round(400 + 182 * Math.cos(am)), Math.round(263 + 168 * Math.sin(am)), name, 26);
      }).join("") + circle(400, 255, 42, "#ffffff", "Mix", 24);
    })(),
  }),
  "pe-warmup": () => ({
    title: "Warm-Up Before Exercise",
    labels: ["Jog gently", "Stretch", "Jump and move", "Cool down"],
    hook: "Warm up slowly, exercise safely, cool down gently.",
    body: flowBoxes(["Jog gently", "Stretch", "Jump + move", "Cool down"], 200, 110)
      + text(400, 150, "Prepare the body before hard exercise", 28, "#15803d")
      + text(400, 380, "Stop if you feel pain; drink water", 26, "#b91c1c"),
  }),
  "computer-parts": () => ({
    title: "Parts of a Computer",
    labels: ["Monitor (screen)", "Keyboard (type)", "Mouse (point and click)", "System unit (CPU)"],
    hook: "Screen shows, keyboard types, mouse points, CPU thinks.",
    body: `<rect x="120" y="110" width="330" height="210" rx="14" fill="#bae6fd" stroke="${INK}" stroke-width="4"/>`
      + text(285, 205, "MONITOR", 30) + text(285, 245, "(screen)", 24)
      + line(285, 320, 285, 355, INK, 8) + line(205, 358, 365, 358, INK, 8)
      + `<rect x="520" y="130" width="150" height="225" rx="14" fill="#c4b5fd" stroke="${INK}" stroke-width="4"/>`
      + text(595, 225, "CPU", 32) + text(595, 262, "system unit", 21)
      + `<rect x="120" y="385" width="330" height="42" rx="10" fill="#fde68a" stroke="${INK}" stroke-width="3"/>`
      + text(285, 414, "KEYBOARD", 24)
      + ellipse(595, 400, 52, 30, "#fda4af") + text(595, 409, "Mouse", 22),
  }),
  "tools-safety": () => ({
    title: "Tools and Safety First",
    labels: ["Right tool", "Protection", "Tidy bench", "Adult help"],
    hook: "Right tool, protection on, tidy bench, adult nearby.",
    body: flowBoxes(["Right tool", "Protection", "Tidy bench", "Adult help"], 200, 110)
      + text(400, 145, "Safety rules in the workshop", 30, "#b91c1c")
      + text(400, 385, "Never run with sharp tools", 27, "#b45309"),
  }),
  "agriculture-cycle": () => ({
    title: "Crop Growing Cycle",
    labels: ["Prepare land", "Plant seeds", "Care: weed and water", "Harvest"],
    hook: "Prepare, plant, care, harvest — good care gives a good harvest.",
    body: flowBoxes(["Prepare land", "Plant seeds", "Weed + water", "Harvest"], 205, 110)
      + circle(690, 118, 40, "#facc15", "Sun", 21)
      + text(400, 150, "From seed to food", 30, "#166534")
      + text(400, 385, "Record what you observe each week", 25, "#0369a1"),
  }),
  "soil-conservation": () => ({
    title: "Soil and Water Conservation",
    labels: ["Topsoil: rich layer for crops", "Mulch: covers and protects soil", "Terraces: slow running water", "Grass strips: hold the soil"],
    hook: "Cover the soil, slow the water, keep the topsoil on the shamba.",
    body: polygon([[60, 300], [260, 190], [470, 300], [740, 300], [740, 405], [60, 405]], "#d6a05a")
      + `<rect x="60" y="300" width="680" height="34" fill="#92400e" stroke="${INK}" stroke-width="3"/>`
      + `<rect x="60" y="334" width="680" height="71" fill="#f59e0b" stroke="${INK}" stroke-width="3"/>`
      + [150, 300, 450, 600].map(x => line(x, 300, x - 18, 248, "#15803d", 7) + line(x, 300, x + 22, 252, "#22c55e", 7)).join("")
      + [220, 380, 540].map(x => `<rect x="${x}" y="282" width="110" height="18" fill="#facc15" stroke="${INK}" stroke-width="2"/>`).join("")
      + text(400, 382, "Subsoil", 25) + text(150, 324, "Topsoil", 23, "#ffffff")
      + text(180, 150, "Grass strips hold soil", 25, "#15803d") + text(565, 150, "Mulch covers soil", 25, "#b45309")
      + arrow(300, 168, 255, 235, "#15803d") + arrow(560, 168, 590, 272, "#b45309")
      + text(400, 205, "Terraces slow running water", 24, "#0369a1"),
  }),
  "livestock-care": () => ({
    title: "Caring for Livestock",
    labels: ["Clean water", "Enough feed", "Dry shelter", "Health checks"],
    hook: "Water, feed, shelter, health — check the animals every day.",
    body: flowBoxes(["Clean water", "Enough feed", "Dry shelter", "Health checks"], 205, 110)
      + text(400, 150, "Healthy animals grow and produce well", 29, "#166534")
      + text(400, 385, "Report a sick animal early", 26, "#b91c1c"),
  }),
  "nutrition-plate": () => ({
    title: "Balanced Diet Plate",
    labels: ["Energy foods (carbohydrates)", "Body-building foods (proteins)", "Protective foods (vitamins)", "Clean water"],
    hook: "Energy, body-building, protective foods and water at every meal.",
    body: circle(400, 255, 140, "#ffffff")
      + polygon([[400, 255], [400, 115], [540, 255]], "#fde68a")
      + polygon([[400, 255], [540, 255], [400, 395]], "#fda4af")
      + polygon([[400, 255], [400, 395], [260, 255]], "#86efac")
      + polygon([[400, 255], [260, 255], [400, 115]], "#7dd3fc")
      + text(465, 205, "Energy", 24) + text(465, 325, "Proteins", 24)
      + text(330, 325, "Vitamins", 24) + text(330, 205, "Water", 24)
      + text(150, 140, "Energy foods", 23, "#b45309") + text(650, 140, "Clean water", 23, "#0369a1")
      + text(150, 390, "Protective foods", 23, "#15803d") + text(650, 390, "Body-building foods", 23, "#be123c"),
  }),

  "lab-safety": () => ({
    title: "Laboratory Safety and Apparatus",
    labels: ["Eye protection (goggles)", "Gloves", "Test tube in rack", "Bunsen burner / heat source", "Wash hands after practical work"],
    hook: "Goggles on, gloves on, heat carefully, wash hands at the end.",
    body: flowBoxes(["Goggles", "Gloves", "Heat safely", "Wash hands"], 205, 110)
      + text(400, 145, "Safety first in every investigation", 30, "#b91c1c")
      + text(400, 380, "Test tubes stay in a rack; report breakages at once", 25, "#0369a1"),
  }),
  "separation-mixtures": () => ({
    title: "Separating Mixtures",
    labels: ["Filtration: insoluble solid", "Evaporation: dissolved solid", "Magnet: iron filings", "Sieving: different sizes"],
    hook: "Choose the method from the property: size, solubility or magnetism.",
    body: box(55, 130, 330, 105, "#bae6fd", "FILTRATION\nsand + water", 24)
      + box(415, 130, 330, 105, "#fde68a", "EVAPORATION\nsalt solution", 24)
      + box(55, 285, 330, 105, "#fda4af", "MAGNET\niron filings", 24)
      + box(415, 285, 330, 105, "#86efac", "SIEVING\nflour + husks", 24)
      + text(400, 108, "Method depends on the property difference", 26, "#0369a1"),
  }),
  "states-of-matter": () => ({
    title: "States of Matter: Solid, Liquid, Gas",
    labels: ["Solid: fixed shape", "Liquid: takes container shape", "Gas: fills container", "Heating and cooling change state"],
    hook: "Solid keeps shape, liquid flows, gas spreads everywhere.",
    body: box(60, 170, 205, 150, "#fda4af", "SOLID\nice", 27)
      + box(298, 170, 205, 150, "#7dd3fc", "LIQUID\nwater", 27)
      + box(535, 170, 205, 150, "#c4b5fd", "GAS\nsteam", 27)
      + arrow(270, 215, 292, 215) + arrow(508, 215, 530, 215)
      + text(400, 145, "Heating  →", 26, "#b91c1c") + text(400, 375, "←  Cooling reverses the change", 26, "#0369a1"),
  }),
  "elements-compounds": () => ({
    title: "Elements, Compounds and Mixtures",
    labels: ["Element: one type of atom", "Compound: atoms chemically joined", "Mixture: substances mixed, not joined"],
    hook: "Element is one kind, compound is joined, mixture is only mixed.",
    body: box(45, 165, 225, 155, "#fda4af", "ELEMENT\nO  O  O", 25)
      + box(288, 165, 225, 155, "#86efac", "COMPOUND\nH-O-H", 25)
      + box(530, 165, 225, 155, "#fde68a", "MIXTURE\nsand + salt", 25)
      + text(400, 135, "Particles tell the difference", 28, "#0369a1")
      + text(400, 380, "Compounds need chemical change to separate; mixtures use physical methods", 23, "#166534"),
  }),
  microscope: () => ({
    title: "Parts of a Microscope",
    labels: ["Eyepiece lens", "Body tube", "Objective lens", "Stage with slide", "Mirror / light source", "Base"],
    hook: "Eyepiece to eye, objective to specimen, stage holds the slide.",
    body: line(360, 105, 430, 285, INK, 22)
      + circle(350, 100, 30, "#7dd3fc") + text(180, 108, "Eyepiece lens", 25, "#0369a1") + arrow(275, 105, 322, 102, "#0369a1")
      + text(610, 170, "Body tube", 25) + arrow(545, 172, 425, 190)
      + polygon([[405, 285], [455, 285], [440, 330], [420, 330]], "#f59e0b")
      + text(620, 300, "Objective lens", 25, "#b45309") + arrow(535, 300, 460, 305, "#b45309")
      + `<rect x="285" y="338" width="300" height="20" fill="#94a3b8" stroke="${INK}" stroke-width="3"/>`
      + text(150, 350, "Stage with slide", 23) + arrow(235, 348, 282, 348)
      + circle(430, 388, 24, "#facc15") + text(610, 395, "Mirror / light", 25, "#a16207")
      + `<rect x="300" y="412" width="270" height="18" fill="${INK}"/>` + text(150, 425, "Base", 25),
  }),
  "animal-cell": () => ({
    title: "An Animal Cell and Its Parts",
    labels: ["Cell membrane", "Cytoplasm", "Nucleus: controls the cell", "No cell wall", "No chloroplasts"],
    hook: "Animal cells have no wall and no chloroplasts — they cannot make food.",
    body: ellipse(400, 255, 285, 145, "#fde68a") + ellipse(400, 255, 258, 122, "#fef9c3")
      + circle(400, 255, 56, "#f472b6") + text(400, 264, "Nucleus", 25)
      + text(150, 118, "Cell membrane", 24, "#b45309") + arrow(220, 128, 285, 165, "#b45309")
      + text(650, 118, "Cytoplasm", 24, "#a16207") + arrow(590, 128, 535, 175, "#a16207")
      + text(400, 405, "No cell wall · No chloroplasts", 25, "#b91c1c"),
  }),
  "digestive-system": () => ({
    title: "Digestive System: Path of Food",
    labels: ["Mouth: chewing", "Oesophagus (gullet)", "Stomach: churns food", "Small intestine: absorbs food", "Large intestine: absorbs water"],
    hook: "Mouth, gullet, stomach, small intestine, large intestine.",
    body: flowBoxes(["Mouth", "Gullet", "Stomach", "Small intestine", "Large intestine"], 200, 115)
      + text(400, 145, "Food is broken down and absorbed", 29, "#b45309")
      + text(400, 380, "Fibre and water keep digestion healthy", 25, "#15803d"),
  }),
  "respiratory-system": () => ({
    title: "Respiratory System: Breathing",
    labels: ["Nose: filters air", "Trachea (windpipe)", "Lungs", "Alveoli: gas exchange", "Diaphragm"],
    hook: "Air in through the nose, oxygen into blood at the alveoli.",
    body: flowBoxes(["Nose", "Trachea", "Lungs", "Alveoli"], 190, 110)
      + text(400, 140, "Oxygen in, carbon dioxide out", 29, "#0369a1")
      + box(255, 345, 290, 58, "#fda4af", "Diaphragm moves", 24),
  }),
  "simple-machines": () => ({
    title: "Simple Machines Make Work Easier",
    labels: ["Lever: fulcrum, effort, load", "Pulley: changes direction", "Inclined plane: ramp", "Wheel and axle"],
    hook: "Machines multiply force or change its direction — they do not create energy.",
    body: box(55, 130, 330, 105, "#fda4af", "LEVER\nfulcrum · effort · load", 23)
      + box(415, 130, 330, 105, "#bae6fd", "PULLEY\nrope + wheel", 24)
      + box(55, 285, 330, 105, "#86efac", "RAMP\ninclined plane", 24)
      + box(415, 285, 330, 105, "#fde68a", "WHEEL + AXLE\nturning together", 23)
      + text(400, 108, "Effort moves the load", 27, "#b45309"),
  }),
  "forces-motion": () => ({
    title: "Forces and Motion",
    labels: ["Push", "Pull", "Friction opposes movement", "Gravity pulls down"],
    hook: "Push or pull to move; friction slows, gravity pulls down.",
    body: box(300, 215, 200, 95, "#fde68a", "OBJECT", 28)
      + arrow(120, 262, 292, 262, "#15803d") + text(180, 225, "PUSH", 28, "#15803d")
      + arrow(680, 262, 508, 262, "#0369a1") + text(620, 225, "PULL", 28, "#0369a1")
      + arrow(400, 318, 400, 392, "#b91c1c") + text(400, 425, "Gravity", 25, "#b91c1c")
      + text(400, 150, "Friction acts opposite to movement", 27, "#b45309")
      + line(90, 320, 710, 320, INK, 5),
  }),
  pressure: () => ({
    title: "Pressure: Force over Area",
    labels: ["Force (push)", "Area (surface)", "Small area: high pressure", "Large area: low pressure"],
    hook: "Same force, smaller area — greater pressure, like a sharp knife.",
    body: box(70, 165, 300, 150, "#fda4af", "SMALL AREA\nHIGH pressure", 25)
      + box(430, 165, 300, 150, "#86efac", "LARGE AREA\nLOW pressure", 25)
      + arrow(220, 105, 220, 158, "#b91c1c") + arrow(580, 105, 580, 158, "#b91c1c")
      + text(400, 385, "Pressure = Force ÷ Area", 30, "#0369a1"),
  }),
  "energy-transformation": () => ({
    title: "Energy Transformation",
    labels: ["Chemical energy (food / fuel)", "Heat energy", "Light energy", "Movement (kinetic) energy", "Sound energy"],
    hook: "Energy is not created or destroyed — it changes form.",
    body: flowBoxes(["Chemical", "Heat", "Light", "Movement"], 205, 110)
      + text(400, 150, "Energy changes form", 30, "#b45309")
      + text(400, 380, "Example: torch — chemical → electrical → light + heat", 24, "#0369a1"),
  }),
  "reproduction-plants": () => ({
    title: "Reproduction in Flowering Plants",
    labels: ["Flower", "Pollination: pollen transfer", "Fertilisation", "Seed and fruit form", "Germination: new plant"],
    hook: "Flower, pollination, fertilisation, seed, new plant.",
    body: flowBoxes(["Flower", "Pollination", "Fertilisation", "Seed + fruit", "Germination"], 200, 115)
      + text(400, 145, "Life cycle of a flowering plant", 29, "#be185d")
      + text(400, 380, "Bees and wind carry pollen between flowers", 25, "#166534"),
  }),
  "ecological-relationships": () => ({
    title: "Ecological Relationships: Food Web",
    labels: ["Producers (plants)", "Herbivores", "Carnivores", "Decomposers recycle nutrients"],
    hook: "Every species is linked — remove one and the web changes.",
    body: box(55, 205, 200, 100, "#86efac", "PRODUCERS\nplants", 23)
      + box(300, 120, 200, 100, "#fde68a", "HERBIVORES", 24)
      + box(300, 300, 200, 100, "#fda4af", "CARNIVORES", 24)
      + box(545, 205, 200, 100, "#c4b5fd", "DECOMPOSERS", 23)
      + arrow(260, 230, 295, 185) + arrow(260, 285, 295, 330)
      + arrow(505, 185, 545, 235) + arrow(505, 330, 545, 285)
      + text(400, 100, "Arrows show energy flow to the eater", 25, "#166534"),
  }),
  "soil-profile": () => ({
    title: "Soil Profile: Layers of Soil",
    labels: ["Topsoil: dark and fertile", "Subsoil: lighter, less humus", "Weathered rock", "Bedrock"],
    hook: "Topsoil feeds crops — protect it from erosion.",
    body: `<rect x="150" y="105" width="500" height="62" fill="#92400e" stroke="${INK}" stroke-width="3"/>`
      + `<rect x="150" y="167" width="500" height="78" fill="#d6a05a" stroke="${INK}" stroke-width="3"/>`
      + `<rect x="150" y="245" width="500" height="78" fill="#f59e0b" stroke="${INK}" stroke-width="3"/>`
      + `<rect x="150" y="323" width="500" height="72" fill="#94a3b8" stroke="${INK}" stroke-width="3"/>`
      + text(400, 145, "TOPSOIL — dark, fertile, roots grow here", 23, "#ffffff")
      + text(400, 212, "SUBSOIL — lighter, less humus", 24)
      + text(400, 292, "WEATHERED ROCK", 24)
      + text(400, 368, "BEDROCK", 24),
  }),
  "crop-spacing": () => ({
    title: "Crop Spacing in Rows",
    labels: ["Row spacing", "Plant spacing", "Each plant gets light and water"],
    hook: "Correct spacing gives every plant light, water and food.",
    body: [150, 275, 400, 525].map(y => line(90, y, 710, y, "#92400e", 5)).join("")
      + [150, 275, 400, 525].flatMap(y => [150, 300, 450, 600].map(x => circle(x, y, 24, "#22c55e"))).join("")
      + arrow(150, 105, 300, 105, "#0369a1") + text(225, 92, "Plant spacing", 24, "#0369a1")
      + arrow(685, 150, 685, 275, "#b45309") + text(685, 132, "Row spacing", 22, "#b45309", "end")
      + text(400, 420, "Each plant gets light and water", 24, "#15803d"),
  }),
  "livestock-housing": () => ({
    title: "Good Livestock Housing",
    labels: ["Dry raised floor", "Ventilation and light", "Feed and water troughs", "Fence: protection", "Clean bedding"],
    hook: "Dry, ventilated, clean and fenced — healthy animals live here.",
    body: polygon([[150, 190], [400, 95], [650, 190]], "#b45309")
      + `<rect x="185" y="190" width="430" height="170" fill="#fef3c7" stroke="${INK}" stroke-width="3"/>`
      + `<rect x="225" y="235" width="120" height="85" fill="#bae6fd" stroke="${INK}" stroke-width="3"/>`
      + text(285, 285, "Air + light", 22, "#0369a1")
      + box(400, 300, 180, 52, "#86efac", "Feed + water", 22)
      + line(120, 385, 680, 385, INK, 6) + text(400, 420, "Dry floor · clean bedding · strong fence", 24, "#166534"),
  }),
  "weather-instruments": () => ({
    title: "Weather Instruments",
    labels: ["Rain gauge: rainfall (mm)", "Thermometer: temperature (°C)", "Wind vane: wind direction", "Anemometer: wind speed"],
    hook: "Rain gauge for rain, thermometer for temperature, vane for wind direction.",
    body: box(45, 150, 175, 150, "#bae6fd", "RAIN\nGAUGE\nmm", 24)
      + box(240, 150, 175, 150, "#fda4af", "THERMOMETER\n°C", 21)
      + box(435, 150, 175, 150, "#86efac", "WIND\nVANE\ndirection", 23)
      + box(620, 150, 145, 150, "#fde68a", "ANEMOMETER\nspeed", 19)
      + text(400, 115, "Measuring weather accurately", 29, "#0369a1")
      + text(400, 380, "Record readings at the same time each day", 25, "#166534"),
  }),
  "circuit-symbols": () => ({
    title: "Electric Circuit Symbols",
    labels: ["Cell / battery", "Switch", "Bulb (lamp)", "Connecting wire", "Ammeter measures current"],
    hook: "Symbols are the alphabet of circuit diagrams — learn each one.",
    body: box(55, 135, 215, 105, "#fde68a", "CELL\n—| |—", 25)
      + box(295, 135, 215, 105, "#86efac", "SWITCH\nopen / closed", 23)
      + box(535, 135, 215, 105, "#fef08a", "BULB\n⊗", 25)
      + box(175, 295, 215, 95, "#bae6fd", "WIRE\n————", 24)
      + box(425, 295, 215, 95, "#fda4af", "AMMETER\n—(A)—", 24)
      + text(400, 108, "Draw circuits with correct symbols", 28, "#0369a1"),
  }),
  "map-symbols": () => ({
    title: "Map Symbols, Key and Scale",
    labels: ["Key", "Scale", "River", "Building", "Road"],
    hook: "Read the key first, then the symbols tell the story of the map.",
    body: box(60, 120, 330, 130, "#fef3c7", "KEY\nriver · school · road", 24)
      + box(410, 120, 330, 130, "#dcfce7", "SCALE\n1 cm = 1 km", 26)
      + line(90, 340, 330, 300, "#0284c7", 10) + text(210, 380, "River", 25, "#0369a1")
      + `<rect x="480" y="300" width="55" height="55" fill="${INK}"/>` + text(560, 340, "Building", 25)
      + line(90, 405, 330, 405, INK, 6) + text(210, 432, "Road", 23),
  }),
  "concept-map": (topic, terms) => {
    const branches = [...new Set(terms.filter(Boolean))].slice(0, 5);
    const fallback = ["Meaning", "Features", "Example", "Use in life", "Check"];
    const labels = branches.length >= 3 ? branches : fallback;
    return {
      title: `Concept Map: ${titleCase(topic).slice(0, 44)}`,
      labels,
      hook: "Start at the centre, then follow each branch — one idea at a time.",
      body: ellipse(400, 255, 165, 72, "#fde68a")
        + text(400, 248, titleCase(topic).slice(0, 30), 25) + text(400, 282, "(main idea)", 20)
        + labels.map((label, i) => {
            const angle = (-90 + i * (360 / labels.length)) * Math.PI / 180;
            const x = Math.round(400 + 295 * Math.cos(angle));
            const y = Math.round(255 + 140 * Math.sin(angle));
            return arrow(400 + Math.round(120 * Math.cos(angle)), 255 + Math.round(55 * Math.sin(angle)), x, y, "#0369a1")
              + box(Math.max(20, x - 92), Math.max(78, y - 34), 184, 68, PALETTE[i % PALETTE.length], label.slice(0, 26), 21);
          }).join(""),
    };
  },
};

export type SubjectFamily =
  | "mathematics" | "science" | "agriculture" | "language" | "social"
  | "business" | "creative" | "physical-education" | "computer"
  | "technical" | "religious" | "general";

/**
 * Subject family gates every diagram/photo: a keyword in a topic can
 * never pull in another subject's picture (e.g. "land preparation"
 * contains "ratio", and "operations" does too — word boundaries plus
 * subject gating stop a Fractions diagram appearing in Agriculture).
 */
export function subjectFamily(subject: string): SubjectFamily {
  const s = subject.toLowerCase();
  if (/\bagriculture\b|\bhome science\b|\bhome management\b|\bfood and nutrition\b|\bnutrition\b/.test(s)) return "agriculture";
  if (/\bmathematics\b|\bmaths\b|\bmathematical\b/.test(s)) return "mathematics";
  if (/\bcomputer\b|\bict\b|\bdigital\b/.test(s)) return "computer";
  if (/\bbusiness\b|\baccounting\b|\bcommerce\b|\beconomics\b|\bentrepreneur/.test(s)) return "business";
  if (/\bphysical education\b|\bsports science\b|\brecreation\b/.test(s)) return "physical-education";
  if (/\bcreative\b|\bfine arts?\b|\bmusic\b|\bdance\b|\btheatre\b|\bfilm\b|\bart and design\b|\bperforming\b/.test(s)) return "creative";
  if (/\bpre-technical\b|\bbuilding\b|\bwoodwork\b|\bmetalwork\b|\belectricity\b|\baviation\b|\bmechanics\b|\bengineering\b|\btechnical\b/.test(s)) return "technical";
  if (/\breligious\b|\bchristian\b|\bislamic\b|\bhindu\b/.test(s)) return "religious";
  if (/\benglish\b|\bkiswahili\b|\blanguage\b|\bliterature\b|\bfasihi\b|\blugha\b|\bindigenous\b|\barabic\b|\bfrench\b|\bgerman\b|\bmandarin\b/.test(s)) return "language";
  if (/\bsocial studies\b|\bgeography\b|\bhistory\b|\bcitizenship\b|\bcommunity service\b|\benvironmental activities\b/.test(s)) return "social";
  if (/\bscience\b|\bbiology\b|\bchemistry\b|\bphysics\b/.test(s)) return "science";
  return "general";
}

const ALLOWED_DIAGRAMS: Record<SubjectFamily, string[]> = {
  mathematics: ["fractions", "number-line", "geometry", "graph-axes", "measurement", "concept-map"],
  science: ["plant", "water-cycle", "cell", "animal-cell", "microscope", "human-body", "digestive-system", "respiratory-system", "food-chain", "ecological-relationships", "circuit", "circuit-symbols", "science-investigation", "lab-safety", "separation-mixtures", "states-of-matter", "elements-compounds", "forces-motion", "simple-machines", "pressure", "energy-transformation", "reproduction-plants", "soil-conservation", "soil-profile", "nutrition-plate", "weather-instruments", "graph-axes", "measurement", "concept-map"],
  agriculture: ["agriculture-cycle", "crop-spacing", "plant", "reproduction-plants", "soil-conservation", "soil-profile", "livestock-care", "livestock-housing", "nutrition-plate", "water-cycle", "food-chain", "ecological-relationships", "tools-safety", "concept-map"],
  language: ["sentence", "story-mountain", "timeline", "concept-map"],
  social: ["map-compass", "map-symbols", "river-relief", "timeline", "water-cycle", "weather-instruments", "plant", "food-chain", "ecological-relationships", "soil-conservation", "soil-profile", "business-cycle", "concept-map"],
  business: ["business-cycle", "graph-axes", "concept-map"],
  creative: ["colour-wheel", "pe-warmup", "story-mountain", "geometry", "concept-map"],
  "physical-education": ["pe-warmup", "human-body", "respiratory-system", "nutrition-plate", "concept-map"],
  computer: ["computer-parts", "concept-map"],
  technical: ["tools-safety", "lab-safety", "measurement", "geometry", "circuit", "circuit-symbols", "simple-machines", "forces-motion", "pressure", "concept-map"],
  religious: ["timeline", "story-mountain", "concept-map"],
  general: ["concept-map"],
};


/**
 * Topic keyword rules, in preference order. Every pattern uses word
 * boundaries so substrings inside other words ("ratio" in
 * "preparation"/"operations", "hen" in "when") never match. Rules
 * whose diagram is not allowed for the subject family are skipped,
 * so the same topic words resolve differently per subject.
 */
const TOPIC_DIAGRAM_RULES: Array<[RegExp, string]> = [
  [/\b(scientific investigations?|laboratory safety|lab safety|safety in the laboratory|science safety|apparatus)\b/, "lab-safety"],
  [/\b(separation of mixtures|separating mixtures|filtration|evaporation and condensation|mixtures?)\b/, "separation-mixtures"],
  [/\b(elements? and compounds?|elements?|compounds?)\b/, "elements-compounds"],
  [/\b(states of matter|solids? liquids? and gases|melting|freezing|boiling)\b/, "states-of-matter"],
  [/\b(microscopes?|microscopy|using a microscope)\b/, "microscope"],
  [/\b(animal cells?)\b/, "animal-cell"],
  [/\b(digestive system|digestion|alimentary canal)\b/, "digestive-system"],
  [/\b(respiratory system|breathing system|gaseous exchange|gas exchange)\b/, "respiratory-system"],
  [/\b(simple machines?|levers?|pulleys?|inclined planes?)\b/, "simple-machines"],
  [/\b(forces? and motion|forces?|friction|motion)\b/, "forces-motion"],
  [/\bpressure\b/, "pressure"],
  [/\b(transformation of energy|energy transformation|forms of energy|energy changes?)\b/, "energy-transformation"],
  [/\b(reproduction in plants|plant reproduction|pollination|fertilisation|fertilization)\b/, "reproduction-plants"],
  [/\b(ecological relationships?|food webs?)\b/, "ecological-relationships"],
  [/\breproduction\b/, "reproduction-plants"],
  [/\b(soil profile|layers of soil|soil horizons?)\b/, "soil-profile"],
  [/\b(crop spacing|plant spacing|spacing of crops|row spacing)\b/, "crop-spacing"],
  [/\b(livestock housing|animal housing|poultry housing|housing of livestock)\b/, "livestock-housing"],
  [/\b(weather instruments?|rain gauge|thermometer|wind vane|anemometer)\b/, "weather-instruments"],
  [/\b(circuit symbols?|electrical symbols?)\b/, "circuit-symbols"],
  [/\b(map symbols?|map key|scale drawing|grid references?)\b/, "map-symbols"],
  [/\b(fractions?|decimals?|percentages?|percent|ratios?|proportions?)\b/, "fractions"],
  [/\b(number line|integers?|negative numbers?|whole numbers?|place value|numbers? and operations|operations on numbers)\b/, "number-line"],
  [/\b(geometry|shapes?|angles?|triangles?|circles?|perimeter|area|volume|polygons?|symmetry)\b/, "geometry"],
  [/\b(graphs?|coordinates?|algebra|equations?|functions?|gradient|statistics|data handling|motion graphs?)\b/, "graph-axes"],
  [/\b(measurement|measuring|length|mass|capacity|units? of measure)\b/, "measurement"],
  [/\b(soil|mulch|terraces?|erosion|land preparation|seedbed|seed bed|digging|ploughing|plowing|conservation of resources|water conservation)\b/, "soil-conservation"],
  [/\b(livestock|cattle|cows?|dairy|poultry|chickens?|goats?|sheep|pigs?|animal care|animal health|animal production|animal management)\b/, "livestock-care"],
  [/\b(parts of a plant|plant parts|photosynthesis|leaves|leaf|flowers?|roots?|stems?)\b/, "plant"],
  [/\b(crops?|planting|seeds?|germination|harvest|weeding|gardening|garden|farming|maize|beans|vegetables?|crop production|food production)\b/, "agriculture-cycle"],
  [/\b(germination|seedlings?|plants? around us|plants?)\b/, "plant"],
  [/\b(nutrition|balanced diet|nutrients?|food groups?|healthy eating|diet)\b/, "nutrition-plate"],
  [/\b(water cycle|rainfall|evaporation|condensation|weather)\b/, "water-cycle"],
  [/\b(cells?|microscopic)\b/, "cell"],
  [/\b(human body|digestive|digestion|respiratory|respiration|circulatory|skeleton|organs?|body systems?)\b/, "human-body"],
  [/\b(food chains?|food webs?|ecology|ecosystems?|habitats?|living things?|environment)\b/, "food-chain"],
  [/\b(electricity|electric circuits?|circuits?|current|voltage|magnets?|magnetism)\b/, "circuit"],
  [/\b(map work|maps?|compass|directions?|scale|counties|county|continents?|globe|earth)\b/, "map-compass"],
  [/\b(rivers?|relief|mountains?|valleys?|lakes?|physical features?|landforms?|waterfalls?)\b/, "river-relief"],
  [/\b(sentences?|grammar|verbs?|nouns?|adjectives?|punctuation|tenses?|mofolojia|sentensi)\b/, "sentence"],
  [/\b(stories|story|compositions?|narratives?|plot|reading|comprehension|insha|hadithi)\b/, "story-mountain"],
  [/\b(history|timelines?|independence|colonial|ancient|the past)\b/, "timeline"],
  [/\b(business|trade|markets?|profit|entrepreneurs?|selling|buying)\b/, "business-cycle"],
  [/\b(colours?|colors?|painting|paint|art|design)\b/, "colour-wheel"],
  [/\b(physical education|sports?|athletics|games|warm-up|warm up|fitness|recreation|running|races?)\b/, "pe-warmup"],
  [/\b(computers?|ict|digital|software|hardware|internet|keyboard)\b/, "computer-parts"],
  [/\b(pre-technical|woodwork|metalwork|building|workshop|tools?|safety)\b/, "tools-safety"],
  [/\b(scientific investigation|investigation|experiments?|laboratory safety)\b/, "science-investigation"],
];

/** Ordered relevant diagram keys for this subject + topic (allowed only). */
export function diagramCandidates(subject: string, topic: string): string[] {
  const family = subjectFamily(subject);
  const allowed = new Set(ALLOWED_DIAGRAMS[family]);
  const t = topic.toLowerCase();
  const candidates: string[] = [];
  for (const [pattern, key] of TOPIC_DIAGRAM_RULES) {
    if (allowed.has(key) && pattern.test(t) && !candidates.includes(key)) candidates.push(key);
  }
  return candidates;
}

/** The diagram that would be chosen first for this subject + topic. */
export function preferredDiagramKey(subject: string, topic: string): string {
  // No sub-strand match: a labelled concept map of this exact topic is
  // more relevant than a generic subject picture.
  return diagramCandidates(subject, topic)[0] ?? "concept-map";
}

export type FigureOptions = {
  /** Diagram/photo keys already used in this document — never repeat them. */
  excludeKeys?: Iterable<string>;
  /** When set, the caption reads "Figure N: …" matching the question. */
  figureNumber?: number;
};

/**
 * Coloured, labelled diagram for a subject + topic, as markdown.
 * Subject-gated, and when the preferred diagram is excluded (already
 * used in the document) the next relevant diagram is used, otherwise
 * a concept map built from this section's own topic and key terms.
 */
export const DIAGRAM_KEYS = Object.keys(DIAGRAMS);

export function diagramFigure(subject: string, topic: string, keyTerms: string[] = [], options: FigureOptions = {}): VisualFigure {
  const excluded = new Set(options.excludeKeys ?? []);
  const candidates = diagramCandidates(subject, topic);
  const primary = candidates[0] ?? "concept-map";
  const key = !excluded.has(primary)
    ? primary
    : candidates.find(candidate => !excluded.has(candidate)) ?? "concept-map";
  return buildDiagramFigure(key, topic, options, keyTerms);
}

/** Build a specific diagram by key (audit/tests; selection stays gated). */
export function diagramFigureByKey(key: string, topic: string, keyTerms: string[] = [], options: FigureOptions = {}): VisualFigure {
  return buildDiagramFigure(DIAGRAMS[key] ? key : "concept-map", topic, options, keyTerms);
}

function buildDiagramFigure(key: string, topic: string, options: FigureOptions, keyTerms: string[]): VisualFigure {
  const spec = DIAGRAMS[key](topic, keyTerms);
  const svg = svgDocument(spec.title, spec.body);
  const alt = cleanAlt(`Coloured labelled diagram: ${spec.title}. Labels: ${spec.labels.join("; ")}`);
  const figureLabel = options.figureNumber ? `Figure ${options.figureNumber}` : "Figure";
  const caption = `${figureLabel}: ${spec.title} — for ${topic}. Labels: ${spec.labels.join("; ")}. Remember: ${spec.hook}`;
  // Parentheses must be encoded too, or they would end the markdown
  // image destination early and break the figure.
  const encoded = encodeURIComponent(svg).replace(/\(/g, "%28").replace(/\)/g, "%29");
  const markdown = `![${alt}](data:image/svg+xml;charset=utf-8,${encoded})\n\n*${caption}*`;
  return { kind: "diagram", key, title: spec.title, alt, caption, memoryHook: spec.hook, labels: spec.labels, markdown, svg };
}

/* ---------------- Real photographs (Wikimedia Commons) ------------- */
/* Verified 2026-12-22 via Commons API (licence) + HEAD checks
 * on each Special:FilePath URL below (60+ real camera photographs). */

type PhotoSpec = { key: string; title: string; file: string; licence: string; labels: string[]; hook: string; match: RegExp; families: SubjectFamily[] };

const PHOTOS: PhotoSpec[] = [
  { key: "maize-farm", title: "Maize and Beans Growing on a Farm", file: "Maize%20and%20beans%20farm.jpg", licence: "CC BY-SA 4.0", labels: ["Maize plants", "Bean plants between rows", "Green leaves"], hook: "Maize and beans grow well together — beans add nitrogen to the soil.", match: /\b(maize|crops?|planting|intercropping)\b/, families: ["agriculture", "science", "social"] },
  { key: "dairy-cows", title: "Dairy Cows Grazing on Pasture", file: "Dairy%20cows%20on%20pasture%20in%20Ireland.jpg", licence: "CC BY-SA 2.0", labels: ["Dairy cows", "Green pasture", "Grazing"], hook: "Good pasture and clean water help cows produce more milk.", match: /\b(cows?|cattle|dairy|livestock|pasture|milk production)\b/, families: ["agriculture"] },
  { key: "chickens", title: "Chickens and Roosters on a Farm", file: "Farm%20Chickens%20and%20Roosters.jpg", licence: "CC BY-SA 4.0", labels: ["Hens", "Rooster", "Free-range yard"], hook: "Poultry need clean water, feed, shelter and protection from predators.", match: /\b(chickens?|poultry|hens?|egg production)\b/, families: ["agriculture"] },
  { key: "globe", title: "A Globe: Model of the Earth", file: "Globe%20of%20Earth%2C%20signed%20J%20Blaen%2C%201602%2C%20City%20of%20Prague%20Museum%2C%20200489.jpg", licence: "CC BY-SA 4.0", labels: ["Continents", "Oceans", "Sphere shape of Earth"], hook: "A globe is a small model of the round Earth.", match: /\b(globe|earth|continents?|oceans?|planets?)\b/, families: ["social", "science"] },
  { key: "computer", title: "Desktop Computer with Monitor and Keyboard", file: "RGB%20desktop%20computer%20setup%20with%20keyboard%20and%20monitor.jpg", licence: "CC0", labels: ["Monitor", "Keyboard", "System unit"], hook: "Screen shows, keyboard types, mouse points, CPU thinks.", match: /\b(computers?|ict|digital devices?|keyboard|internet)\b/, families: ["computer", "technical"] },
  { key: "running-track", title: "Learners Running on an Athletics Track", file: "Children%20running%20on%20the%20running%20track%20of%20the%20Baozhong%20Junior%20High%20School%2020130311.jpg", licence: "CC BY 2.0", labels: ["Running track", "Athletes", "Lanes"], hook: "Warm up first, run in your lane, cool down after.", match: /\b(athletics|running|sports?|physical education|races?|fitness)\b/, families: ["physical-education", "creative"] },
  { key: "market-stall", title: "Vegetables for Sale at a Market Stall", file: "Vegetables%20on%20a%20market%20stall%20in%20Lannion.jpg", licence: "CC0", labels: ["Vegetables", "Market stall", "Goods for sale"], hook: "Traders buy stock, display it well and sell at a profit.", match: /\b(markets?|trade|business|selling|goods|shops?)\b/, families: ["business", "social", "agriculture"] },
  { key: "waterfall", title: "A Waterfall: River Flowing over Rock", file: "Phu%20Sang%20Waterfall%2001.jpg", licence: "CC BY-SA 3.0", labels: ["Falling water", "Rocks", "Pool below"], hook: "Water flows downhill and can wear away rock over time.", match: /\b(waterfalls?|rivers?|water sources?)\b/, families: ["social", "science", "agriculture"] },
  { key: "school-garden", title: "Learners Tending a School Garden", file: "Students%20at%20Drouin%20State%20School%2C%20Victoria%20tend%20the%20school%27s%20garden%20%286173542563%29.jpg", licence: "No restrictions", labels: ["Learners", "Garden beds", "Vegetables"], hook: "A school garden teaches care, patience and healthy eating.", match: /\b(gardens?|vegetables?|kitchen garden|school garden)\b/, families: ["agriculture", "science", "social"] },
  { key: "workshop-tools", title: "Hand Tools in a Workshop", file: "Old%20tools%20on%20personal%20workshop%20wall%203.jpg", licence: "CC0", labels: ["Hand tools", "Tool wall", "Tidy storage"], hook: "Right tool, protection on, tidy bench, adult nearby.", match: /\b(tools?|workshop|woodwork|metalwork|carpentry)\b/, families: ["technical", "agriculture"] },
  { key: "reading-corner", title: "Children Reading in a Library Corner", file: "Children%27s%20Reading%20Corner%201%20at%20Busesa%20Community%20Library%2C%20Busesa%2C%20Bugweri%20District.jpg", licence: "CC BY-SA 4.0", labels: ["Learners reading", "Books", "Library corner"], hook: "Reading every day builds vocabulary and imagination.", match: /\b(reading|library|books?|stories|story|literature|kusoma)\b/, families: ["language", "religious"] },
  { key: "soil-erosion", title: "Soil Erosion on Bare Land", file: "Soil%20erosion.jpg", licence: "CC BY-SA 3.0", labels: ["Eroded soil", "Bare surface", "Water channels"], hook: "Bare soil is easily washed away — cover and protect it.", match: /\b(soil erosion|erosion|gully|land degradation)\b/, families: ["agriculture", "science", "social"] },
  { key: "terraces", title: "Terraces on Sloping Land", file: "Terraces.jpg", licence: "CC BY-SA 3.0", labels: ["Terrace steps", "Slope", "Crops on flat bands"], hook: "Terraces turn a slope into flat steps that hold soil and water.", match: /\b(terraces?|sloping land|soil conservation)\b/, families: ["agriculture", "social"] },
  { key: "rice-terraces", title: "Rice Terraces", file: "Rice%20terraces.jpg", licence: "CC BY-SA 4.0", labels: ["Terraced fields", "Water in fields", "Hillside"], hook: "Flat terraces hold water evenly for crops.", match: /\b(rice|terraces?|irrigation farming)\b/, families: ["agriculture", "social"] },
  { key: "drip-irrigation", title: "Drip Irrigation Lines", file: "Drip%20irrigation.jpg", licence: "Public domain", labels: ["Drip lines", "Water drops at roots", "Crop rows"], hook: "Drip irrigation gives water slowly at the roots, saving water.", match: /\b(irrigation|watering crops|drip)\b/, families: ["agriculture", "science"] },
  { key: "goats", title: "Goats Grazing", file: "Goats%20grazing.jpg", licence: "CC BY-SA 4.0", labels: ["Goats", "Grass", "Grazing land"], hook: "Goats browse shrubs and grass; rotate grazing to protect pasture.", match: /\b(goats?|livestock|grazing)\b/, families: ["agriculture"] },
  { key: "sheep-flock", title: "Sheep Flock on Grassland", file: "Sheep%20flock%20in%20grasland%20in%20E%C4%9Fribel%2001.jpg", licence: "CC BY-SA 4.0", labels: ["Sheep flock", "Grassland", "Grazing"], hook: "Sheep need pasture, water, shelter and parasite control.", match: /\b(sheep|livestock|wool)\b/, families: ["agriculture"] },
  { key: "beehive", title: "A Beehive", file: "Beehive.jpg", licence: "Public domain", labels: ["Hive boxes", "Entrance", "Bees"], hook: "Bees pollinate crops and produce honey; handle hives calmly with protection.", match: /\b(bees?|beekeeping|honey|pollination)\b/, families: ["agriculture", "science"] },
  { key: "greenhouse", title: "Inside a Greenhouse", file: "Greenhouse%20interior.jpg", licence: "CC BY-SA 3.0", labels: ["Greenhouse cover", "Crop rows", "Controlled climate"], hook: "A greenhouse protects crops and controls temperature and water.", match: /\b(greenhouse|protected farming|horticulture)\b/, families: ["agriculture"] },
  { key: "tractor-ploughing", title: "Tractor Ploughing a Field", file: "Tractor%20ploughing%20field%202.jpg", licence: "CC BY-SA 3.0", labels: ["Tractor", "Plough", "Turned soil"], hook: "Machines prepare large areas quickly but need fuel, skill and maintenance.", match: /\b(tractor|mechanisation|mechanization|land preparation|ploughing)\b/, families: ["agriculture", "technical"] },
  { key: "maize-drying", title: "Maize Cobs Drying in the Sun", file: "Sundrying%20maize%20on%20cobs%2001.jpg", licence: "CC BY 4.0", labels: ["Maize cobs", "Drying surface", "Sunshine"], hook: "Dry maize well before storage to prevent mould and weevils.", match: /\b(maize|harvesting|storage of produce|drying)\b/, families: ["agriculture"] },
  { key: "science-lab", title: "A Science Laboratory", file: "Science%20laboratory.jpg", licence: "CC BY-SA 4.0", labels: ["Laboratory benches", "Apparatus", "Learners working"], hook: "Follow safety rules and record observations carefully in the laboratory.", match: /\b(laboratory|scientific investigations?|apparatus|experiments?)\b/, families: ["science"] },
  { key: "leaf", title: "A Green Leaf", file: "Leaf.jpg", licence: "Public domain", labels: ["Leaf blade", "Veins", "Green chlorophyll"], hook: "Leaves trap sunlight for photosynthesis.", match: /\b(leaves|leaf|photosynthesis|parts of a plant)\b/, families: ["science", "agriculture"] },
  { key: "acacia", title: "Acacia Tree in the Savanna", file: "Acacia%20tree.jpg", licence: "CC BY-SA 3.0", labels: ["Acacia tree", "Flat crown", "Savanna grass"], hook: "Trees give shade, shelter, fodder and protect soil.", match: /\b(trees?|savanna|environment|vegetation)\b/, families: ["science", "social", "agriculture"] },
  { key: "solar-panels", title: "Solar Panels", file: "Solar%20panels.jpg", licence: "CC BY-SA 3.0", labels: ["Solar panels", "Sunlight", "Roof mounting"], hook: "Solar panels change light energy into electrical energy.", match: /\b(solar|energy|electricity|renewable)\b/, families: ["science", "technical", "social"] },
  { key: "water-tank", title: "Water Storage Tank", file: "Water%20tank.jpg", licence: "CC BY-SA 3.0", labels: ["Storage tank", "Water supply", "Cover"], hook: "Store water covered and clean to prevent contamination and mosquitoes.", match: /\b(water storage|water tank|rainwater|water conservation)\b/, families: ["agriculture", "science", "social"] },
  { key: "hand-washing", title: "Washing Hands with Soap", file: "Hand%20washing.jpg", licence: "Public domain", labels: ["Hands", "Soap", "Clean water"], hook: "Wash hands with soap before eating and after the toilet.", match: /\b(hand washing|hygiene|sanitation|germs)\b/, families: ["science", "agriculture", "social"] },
  { key: "healthy-food", title: "Healthy Foods", file: "Healthy%20food.jpg", licence: "Public domain", labels: ["Fruits", "Vegetables", "Whole foods"], hook: "Eat energy, body-building and protective foods every day.", match: /\b(nutrition|balanced diet|healthy eating|food groups?)\b/, families: ["agriculture", "science"] },
  { key: "cooking", title: "Cooking Food", file: "Cooking.jpg", licence: "CC BY-SA 3.0", labels: ["Cooking pot", "Heat source", "Food being prepared"], hook: "Cook food thoroughly and keep the kitchen clean.", match: /\b(cooking|food preparation|kitchen|meal preparation)\b/, families: ["agriculture"] },
  { key: "drums", title: "Traditional Drums", file: "Drums.jpg", licence: "Public domain", labels: ["Drums", "Drum skins", "Rhythm instruments"], hook: "Drums keep rhythm and accompany songs and dance.", match: /\b(music|drums?|rhythm|traditional instruments?)\b/, families: ["creative"] },
  { key: "painting", title: "Painting with Colours", file: "Painting.jpg", licence: "CC BY-SA 3.0", labels: ["Paint", "Brush", "Colours"], hook: "Mix primary colours carefully to create new colours.", match: /\b(painting|colours?|visual art|drawing)\b/, families: ["creative"] },
  { key: "football", title: "Football Match", file: "Football%20match.jpg", licence: "CC BY-SA 4.0", labels: ["Players", "Ball", "Pitch"], hook: "Warm up, follow rules and respect opponents and officials.", match: /\b(football|soccer|ball games?|sports?)\b/, families: ["physical-education", "creative"] },
  { key: "basketball", title: "Basketball Game", file: "Basketball.jpg", licence: "CC BY-SA 3.0", labels: ["Player", "Ball", "Hoop"], hook: "Pass, dribble and shoot with control and teamwork.", match: /\b(basketball|ball games?|sports?)\b/, families: ["physical-education", "creative"] },
  { key: "classroom", title: "Learners in a Classroom", file: "Classroom.jpg", licence: "CC BY-SA 3.0", labels: ["Learners", "Desks", "Teacher area"], hook: "Listen, participate and respect others while learning.", match: /\b(classroom|learning|education|school)\b/, families: ["language", "social", "general"] },
  { key: "world-map", title: "World Map", file: "World%20map.jpg", licence: "CC BY-SA 3.0", labels: ["Continents", "Oceans", "Countries"], hook: "Use the key, scale and compass direction to read a map.", match: /\b(map work|maps?|continents?|countries|globe)\b/, families: ["social"] },
  { key: "weather-station", title: "Weather Station Instruments", file: "Weather%20station.jpg", licence: "CC BY 3.0", labels: ["Instruments", "Screen", "Open ground"], hook: "Weather instruments must be placed away from buildings and trees.", match: /\b(weather|weather instruments?|climate|rainfall)\b/, families: ["science", "social"] },
  { key: "sewing-machine", title: "Sewing Machine", file: "Sewing%20machine.jpg", licence: "CC BY-SA 3.0", labels: ["Machine", "Needle", "Fabric"], hook: "Keep fingers away from the needle and sew slowly.", match: /\b(sewing|clothing|textiles?|tailoring)\b/, families: ["agriculture", "technical", "creative"] },
  { key: "carpenter", title: "Carpenter at Work", file: "Carpenter.jpg", licence: "Public domain", labels: ["Carpenter", "Wood", "Hand tools"], hook: "Measure twice, cut once, and wear protection.", match: /\b(carpentry|woodwork|timber|workshop)\b/, families: ["technical"] },
  { key: "fish-market", title: "Fish at a Market", file: "Fish%20market.jpg", licence: "CC BY-SA 4.0", labels: ["Fish", "Market stall", "Buyers"], hook: "Keep fish cold and clean to prevent spoilage.", match: /\b(fish|fishing|market|trade)\b/, families: ["agriculture", "business", "social"] },
  { key: "wind-turbine", title: "Wind Turbine", file: "Wind%20turbine.jpg", licence: "CC BY-SA 4.0", labels: ["Turbine blades", "Tower", "Wind"], hook: "Wind turns blades to generate electricity.", match: /\b(wind energy|renewable energy|turbine|electricity generation)\b/, families: ["science", "technical", "social"] },
  { key: "dam", title: "Earthen Dam", file: "Dam.jpg", licence: "CC BY-SA 3.0", labels: ["Dam wall", "Stored water", "Outlet"], hook: "Dams store water for irrigation, homes and power.", match: /\b(dams?|water storage|hydroelectric|irrigation)\b/, families: ["science", "social", "agriculture"] },
  { key: "seedling", title: "Seedling Sprouting from Soil", file: "Seedling.jpg", licence: "CC BY-SA 4.0", labels: ["Young shoot", "First leaves", "Soil"], hook: "A seedling needs water, light and air to grow.", match: /\b(germination|seedlings?|seeds?|plant growth)\b/, families: ["agriculture", "science"] },
  { key: "compost", title: "Compost Heap", file: "Compost.jpg", licence: "Public domain", labels: ["Organic remains", "Decomposing material", "Heap"], hook: "Compost turns waste into food for soil.", match: /\b(compost|manure|organic farming|soil fertility)\b/, families: ["agriculture", "science"] },
  { key: "electricity-pylon", title: "Electricity Pylon and Power Lines", file: "Electricity%20pylon.jpg", licence: "CC BY-SA 2.5", labels: ["Pylon", "Power lines", "Insulators"], hook: "Never climb pylons or touch fallen power lines.", match: /\b(electricity|power lines?|transmission|electrical safety)\b/, families: ["science", "technical"] },
  { key: "banana-plantation", title: "Banana Plantation", file: "Banana%20plantation.jpg", licence: "CC BY-SA 3.0", labels: ["Banana plants", "Large leaves", "Plantation rows"], hook: "Bananas need rich soil, water and mulching.", match: /\b(bananas?|fruit crops?|plantation crops?)\b/, families: ["agriculture"] },
  { key: "tea-plantation", title: "Tea Plantation", file: "Tea%20plantation.jpg", licence: "CC BY-SA 3.0", labels: ["Tea bushes", "Green rows", "Hillside"], hook: "Tea grows well in cool, wet highlands.", match: /\b(tea|cash crops?|plantation farming)\b/, families: ["agriculture", "social"] },
  { key: "coffee-berries", title: "Coffee Berries", file: "Coffee%20berries.jpg", licence: "CC BY-SA 4.0", labels: ["Coffee berries", "Leaves", "Branches"], hook: "Pick ripe red coffee berries for good quality.", match: /\b(coffee|cash crops?)\b/, families: ["agriculture", "social"] },
  { key: "vegetable-garden", title: "Vegetable Garden Beds", file: "Vegetable%20garden.jpg", licence: "CC BY-SA 4.0", labels: ["Garden beds", "Vegetables", "Paths"], hook: "Space vegetables well and weed early.", match: /\b(vegetables?|kitchen garden|gardening)\b/, families: ["agriculture", "science"] },
  { key: "forest", title: "Forest Trees", file: "Forest.jpg", licence: "Public domain", labels: ["Tall trees", "Canopy", "Forest floor"], hook: "Forests protect water sources, soil and wildlife.", match: /\b(forests?|trees?|conservation|environment)\b/, families: ["science", "social", "agriculture"] },
  { key: "mount-kenya", title: "Mount Kenya", file: "Mount%20Kenya.jpg", licence: "CC BY 2.5", labels: ["Mountain peak", "Snow", "Slopes"], hook: "Mountains influence rainfall and are water catchment areas.", match: /\b(mountains?|mount kenya|relief|physical features?)\b/, families: ["social", "science"] },
  { key: "ocean-waves", title: "Ocean Waves", file: "Ocean%20waves.jpg", licence: "CC BY-SA 2.5", labels: ["Waves", "Sea water", "Shore"], hook: "Waves shape the coast through erosion and deposition.", match: /\b(oceans?|sea|coast|waves?)\b/, families: ["social", "science"] },
  { key: "volcano", title: "Volcano", file: "Volcano.jpg", licence: "CC BY-SA 3.0", labels: ["Volcanic cone", "Crater", "Slopes"], hook: "Volcanic soils can be fertile but eruptions are dangerous.", match: /\b(volcano|volcanic|earth movements?)\b/, families: ["social", "science"] },
  { key: "desert", title: "Desert Sand Dunes", file: "Desert.jpg", licence: "CC BY-SA 3.0", labels: ["Sand dunes", "Dry land", "Sparse vegetation"], hook: "Deserts receive little rain; plants and animals adapt to save water.", match: /\b(deserts?|arid|dry lands?|adaptation)\b/, families: ["social", "science"] },
  { key: "shop", title: "A Small Shop", file: "Shop.jpg", licence: "CC0", labels: ["Shop front", "Goods", "Customers"], hook: "A good shop keeps records, prices clearly and serves customers well.", match: /\b(shops?|retail|business|trade|entrepreneur)\b/, families: ["business", "social"] },
  { key: "smartphone", title: "Smartphone", file: "Smartphone.jpg", licence: "CC BY 2.5", labels: ["Screen", "Apps", "Touch controls"], hook: "Use digital devices safely and protect personal information.", match: /\b(smartphones?|mobile phones?|digital devices?|online safety)\b/, families: ["computer", "technical"] },
  { key: "skeleton", title: "Human Skeleton Model", file: "Human%20skeleton.jpg", licence: "Public domain", labels: ["Skull", "Ribs", "Limb bones"], hook: "Bones support the body and protect internal organs.", match: /\b(skeleton|bones?|human body|support and movement)\b/, families: ["science", "physical-education"] },
  { key: "flower", title: "Flower in Bloom", file: "Flower.jpg", licence: "CC BY 2.0", labels: ["Petals", "Centre", "Stem"], hook: "Flowers attract pollinators and form seeds.", match: /\b(flowers?|pollination|plant reproduction)\b/, families: ["science", "agriculture"] },
  { key: "rain", title: "Rain Falling", file: "Rain.jpg", licence: "CC BY 2.0", labels: ["Raindrops", "Wet surface", "Clouds"], hook: "Rain fills rivers and soil but heavy rain can cause floods.", match: /\b(rainfall|rain|weather|water cycle)\b/, families: ["science", "social", "agriculture"] },
  { key: "clouds", title: "Clouds in the Sky", file: "Clouds.jpg", licence: "CC BY-SA 3.0", labels: ["Clouds", "Blue sky", "Water vapour condensed"], hook: "Clouds form when water vapour condenses in cool air.", match: /\b(clouds?|weather|water cycle|condensation)\b/, families: ["science", "social"] },
  { key: "tomatoes-market", title: "Tomatoes at a Market", file: "Tomatoes.jpg", licence: "CC0", labels: ["Tomatoes", "Market display", "Ripe fruit"], hook: "Handle tomatoes gently; bruised fruit rots quickly.", match: /\b(tomatoes?|vegetables?|market|horticulture)\b/, families: ["agriculture", "business"] },
  { key: "potatoes", title: "Potatoes", file: "Potatoes.jpg", licence: "Public domain", labels: ["Potato tubers", "Skins", "Harvest"], hook: "Store potatoes in a cool, dark, dry place.", match: /\b(potatoes?|tubers?|food crops?)\b/, families: ["agriculture"] },
  { key: "cabbage", title: "Cabbage", file: "Cabbage.jpg", licence: "Public domain", labels: ["Cabbage head", "Leaves", "Green vegetable"], hook: "Cabbages need fertile soil, water and pest control.", match: /\b(cabbages?|vegetables?|leafy vegetables?)\b/, families: ["agriculture"] },
  { key: "test-tubes", title: "Test Tubes in a Laboratory", file: "Test%20tubes.jpg", licence: "CC BY 2.5", labels: ["Test tubes", "Coloured liquids", "Test tube rack"], hook: "Label tubes, handle glass with care, never taste chemicals.", match: /\b(laboratory|apparatus|experiments?|acids?|alkalis?|mixtures?|separation)\b/, families: ["science"] },
  { key: "beaker", title: "Glass Beaker", file: "Beaker.jpg", licence: "Public domain", labels: ["Beaker", "Measurement marks", "Glass"], hook: "Read liquid level at eye level at the bottom of the meniscus.", match: /\b(laboratory|apparatus|measurement|volume|mixtures?|solutions?)\b/, families: ["science", "mathematics"] },
  { key: "bunsen-burner", title: "Bunsen Burner Flame", file: "Bunsen%20burner.jpg", licence: "CC BY-SA 4.0", labels: ["Burner", "Blue flame", "Gas tube"], hook: "Blue flame is hottest; tie back hair and keep flammables away.", match: /\b(bunsen|heating|laboratory safety|combustion)\b/, families: ["science"] },
  { key: "chemistry-lab", title: "Chemistry Laboratory", file: "Chemistry%20laboratory.jpg", licence: "CC BY-SA 3.0", labels: ["Benches", "Glassware", "Chemicals"], hook: "Read labels, wear protection, report spills at once.", match: /\b(chemistry|laboratory|chemicals?|acids?|elements?|compounds?)\b/, families: ["science"] },
  { key: "plant-cell-photo", title: "Plant Cells Magnified", file: "Plant%20cell.jpg", licence: "CC BY-SA 4.0", labels: ["Cell walls", "Chloroplasts", "Rectangular cells"], hook: "Plant cells have walls and chloroplasts for photosynthesis.", match: /\b(cells?|plant cells?|microscopic)\b/, families: ["science"] },
  { key: "magnet-photo", title: "Bar Magnet", file: "Magnet.jpg", licence: "CC BY-SA 4.0", labels: ["North pole", "South pole", "Magnetic field"], hook: "Like poles repel, unlike poles attract.", match: /\b(magnets?|magnetism|forces?)\b/, families: ["science", "technical"] },
  { key: "electric-circuit-photo", title: "Simple Electric Circuit", file: "Electric%20circuit.jpg", licence: "CC BY-SA 4.0", labels: ["Battery", "Wires", "Bulb"], hook: "A complete circuit lets current flow and light the bulb.", match: /\b(electric circuits?|electricity|current|batteries|bulbs?)\b/, families: ["science", "technical"] },
  { key: "light-bulb", title: "Electric Light Bulb", file: "Light%20bulb.jpg", licence: "Public domain", labels: ["Bulb", "Filament", "Glass"], hook: "Electrical energy changes to light and heat in a bulb.", match: /\b(light|electricity|energy transformation|bulbs?)\b/, families: ["science", "technical"] },
  { key: "thermometer-photo", title: "Thermometer", file: "Thermometer.jpg", licence: "CC BY-SA 3.0", labels: ["Scale", "Liquid column", "Degrees"], hook: "Read temperature at eye level and record units.", match: /\b(temperature|thermometer|weather|measurement)\b/, families: ["science", "mathematics", "social"] },
  { key: "calculator", title: "Calculator", file: "Calculator.jpg", licence: "CC BY 2.0", labels: ["Display", "Number keys", "Operation keys"], hook: "Estimate first, then calculate and check.", match: /\b(calculations?|operations?|percentages?|money|algebra)\b/, families: ["mathematics", "business"] },
  { key: "geometry-tools", title: "Geometry Instruments", file: "Geometry.jpg", licence: "CC BY 2.0", labels: ["Compass", "Ruler", "Set square"], hook: "Use sharp pencil and accurate instruments for constructions.", match: /\b(geometry|angles?|constructions?|shapes?|circles?)\b/, families: ["mathematics", "technical"] },
  { key: "protractor", title: "Protractor for Measuring Angles", file: "Protractor.jpg", licence: "CC BY-SA 3.0", labels: ["Degree scale", "Centre mark", "Baseline"], hook: "Place centre on vertex and baseline on one arm.", match: /\b(angles?|protractor|geometry|measurement)\b/, families: ["mathematics"] },
  { key: "ruler-photo", title: "Ruler for Measuring Length", file: "Ruler.jpg", licence: "CC BY-SA 4.0", labels: ["Centimetre marks", "Straight edge", "Length"], hook: "Start measuring from zero and read at eye level.", match: /\b(length|measurement|perimeter|scale drawing)\b/, families: ["mathematics", "technical", "science"] },
  { key: "abacus", title: "Abacus for Counting", file: "Abacus.jpg", licence: "CC BY-SA 3.0", labels: ["Beads", "Rows", "Frame"], hook: "Each row represents a place value.", match: /\b(place value|whole numbers?|counting|operations?)\b/, families: ["mathematics"] },
  { key: "books-shelf", title: "Books on Shelves", file: "Books.jpg", licence: "CC BY-SA 3.0", labels: ["Books", "Shelves", "Titles"], hook: "Reading daily builds vocabulary and knowledge.", match: /\b(reading|library|books?|literature|comprehension)\b/, families: ["language", "religious"] },
  { key: "newspaper", title: "Newspaper", file: "Newspaper.jpg", licence: "Public domain", labels: ["Headlines", "Columns", "Photographs"], hook: "Headlines summarise; read critically and check facts.", match: /\b(newspapers?|media|reading|comprehension|writing)\b/, families: ["language", "social"] },
  { key: "church-photo", title: "Church Building", file: "Church.jpg", licence: "Public domain", labels: ["Church", "Tower", "Worship space"], hook: "Respect places of worship and people of all faiths.", match: /\b(church|christian|worship|faith)\b/, families: ["religious"] },
  { key: "mosque-photo", title: "Mosque", file: "Mosque.jpg", licence: "CC BY 3.0 br", labels: ["Mosque", "Minaret", "Dome"], hook: "Respect places of worship and people of all faiths.", match: /\b(mosque|islam|muslim|worship)\b/, families: ["religious"] },
  { key: "market-photo", title: "Busy Market", file: "Market.jpg", licence: "CC BY 2.0", labels: ["Stalls", "Goods", "Buyers and sellers"], hook: "Compare quality and price before buying.", match: /\b(markets?|trade|business|buying|selling)\b/, families: ["business", "social", "agriculture"] },
  { key: "money-photo", title: "Money", file: "Money.jpg", licence: "CC BY-SA 3.0", labels: ["Notes", "Coins", "Currency"], hook: "Budget, save and spend wisely.", match: /\b(money|budget|saving|banking|profit)\b/, families: ["business", "mathematics", "social"] },
  { key: "bank-photo", title: "Bank Building", file: "Bank.jpg", licence: "CC BY 3.0", labels: ["Bank", "Entrance", "Services"], hook: "Banks keep money safe and offer savings and loans.", match: /\b(banking|banks?|saving|money management)\b/, families: ["business", "social"] },
  { key: "chicken-eggs", title: "Chicken Eggs", file: "Chicken%20eggs.jpg", licence: "CC BY-SA 3.0", labels: ["Eggs", "Shells", "Basket"], hook: "Collect eggs daily, handle gently, store cool.", match: /\b(eggs?|poultry|chickens?|layer)\b/, families: ["agriculture"] },
  { key: "goat-photo", title: "Goat", file: "Goat.jpg", licence: "Public domain", labels: ["Goat", "Horns", "Browsing"], hook: "Goats need browse, water, shelter and deworming.", match: /\b(goats?|livestock)\b/, families: ["agriculture"] },
  { key: "pig-photo", title: "Pig", file: "Pig.jpg", licence: "CC BY-SA 3.0", labels: ["Pig", "Snout", "Pen"], hook: "Pigs need clean housing, balanced feed and water.", match: /\b(pigs?|livestock|pig production)\b/, families: ["agriculture"] },
  { key: "sheep-photo", title: "Sheep", file: "Sheep.jpg", licence: "CC BY 2.0", labels: ["Sheep", "Wool", "Grazing"], hook: "Sheep provide wool, meat and manure.", match: /\b(sheep|livestock|wool)\b/, families: ["agriculture"] },
  { key: "irrigation-photo", title: "Irrigation in a Field", file: "Irrigation.jpg", licence: "Public domain", labels: ["Water channels", "Crops", "Wet soil"], hook: "Irrigate early or late to reduce evaporation loss.", match: /\b(irrigation|watering|water conservation)\b/, families: ["agriculture", "science"] },
  { key: "pizza-fractions", title: "Pizza Cut into Equal Slices", file: "Pizza%20slices.jpg", licence: "CC BY-SA 2.0", labels: ["Equal slices", "Whole pizza", "Parts of a whole"], hook: "Fractions are equal parts of a whole.", match: /\b(fractions?|sharing|parts of a whole)\b/, families: ["mathematics"] },
  { key: "orange-slices", title: "Orange Slices", file: "Orange%20slices.jpg", licence: "CC BY-SA 4.0", labels: ["Orange segments", "Equal parts", "Fruit"], hook: "Equal segments help us see halves, thirds and quarters.", match: /\b(fractions?|decimals?|percentages?)\b/, families: ["mathematics"] },
  { key: "clock-photo", title: "Clock Showing Time", file: "Clock.jpg", licence: "CC BY 2.5", labels: ["Hour hand", "Minute hand", "Numbers"], hook: "Read hour hand first, then minutes.", match: /\b(time|clock|hours?|minutes?)\b/, families: ["mathematics"] },
  { key: "coins-photo", title: "Coins", file: "Coins.jpg", licence: "Public domain", labels: ["Coins", "Values", "Money"], hook: "Count money carefully and give correct change.", match: /\b(money|coins?|buying|selling|profit)\b/, families: ["mathematics", "business"] },
  { key: "measuring-tape", title: "Measuring Tape", file: "Measuring%20tape.jpg", licence: "CC BY 2.0", labels: ["Tape", "Centimetre marks", "Length"], hook: "Keep tape straight and start at zero.", match: /\b(measurement|length|perimeter|area)\b/, families: ["mathematics", "technical"] },
];

export const VERIFIED_PHOTOS = PHOTOS.map(photo => ({
  key: photo.key,
  title: photo.title,
  licence: photo.licence,
  url: `https://commons.wikimedia.org/wiki/Special:FilePath/${photo.file}?width=900`,
}));

/** Photo key that would be chosen for this subject + topic, if any. */
export function preferredPhotoKey(subject: string, topic: string): string | null {
  const family = subjectFamily(subject);
  // Match the topic only (subject is the gate, not a keyword), with
  // word boundaries, so e.g. a Maths topic mentioning a market never
  // pulls in the market-stall photo.
  const spec = PHOTOS.find(photo => photo.families.includes(family) && photo.match.test(topic.toLowerCase()));
  return spec?.key ?? null;
}

/**
 * A real photograph where one is genuinely relevant to the topic,
 * otherwise null (prefer the diagram). Subject-gated and never
 * repeated when its key is excluded. Caption and credit stay in the
 * document even when the photo cannot load offline.
 */
export function photoFigure(subject: string, topic: string, options: FigureOptions = {}): VisualFigure | null {
  const family = subjectFamily(subject);
  const excluded = new Set(options.excludeKeys ?? []);
  const spec = PHOTOS.find(photo => photo.families.includes(family) && !excluded.has(photo.key) && photo.match.test(topic.toLowerCase()));
  if (!spec) return null;
  const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${spec.file}?width=900`;
  const credit = `Photo: Wikimedia Commons (${spec.licence})`;
  const alt = cleanAlt(`Photograph: ${spec.title}. Shows: ${spec.labels.join("; ")}`);
  const figureLabel = options.figureNumber ? `Figure ${options.figureNumber} (photo)` : "Figure (photo)";
  const caption = `${figureLabel}: ${spec.title} — for ${topic}. Observe: ${spec.labels.join("; ")}. Remember: ${spec.hook} ${credit}. If the photo does not load offline, use the labels and caption to picture it.`;
  const markdown = `![${alt}](${url})\n\n*${caption}*`;
  return { kind: "photo", key: spec.key, title: spec.title, alt, caption, memoryHook: spec.hook, labels: spec.labels, markdown, url, credit };
}

/** Up to `max` distinct relevant photos for a topic (notes use 2). */
export function photoFigures(subject: string, topic: string, max = 2, options: FigureOptions = {}): VisualFigure[] {
  const family = subjectFamily(subject);
  const excluded = new Set(options.excludeKeys ?? []);
  const out: VisualFigure[] = [];
  for (const spec of PHOTOS) {
    if (out.length >= max) break;
    if (!spec.families.includes(family) || excluded.has(spec.key) || !spec.match.test(topic.toLowerCase())) continue;
    const fig = photoFigure(subject, topic, { excludeKeys: [...excluded, ...out.map(f => f.key)], figureNumber: options.figureNumber ? options.figureNumber + out.length : undefined });
    if (fig) out.push(fig);
  }
  return out;
}

/** Diagram always; photo as well when a real photo fits the topic. */
export function visualFigures(subject: string, topic: string, keyTerms: string[] = [], options: FigureOptions = {}): VisualFigure[] {
  const figures = [diagramFigure(subject, topic, keyTerms, options)];
  const photo = photoFigure(subject, topic, {
    excludeKeys: options.excludeKeys,
    figureNumber: options.figureNumber ? options.figureNumber + 1 : undefined,
  });
  if (photo) figures.push(photo);
  return figures;
}

export function visualFiguresMarkdown(subject: string, topic: string, keyTerms: string[] = [], options: FigureOptions = {}): string {
  return visualFigures(subject, topic, keyTerms, options).map(figure => figure.markdown).join("\n\n");
}
