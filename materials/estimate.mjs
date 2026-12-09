const IN = 25.4;
const W = 48 * IN, H = 96 * IN, KERF = 3, EPS = 1e-7;
export const MATERIALS = ["18 mm Ply", "6 mm Ply", "Inner Laminate", "Outer Laminate"];
export const TYPES = {
  wardrobe: ["Wardrobe / tall storage", 22],
  loft: ["Loft cabinet", 12],
  profile: ["Glass / profile cabinet", 13],
  cabinet: ["Hinged cabinet with shelf", 22],
  pullout: ["Bottle pull-out", 22],
  sink: ["Under-sink base", 22],
  tandem: ["Tandem drawer cabinet", 22],
  partition: ["Solid two-sided partition", 12],
  tv: ["TV cabinet", 16],
  fronts: ["Shutters only", 22],
};
const wardrobeSplits = ["12","24","36","32 16","40 20","36 36","36 36 12","40 40 16","36 36 36",
  "40 40 40","37.7 37.7 37.7 18.9","36 36 36 36","39 39 39 39","37.3 37.3 37.3 37.3 18.8",
  "40 40 40 40 20","38.4 38.4 38.4 38.4 38.4","37.1 37.1 37.1 37.1 37.1 18.5",
  "39.3 39.3 39.3 39.3 39.2 19.6","38 38 38 38 38 38","40 40 40 40 40 40"].map(x => x.split(" ").map(Number));
export const OPTIONS = [
  "Sheet stock 4 × 8 ft; 3 mm cut width. Tall parts require the full 8 ft sheet length.",
  "Tall units split into an 8 ft lower section and an upper section as required.",
  "Profile cabinets use glass fronts. Under-sink base has an open back.",
  "Tandem units include three estimated drawer bottoms and backs.",
  "The solid partition has 18 mm faces and outer laminate on both sides.",
  "Room subtotals share suitable offcuts within that room. Project totals sum room subtotals.",
  "Units with an unconfirmed room stay separate until assigned to a room.",
  "Check dimensions, end finishes, grain, trim allowance and hardware before ordering.",
];

export function classify(name, notes = "") {
  const s = name.toUpperCase();
  let room = "Room to confirm";
  if (/\b(?:MBR|MASTER BEDROOM)\b/.test(s)) room = "Master Bedroom";
  else if (/\b(?:CBR|CHILD(?:REN'?S)? BEDROOM)\b/.test(s)) room = "Children’s Bedroom";
  else if (/\b(?:GBR|GUEST BEDROOM)\b/.test(s)) room = "Guest Bedroom";
  else if (/\bKITCHEN\b/.test(s) || /\bK\.?\s*BOX\b/i.test(notes)
     || /\b(?:BOTTLE|TAND[EO]M|SINK)\b/.test(s)) room = "Kitchen";
  let type = "cabinet";
  if (/\bLOFT\b/.test(s)) type = "loft";
  else if (/\bPARTITION\b/.test(s)) type = "partition";
  else if (/\bTV\b/.test(s)) type = "tv";
  else if (/\bWARDROBE\b|\bSTORAGE\b/.test(s) && room !== "Kitchen") type = "wardrobe";
  else if (/\bPROFILE\b/i.test(notes + " " + s)) type = "profile";
  else if (/\bBOTTLE\b/.test(s)) type = "pullout";
  else if (/\bSINK\b/.test(s)) type = "sink";
  else if (/\bTAND[EO]M\b/.test(s)) type = "tandem";
  return { room, type, depth: TYPES[type][1], ends: 2 };
}

const sizePattern = /(\d+(?:\.\d+)?)\s*(?:'|′|ft\.?)?\s*(?:\*|×|[xX])\s*(\d+(?:\.\d+)?)\s*(?:'|′|ft\.?)/i;

export function quotationRows(lines) {
  const rows = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\s+/g, " ").trim();
    const entry = /^(\d+)\s*[.)]?\s+(.+)$/.exec(line);
    const size = sizePattern.exec(line);
    if (!entry || !size || size.index <= entry[1].length) continue;
    const name = line.slice(entry.index + entry[0].length - entry[2].length, size.index).trim();
    const width = Number(size[1]), height = Number(size[2]);
    if (!name || !width || !height) continue;
    const following = (lines[i + 1] || "").trim();
    const notes = /^(?:K\.?\s*Box|Box|F\.?\s*Profile)\b/i.test(following) ? following : "";
    rows.push({ ref: Number(entry[1]), name, width, height, ...classify(name, notes) });
  }
  return rows;
}

function modules(width, type) {
  const inches = width * 12;
  if (["wardrobe","tv"].includes(type) && Number.isInteger(width) && wardrobeSplits[width - 1]) {
    return wardrobeSplits[width - 1];
  }
  const limit = type === "partition" ? 36 : type === "profile" ? 24 : 40;
  const count = Math.ceil(inches / limit);
  return Array(count).fill(inches / count);
}

function cabinet(bom, widths, height, depth, config) {
  const [ply, backPly, inner, outer] = bom;
  const { type, ends, upper } = config;
  const hasBack = type !== "sink";
  const hasShelf = type === "cabinet" || type === "profile";
  const drawers = type === "tandem" ? 3 : 0;
  const d = depth * IN - (type === "partition" ? 36 : 18 + (hasBack ? 6 : 0));
  const h = height * IN;
  const add = (material, w, l, rotate = true) => material.push({ w, h: l, rotate });
  if (type !== "fronts") for (let i = 0; i < ends; i++) add(outer, d, h, false);
  for (const width of widths) {
    const w = width * IN, inside = w - 36;
    if (type === "partition") {
      const cavity = depth * IN - 36;
      for (let face = 0; face < 2; face++) {
        add(ply, cavity, h, false); add(ply, inside, cavity);
        add(ply, w, h, false); add(outer, w, h, false);
      }
      continue;
    }
    if (type !== "fronts") {
      for (const material of [ply, inner]) {
        for (let i = 0; i < 2; i++) add(material, d, h, false);
        for (let i = 0; i < 2 + Number(hasShelf); i++) add(material, inside, d);
      }
      if (hasBack) {
        add(backPly, w, h, false); add(inner, w, h, false);
      }
    }
    if (type === "profile") continue;
    const doors = drawers || upper || type === "loft" ? 1 : Math.ceil(width / 20);
    const faceW = (w - 2 * (doors + 1)) / doors;
    const faceH = drawers ? (h - 2 * (drawers + 1)) / drawers : h - 4;
    for (let i = 0; i < (drawers || doors); i++) {
      add(ply, faceW - 2.6, faceH - 2.6, false);
      add(inner, faceW, faceH, false); add(outer, faceW, faceH, false);
      if (drawers) for (const material of [ply, inner]) {
        add(material, inside - 46, d - 50);
        add(material, inside - 46, 120);
      }
    }
  }
}

export function panelsFor(row) {
  const { width, height, depth, ends, type } = row;
  if (!(type in TYPES)) throw Error("Select a construction type.");
  if (!Number.isFinite(width) || width < 0.5 || width > 30
      || !Number.isFinite(height) || height < 0.25 || height > 16
      || !Number.isFinite(depth) || depth < 4 || depth > 36
      || ![0, 1, 2].includes(ends)) throw Error("Check dimensions: width 0.5–30 ft, height 0.25–16 ft, depth 4–36 in, ends 0–2.");
  const bom = MATERIALS.map(() => []);
  const widths = modules(width, type);
  for (let remaining = height * 12; remaining > EPS; remaining -= 96) {
    cabinet(bom, widths, Math.min(remaining, 96), depth, { type, ends, upper: remaining < height * 12 });
  }
  if (bom.flat().some(p => p.w <= 0 || p.h <= 0)) throw Error("A panel is too small for the selected construction.");
  return bom;
}

const right = a => a.x + a.w;
const bottom = a => a.y + a.h;
const rect = (x,y,w,h) => ({x,y,w,h});
const contains = (a,b) => a.x >= b.x - EPS && a.y >= b.y - EPS &&
  right(a) <= right(b) + EPS && bottom(a) <= bottom(b) + EPS;

function cut(a,b) {
  if (b.x >= right(a) - EPS || a.x >= right(b) - EPS ||
      b.y >= bottom(a) - EPS || a.y >= bottom(b) - EPS) return [a];
  return [rect(a.x,a.y,b.x-a.x,a.h), rect(right(b),a.y,right(a)-right(b),a.h),
    rect(a.x,a.y,a.w,b.y-a.y), rect(a.x,bottom(b),a.w,bottom(a)-bottom(b))]
    .filter(r => r.w > EPS && r.h > EPS);
}

function runPacking(parts, mode) {
  const sheets = [];
  const stock = rect(0,0,W+KERF,H+KERF);
  for (const p of parts) {
    const choices = p.rotate && p.w !== p.h ? [[p.w,p.h], [p.h,p.w]] : [[p.w,p.h]];
    let best;
    for (const [index, spaces] of sheets.entries()) for (const a of spaces) {
      for (const [w,h] of choices) {
        const dx = a.w-w-KERF, dy = a.h-h-KERF;
        if (Math.min(dx,dy) < -EPS) continue;
        const primary = [Math.min(dx,dy), a.w*a.h-(w+KERF)*(h+KERF), dx, dy][mode];
        const secondary = [Math.max(dx,dy), Math.min(dx,dy), dy, dx][mode];
        if (!best || primary < best.primary-EPS ||
            Math.abs(primary-best.primary) < EPS && secondary < best.secondary-EPS) {
          best = { index, primary, secondary, piece: rect(a.x,a.y,w+KERF,h+KERF) };
        }
      }
    }
    if (!best) {
      const valid = choices.find(([w,h]) => contains(rect(0,0,w+KERF,h+KERF), stock));
      if (!valid) throw Error("A panel does not fit on 4 × 8 ft stock. Revise its construction or depth.");
      best = { index: sheets.length, piece: rect(0,0,valid[0]+KERF,valid[1]+KERF) };
      sheets.push([stock]);
    }
    const fragments = sheets[best.index].flatMap(a => cut(a,best.piece));
    sheets[best.index] = fragments.filter((a,i) => !fragments.some((b,j) =>
      i !== j && contains(a,b) && (j < i || !contains(b,a))));
  }
  return sheets.length;
}

function sheetCount(parts) {
  if (!parts.length) return 0;
  let seed = 42;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32);
  const low = Math.ceil(parts.reduce((s,p) => s+(p.w+KERF)*(p.h+KERF),0)/((W+KERF)*(H+KERF))-EPS);
  let best = Infinity;
  for (let i = 0; i < 92 && best > low; i++) {
    const ordered = parts.map(p => ({...p, weight:p.w*p.h*(i < 4 ? 1 : .76 + .48*random())}))
      .sort((a,b) => Number(b.h >= 2350)-Number(a.h >= 2350) || b.weight-a.weight);
    best = Math.min(best, runPacking(ordered, i % 4));
  }
  return best;
}

function count(bom) { return bom.map(sheetCount); }

export function estimate(rows) {
  const rooms = new Map(), errors = [];
  rows.forEach((row, index) => {
    try {
      if (!row.name.trim()) throw Error("Enter the unit name.");
      if (!row.room.trim()) throw Error("Enter the room name.");
      const bom = panelsFor(row);
      const counts = count(bom);
      const room = row.room.trim();
      const unassigned = room.toLowerCase() === "room to confirm";
      const key = unassigned ? index : room;
      if (!rooms.has(key)) rooms.set(key, { name: unassigned ? `${room} · ${row.name.trim()}` : room,
        lines: [], parts: MATERIALS.map(() => []) });
      const group = rooms.get(key);
      group.lines.push({ ...row, counts });
      bom.forEach((parts, i) => group.parts[i].push(...parts));
    } catch (error) {
      errors.push({ index, message: error.message });
    }
  });
  const groups = [...rooms.values()].map(({name,lines,parts}) => ({name,lines,counts:count(parts)}));
  const totals = MATERIALS.map((_,i) => groups.reduce((sum, group) => sum + group.counts[i], 0));
  return { groups, totals, errors };
}
