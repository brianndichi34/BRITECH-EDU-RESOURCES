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
    labels: ["Triangle: 3 sides", "Square: 4 equal sides", "Circle: curved edge", "Rectangle: opposite sides equal"],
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
      + text(300, 372, "Length = 10 cm", 29, "#15803d") + text(110, 372, "Start at 0", 23, "#be123c"),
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
      + text(260, 118, "N", 34, "#b91c1c") + text(408, 266, "E", 32, "#b45309")
      + text(260, 415, "S", 32, "#0369a1") + text(112, 266, "W", 32, "#15803d")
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
    labels: ["Use the right tool", "Wear protection", "Keep tools tidy", "Ask an adult"],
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

function diagramKey(subject: string, topic: string): string {
  const s = subject.toLowerCase();
  const t = topic.toLowerCase();
  const both = `${s} ${t}`;
  if (/fraction|decimal|percent|ratio|proportion/.test(t)) return "fractions";
  if (/number line|integer|negative|whole number|place value|number/.test(t) && /math/.test(both)) return "number-line";
  if (/geometry|shape|angle|triangle|circle|perimeter|area|volume|polygon/.test(t)) return "geometry";
  if (/graph|coordinate|algebra|equation|function|gradient|statistics|data handling/.test(t)) return "graph-axes";
  if (/measure|length|mass|capacity|time|money/.test(t) && /math/.test(both)) return "measurement";
  if (/water cycle|rain|evaporation|condensation|weather/.test(t)) return "water-cycle";
  if (/cell|microscop/.test(t)) return "cell";
  if (/human body|digest|respirat|circulat|skeleton|organ|health|nutrition.*body/.test(t)) return "human-body";
  if (/food chain|food web|ecolog|ecosystem|habitat|environment|living thing/.test(t)) return "food-chain";
  if (/plant|photosynthesis|germination|seed|leaf|flower|crop/.test(t) && !/agriculture/.test(s)) return "plant";
  if (/electric|circuit|current|voltage|magnet/.test(t)) return "circuit";
  if (/map|compass|direction|scale|county|continent|earth|globe/.test(t)) return "map-compass";
  if (/river|relief|mountain|valley|lake|physical feature|landform/.test(t)) return "river-relief";
  if (/sentence|grammar|verb|noun|adjective|punctuat|tense|mofolojia|sentensi/.test(t)) return "sentence";
  if (/story|composition|narrative|plot|reading|comprehension|insha|hadithi/.test(t)) return "story-mountain";
  if (/history|timeline|independence|colonial|ancient|past/.test(both)) return "timeline";
  if (/business|trade|market|profit|entrepreneur|money|finance|accounting/.test(both)) return "business-cycle";
  if (/colour|color|paint|art|design/.test(both)) return "colour-wheel";
  if (/physical education|sports|athletics|games|warm|fitness|recreation/.test(both)) return "pe-warmup";
  if (/computer|ict|digital|software|hardware|internet/.test(both)) return "computer-parts";
  if (/pre-technical|woodwork|metal|building|workshop|tool|safety/.test(both)) return "tools-safety";
  if (/agriculture|farming|crop|livestock|poultry|soil|garden/.test(both)) return "agriculture-cycle";
  if (/math/.test(s)) return "number-line";
  if (/science|biology|chemistry|physics/.test(s)) return "science-investigation";
  if (/english|kiswahili|language|literature|fasihi/.test(s)) return "sentence";
  if (/social|geography|environmental|citizenship|community/.test(s)) return "map-compass";
  if (/creative|music|dance|theatre|film|arts/.test(s)) return "colour-wheel";
  if (/religious/.test(s)) return "timeline";
  return "concept-map";
}

/** Coloured, labelled diagram for a subject + topic, as markdown. */
export function diagramFigure(subject: string, topic: string, keyTerms: string[] = []): VisualFigure {
  const key = diagramKey(subject, topic);
  const spec = DIAGRAMS[key](topic, keyTerms);
  const svg = svgDocument(spec.title, spec.body);
  const alt = cleanAlt(`Coloured labelled diagram: ${spec.title}. Labels: ${spec.labels.join("; ")}`);
  const caption = `Figure: ${spec.title} — labels: ${spec.labels.join("; ")}. Remember: ${spec.hook}`;
  // Parentheses must be encoded too, or they would end the markdown
  // image destination early and break the figure.
  const encoded = encodeURIComponent(svg).replace(/\(/g, "%28").replace(/\)/g, "%29");
  const markdown = `![${alt}](data:image/svg+xml;charset=utf-8,${encoded})\n\n*${caption}*`;
  return { kind: "diagram", key, title: spec.title, alt, caption, memoryHook: spec.hook, labels: spec.labels, markdown, svg };
}

/* ---------------- Real photographs (Wikimedia Commons) ------------- */
/* Verified 2026-12-22 via Commons API (licence) + HEAD 200 image/jpeg
 * on each Special:FilePath URL below. */

type PhotoSpec = { key: string; title: string; file: string; licence: string; labels: string[]; hook: string; match: RegExp };

const PHOTOS: PhotoSpec[] = [
  { key: "maize-farm", title: "Maize and Beans Growing on a Farm", file: "Maize%20and%20beans%20farm.jpg", licence: "CC BY-SA 4.0", labels: ["Maize plants", "Bean plants between rows", "Green leaves"], hook: "Maize and beans grow well together — beans add nitrogen to the soil.", match: /maize|crop|planting|farm|intercrop/ },
  { key: "dairy-cows", title: "Dairy Cows Grazing on Pasture", file: "Dairy%20cows%20on%20pasture%20in%20Ireland.jpg", licence: "CC BY-SA 2.0", labels: ["Dairy cows", "Green pasture", "Grazing"], hook: "Good pasture and clean water help cows produce more milk.", match: /cow|cattle|dairy|livestock|pasture|milk/ },
  { key: "chickens", title: "Chickens and Roosters on a Farm", file: "Farm%20Chickens%20and%20Roosters.jpg", licence: "CC BY-SA 4.0", labels: ["Hens", "Rooster", "Free-range yard"], hook: "Poultry need clean water, feed, shelter and protection from predators.", match: /chicken|poultry|hen|egg production/ },
  { key: "microscope", title: "A Microscope for Looking at Tiny Things", file: "Microscope%20MET%20DP108688.jpg", licence: "CC0", labels: ["Eyepiece", "Objective lens", "Stage", "Light source"], hook: "A microscope makes tiny cells big enough to see and draw.", match: /microscop|cell|laboratory|specimen/ },
  { key: "globe", title: "A Globe: Model of the Earth", file: "Globe%20of%20Earth%2C%20signed%20J%20Blaen%2C%201602%2C%20City%20of%20Prague%20Museum%2C%20200489.jpg", licence: "CC BY-SA 4.0", labels: ["Continents", "Oceans", "Sphere shape of Earth"], hook: "A globe is a small model of the round Earth.", match: /globe|earth|continent|map|ocean|planet/ },
  { key: "computer", title: "Desktop Computer with Monitor and Keyboard", file: "RGB%20desktop%20computer%20setup%20with%20keyboard%20and%20monitor.jpg", licence: "CC0", labels: ["Monitor", "Keyboard", "System unit"], hook: "Screen shows, keyboard types, mouse points, CPU thinks.", match: /computer|ict|digital device|keyboard|internet/ },
  { key: "running-track", title: "Learners Running on an Athletics Track", file: "Children%20running%20on%20the%20running%20track%20of%20the%20Baozhong%20Junior%20High%20School%2020130311.jpg", licence: "CC BY 2.0", labels: ["Running track", "Athletes", "Lanes"], hook: "Warm up first, run in your lane, cool down after.", match: /athletics|running|sport|physical education|race|fitness/ },
  { key: "market-stall", title: "Vegetables for Sale at a Market Stall", file: "Vegetables%20on%20a%20market%20stall%20in%20Lannion.jpg", licence: "CC0", labels: ["Vegetables", "Market stall", "Goods for sale"], hook: "Traders buy stock, display it well and sell at a profit.", match: /market|trade|business|selling|goods|shop/ },
  { key: "waterfall", title: "A Waterfall: River Flowing over Rock", file: "Phu%20Sang%20Waterfall%2001.jpg", licence: "CC BY-SA 3.0", labels: ["Falling water", "Rocks", "Pool below"], hook: "Water flows downhill and can wear away rock over time.", match: /waterfall|river|water source|erosion/ },
  { key: "school-garden", title: "Learners Tending a School Garden", file: "Students%20at%20Drouin%20State%20School%2C%20Victoria%20tend%20the%20school%27s%20garden%20%286173542563%29.jpg", licence: "No restrictions", labels: ["Learners", "Garden beds", "Vegetables"], hook: "A school garden teaches care, patience and healthy eating.", match: /garden|vegetable|kitchen garden|school farm/ },
  { key: "workshop-tools", title: "Hand Tools in a Workshop", file: "Old%20tools%20on%20personal%20workshop%20wall%203.jpg", licence: "CC0", labels: ["Hand tools", "Tool wall", "Tidy storage"], hook: "Right tool, protection on, tidy bench, adult nearby.", match: /tool|workshop|woodwork|metalwork|carpentry/ },
  { key: "reading-corner", title: "Children Reading in a Library Corner", file: "Children%27s%20Reading%20Corner%201%20at%20Busesa%20Community%20Library%2C%20Busesa%2C%20Bugweri%20District.jpg", licence: "CC BY-SA 4.0", labels: ["Learners reading", "Books", "Library corner"], hook: "Reading every day builds vocabulary and imagination.", match: /reading|library|book|story|literature|kusoma/ },
];

export const VERIFIED_PHOTOS = PHOTOS.map(photo => ({
  key: photo.key,
  title: photo.title,
  licence: photo.licence,
  url: `https://commons.wikimedia.org/wiki/Special:FilePath/${photo.file}?width=900`,
}));

/**
 * A real photograph where one is genuinely relevant to the topic,
 * otherwise null (prefer the diagram). Caption and credit stay in the
 * document even when the photo cannot load offline.
 */
export function photoFigure(subject: string, topic: string): VisualFigure | null {
  const haystack = `${subject} ${topic}`.toLowerCase();
  const spec = PHOTOS.find(photo => photo.match.test(haystack));
  if (!spec) return null;
  const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${spec.file}?width=900`;
  const credit = `Photo: Wikimedia Commons (${spec.licence})`;
  const alt = cleanAlt(`Photograph: ${spec.title}. Shows: ${spec.labels.join("; ")}`);
  const caption = `Figure (photo): ${spec.title} — observe: ${spec.labels.join("; ")}. Remember: ${spec.hook} ${credit}. If the photo does not load offline, use the labels and caption to picture it.`;
  const markdown = `![${alt}](${url})\n\n*${caption}*`;
  return { kind: "photo", key: spec.key, title: spec.title, alt, caption, memoryHook: spec.hook, labels: spec.labels, markdown, url, credit };
}

/** Diagram always; photo as well when a real photo fits the topic. */
export function visualFigures(subject: string, topic: string, keyTerms: string[] = []): VisualFigure[] {
  const figures = [diagramFigure(subject, topic, keyTerms)];
  const photo = photoFigure(subject, topic);
  if (photo) figures.push(photo);
  return figures;
}

export function visualFiguresMarkdown(subject: string, topic: string, keyTerms: string[] = []): string {
  return visualFigures(subject, topic, keyTerms).map(figure => figure.markdown).join("\n\n");
}
