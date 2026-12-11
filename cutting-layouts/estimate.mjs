const IN = 25.4;
const W = 48 * IN, H = 96 * IN, KERF = 3, EPS = 1e-7;
export const STOCK = Object.freeze({ width: W, height: H, kerf: KERF, edgeTrim: 0 });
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
  internal: ["Internal panels only", 22],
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
  "Whole-sheet lamination comes before cutting. Each plywood sheet has one finish per face.",
  "Only compatible thickness, part category, and approved face finishes share a plywood sheet.",
  "Carcass, shutters and specified internal parts have separate 18 mm sheet totals.",
  "One full laminate sheet is counted for each plywood face with a laminate finish.",
  "For a face marked bare, confirm if a backing or balancing layer is required before pressing.",
  "Project totals reflect the cutting layouts. Room subtotals show standalone estimates when sheets are shared.",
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

const number = "\\d+(?:\\.\\d+)?";
const foot = "(?:'|′|ft\\.?|feet|foot)";
const inch = '(?:"|″|in\\.?|inches|inch)';
const unit = "(?:" + foot + "|" + inch + "|mm|cm|m)";
const measurement = "(?:" + number + "\\s*" + foot + "\\s*[- ]?\\s*" +
  number + "\\s*" + inch + "|" + number + "(?:\\s*" + unit + ")?)";
const times = "\\s*[*×xX]\\s*";
const sizePattern = new RegExp("(?<![\\w.])(" + measurement + ")" + times +
  "(" + measurement + ")(?:" + times + "(" + measurement + "))?(?![\\w.])", "i");
const valuePattern = new RegExp("^(" + number + ")\\s*(" + unit + ")?$", "i");
const mixedPattern = new RegExp("^(" + number + ")\\s*" + foot +
  "\\s*[- ]?\\s*(" + number + ")\\s*" + inch + "$", "i");
const namedMeasure = (label) => new RegExp("\\b(?:" + label + ")\\s*[:=]\\s*(" + measurement + ")", "i");
const labelledWidth = namedMeasure("width|w"), labelledHeight = namedMeasure("height|h");
const labelledDepth = namedMeasure("depth|d");
const cabinetWord = /\b(?:wardrobes?|cabinets?|lofts?|storage|shutters?|partitions?|vanity|crockery|sideboard|console|pull[ -]?out|tand[eo]m|sink|(?:tv|wall|base|shoe|dressing|display|pooja)\s+unit|study table|window seat(?:ing)?)\b/i;
const summaryLine = /^(?:grand total|sub[\s-]?total|total\b|gst\b|tax\b|discount\b|round off|quotation|notes?\b|terms?\b)/i;
const columnHeading = /^(?:s(?:l|r)?\.?\s*no\b|price\b|rate\b|amount\b|quantity\b|unit price\b|description\b)/i;
const specification = /^(?:K\.?\s*Box|Box|F\.?\s*Profile|Finish|Hardware|Material)\b/i;
const roomHeading = /^(?:room\s*:\s*)?(master\s*bedroom|children['’]?\s*s\s*bedroom|kids['’]?\s*bedroom|guest\s*bedroom|bedroom(?:\s*\d+)?|mbr|cbr|gbr|kitchen|living(?:\s+room)?|dining(?:\s+room)?|hall|utility)\s*:?$/i;

function measureInFeet(text, defaultUnit = "ft") {
  const mixed = mixedPattern.exec(text.trim());
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / 12;
  const match = valuePattern.exec(text.trim());
  if (!match) return null;
  const suffix = (match[2] || defaultUnit).toLowerCase().replace(/\.$/, "");
  const factor = {mm:304.8, cm:30.48, m:.3048}[suffix] || (/^["″]|^in/.test(suffix) ? 12 : 1);
  return Math.round(Number(match[1]) / factor * 1e6) / 1e6;
}

function pairValues(parts) {
  const explicit = parts.map(text => valuePattern.exec(text.trim())?.[2]).filter(Boolean);
  const sharedUnit = explicit.at(-1) || "ft";
  const values = parts.map(text => measureInFeet(text, sharedUnit));
  return values.every(value => value > 0) ? values : [];
}

function unitName(text) {
  const line = text.split(/\s+(?:(?:Rs\.?|INR)\s*|₹)[\d,]/i)[0];
  return line.replace(/\s+\d+(?:\.\d+)?\s*(?:sq\.?\s*ft\.?|sft|sqft|sf|pcs?|nos?)\b.*$/i, "")
    .replace(/[\s:;|–—-]+$/, "").trim();
}

export function quotationRows(lines) {
  const rows = [];
  let currentRoom = "", row = null, columns = null;
  const addSize = (target, dimensions) => {
    const [width, height, depth] = dimensions;
    if (width && height) {
      target.width = width;
      target.height = height;
    }
    if (depth) target.depth = Math.round(depth * 12000) / 1000;
  };
  for (const raw of lines) {
    const cells = raw.trim().split(/\t+|\s{3,}/).map(cell => cell.trim());
    const line = raw.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
    if (!line) continue;
    if (summaryLine.test(line)) {
      row = null;
      continue;
    }
    const heading = roomHeading.exec(line);
    if (heading) {
      currentRoom = classify(heading[1]).room;
      if (currentRoom === "Room to confirm") currentRoom = heading[1];
      row = null;
      continue;
    }
    const indexFor = (re) => cells.findIndex(cell => re.test(cell));
    const widthCol = indexFor(/^width\b|^w\s*(?:\(|$)/i);
    const heightCol = indexFor(/^height\b|^h\s*(?:\(|$)/i);
    const nameCol = indexFor(/^(?:item|description|particulars|unit)(?:\b|\/)/i);
    if (widthCol >= 0 && heightCol >= 0 && nameCol >= 0) {
      const depthCol = indexFor(/^depth\b|^d\s*(?:\(|$)/i);
      const headerUnit = i => /(?:\(|\[\s*)(mm|cm|m|in|ft)(?:\)|\])/i.exec(cells[i] || "")?.[1] || "ft";
      columns = { nameCol, widthCol, heightCol, depthCol, widthUnit: headerUnit(widthCol),
        heightUnit: headerUnit(heightCol), depthUnit: headerUnit(depthCol) };
      row = null;
      continue;
    }
    if (nameCol >= 0 && cells.some(cell => /^(?:amount|rate|price|qty|quantity|area)\b/i.test(cell))) continue;
    if (columnHeading.test(line)) continue;
    const fullSize = sizePattern.exec(line);
    if (row && !row.width && fullSize &&
        /^(?:size|dimensions?|measurements?)?\s*[:=-]?\s*$/i.test(line.slice(0, fullSize.index))) {
      addSize(row, pairValues(fullSize.slice(1, 4).filter(Boolean)));
      continue;
    }
    if (row && specification.test(line) && (/\b(?:box|profile)\b/i.test(line))) {
      const inferred = classify(row.name, line);
      if (inferred.room !== "Room to confirm") row.room = inferred.room;
      if (inferred.type !== row.type && /\bprofile\b/i.test(line)) {
        if (row.depth === TYPES[row.type][1]) row.depth = inferred.depth;
        row.type = inferred.type;
      }
      continue;
    }
    const entry = /^(\d+)(?:[.)]\s*|\s+)(?=[A-Za-z(])(.+)$/.exec(line);
    const body = entry?.[2] || line;
    const size = sizePattern.exec(body);
    const labels = [labelledWidth.exec(body), labelledHeight.exec(body), labelledDepth.exec(body)];
    const hasLabels = labels[0] && labels[1];
    const nameEnd = size?.index ?? (hasLabels ? Math.min(labels[0].index, labels[1].index) : undefined);
    const structured = columns && cells.length > Math.max(columns.widthCol, columns.heightCol);
    const numberedColumns = entry && /^\d+[.)]?$/.test(cells[0]) && cells[1];
    const nameSource = structured ? cells[columns.nameCol] : numberedColumns ? cells[1] : body.slice(0, nameEnd);
    const name = unitName(nameSource.slice(0, sizePattern.exec(nameSource)?.index));
    if (!/^[A-Za-z(]/.test(name) || !(cabinetWord.test(name) ||
        entry && (size || columns || hasLabels))) {
      row = null;
      continue;
    }
    const inferred = classify(name, line);
    row = { ref: entry ? Number(entry[1]) : null, name, width: null, height: null, ...inferred };
    if (row.room === "Room to confirm" && currentRoom) row.room = currentRoom;
    if (size) addSize(row, pairValues(size.slice(1, 4).filter(Boolean)));
    else if (hasLabels) addSize(row, labels.map(label => label ? measureInFeet(label[1]) : null));
    else if (structured) {
      addSize(row, [measureInFeet(cells[columns.widthCol], columns.widthUnit),
        measureInFeet(cells[columns.heightCol], columns.heightUnit),
        measureInFeet(cells[columns.depthCol] || "", columns.depthUnit)]);
    }
    rows.push(row);
  }
  return rows;
}

const mainDoorsFor = inches => Math.ceil(inches / 20 - EPS);

export function wardrobeBoxes(width) {
  if (!Number.isFinite(width) || width < 1 || width > wardrobeSplits.length) return null;
  const lower = Math.floor(width), upper = Math.ceil(width);
  const a = wardrobeSplits[lower-1], b = wardrobeSplits[upper-1];
  if (lower === upper) return [...a];
  const fraction = width-lower;
  if (a.length === b.length && a.every((inches,i)=>mainDoorsFor(inches) === mainDoorsFor(b[i]))) {
    return a.map((inches,i)=>inches+(b[i]-inches)*fraction);
  }
  const scaled = a.map(inches=>inches*width/lower);
  return scaled.every((inches,i)=>mainDoorsFor(inches) <= mainDoorsFor(a[i]))
    ? scaled : b.map(inches=>inches*width/upper);
}

export function wardrobePattern(width) {
  const boxes = wardrobeBoxes(width);
  return boxes && { boxes, doors:boxes.reduce((sum,inches)=>sum+mainDoorsFor(inches),0) };
}

function modules(width, type) {
  const inches = width * 12;
  if (type === "wardrobe") {
    const reference = wardrobeBoxes(width);
    if (reference) return reference;
  }
  if (type === "tv" && Number.isInteger(width) && wardrobeSplits[width - 1]) return wardrobeSplits[width-1];
  const limit = type === "partition" ? 36 : type === "profile" ? 24 : 40;
  const count = Math.ceil(inches / limit);
  return Array(count).fill(inches / count);
}

function cabinet(bom, widths, height, depth, config) {
  const [ply, backPly, inner, outer] = bom;
  const { type, ends, endSide, upper } = config;
  const hasBack = type !== "sink";
  const hasShelf = type === "cabinet" || type === "profile";
  const drawers = type === "tandem" ? 3 : 0;
  const d = depth * IN - (type === "partition" ? 36 : 18 + (hasBack ? 6 : 0));
  const h = height * IN;
  const section = upper ? "Upper" : "Main";
  const add = (material, w, l, label, rotate = true) => material.push({ w, h: l, rotate, label });
  const finish = ends === 2 ? ["Left","Right"] : ends === 1 ? [endSide || "Left"] : [];
  if (type !== "fronts") for (const side of finish) {
    const module = side === "Left" ? 1 : widths.length;
    add(outer, d, h, section + " M" + module + " · " + side + " side", false);
  }
  for (const [index,width] of widths.entries()) {
    const w = width * IN, inside = w - 36;
    const prefix = section + " M" + (index+1) + " · ";
    if (type === "partition") {
      const cavity = depth * IN - 36;
      for (let face = 0; face < 2; face++) {
        add(ply, cavity, h, prefix + ["Left side","Right side"][face], false);
        add(ply, inside, cavity, prefix + ["Top","Bottom"][face]);
        add(ply, w, h, prefix + ["Front face","Back face"][face], false);
        add(outer, w, h, prefix + ["Front face","Back face"][face], false);
      }
      continue;
    }
    if (type !== "fronts") {
      for (const material of [ply, inner]) {
        for (const label of ["Left side", "Right side"]) add(material, d, h, prefix + label, false);
        for (const label of hasShelf ? ["Top","Bottom","Shelf"] : ["Top","Bottom"]) {
          add(material, inside, d, prefix + label);
        }
      }
      if (hasBack) {
        add(backPly, w, h, prefix + "Back", false); add(inner, w, h, prefix + "Back", false);
      }
    }
    if (type === "profile") continue;
    const doors = drawers || upper || type === "loft" ? 1 : mainDoorsFor(width);
    const faceW = (w - 2 * (doors + 1)) / doors;
    const faceH = drawers ? (h - 2 * (drawers + 1)) / drawers : h - 4;
    for (let i = 0; i < (drawers || doors); i++) {
      const face = prefix + (drawers ? "Drawer front " : "Shutter ") + (i+1);
      add(ply, faceW - 2.6, faceH - 2.6, face, false);
      add(inner, faceW, faceH, face, false); add(outer, faceW, faceH, face, false);
      if (drawers) for (const material of [ply, inner]) {
        add(material, inside - 46, d - 50, prefix + "Drawer bottom " + (i+1));
        add(material, inside - 46, 120, prefix + "Drawer back " + (i+1));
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
  if (type === "internal") {
    const qty = row.qty ?? 1;
    if (!Number.isInteger(qty) || qty < 1 || qty > 60) throw Error("Enter 1–60 internal panels of this size.");
    for (let i = 1; i <= qty; i++) {
      const panel = {w:width*304.8,h:height*304.8,rotate:true,label:"Custom internal panel "+i};
      bom[0].push(panel);
      bom[2].push(panel);
    }
    return bom;
  }
  const widths = modules(width, type);
  for (let remaining = height * 12; remaining > EPS; remaining -= 96) {
    cabinet(bom, widths, Math.min(remaining, 96), depth, { type, ends, endSide: row.endSide, upper: remaining < height * 12 });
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

function runPacking(parts, mode, retainPlacements) {
  const sheets = [];
  const placements = [];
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
      if (retainPlacements) placements.push([]);
    }
    const fragments = sheets[best.index].flatMap(a => cut(a,best.piece));
    sheets[best.index] = fragments.filter((a,i) => !fragments.some((b,j) =>
      i !== j && contains(a,b) && (j < i || !contains(b,a))));
    if (retainPlacements) {
      const { x, y, w, h } = best.piece;
      placements[best.index].push({ x, y, width: w-KERF, height: h-KERF,
        rotated: Math.abs(w-KERF-p.w) > EPS, grainLocked: !p.rotate, panel: p.label, unit: p.unit, room: p.room, panelId: p.panelId, faces: p.faces, finishRefs: p.finishRefs, approvedHiddenReverse: p.approvedHiddenReverse });
    }
  }
  return retainPlacements ? placements : sheets.length;
}

function packSheets(parts, retainPlacements = false) {
  if (!parts.length) return retainPlacements ? [] : 0;
  let seed = 42;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32);
  const low = Math.ceil(parts.reduce((s,p) => s+(p.w+KERF)*(p.h+KERF),0)/((W+KERF)*(H+KERF))-EPS);
  let best = Infinity;
  let bestOrder, bestMode;
  for (let i = 0; i < 92 && best > low; i++) {
    const ordered = parts.map(p => ({...p, weight:p.w*p.h*(i < 4 ? 1 : .76 + .48*random())}))
      .sort((a,b) => Number(b.h >= 2350)-Number(a.h >= 2350) || b.weight-a.weight);
    const count = runPacking(ordered, i % 4, false);
    if (count < best) {
      best = count;
      bestOrder = ordered;
      bestMode = i % 4;
    }
  }
  return retainPlacements ? runPacking(bestOrder, bestMode, true) : best;
}

export function panelFaces(label, type, inner, outer) {
  const faceAIsOuter = /Shutter|Drawer front|Front face|Back face/.test(label)
    || (type === "partition" && /side$/.test(label));
  return faceAIsOuter ? [outer ? "OL" : null,inner ? "IL" : null]
    : [inner ? "IL" : null,outer ? "OL" : null];
}

function stockParts(bom, row, unitCode, defaults) {
  const inner = new Set(bom[2].map(piece => piece.label));
  const outer = new Set(bom[3].map(piece => piece.label));
  let number = 0;
  const refs = {
    IL: row.innerFinish?.trim() || defaults.inner?.trim() || "",
    OL: row.outerFinish?.trim() || defaults.outer?.trim() || "",
  };
  return bom.slice(0,2).flatMap((pieces, stock) => pieces.map(piece => {
    const faces = panelFaces(piece.label,row.type,inner.has(piece.label),outer.has(piece.label));
    return {
      ...piece,
      stock,
      category: stock === 1 ? "backs" : /Shutter|Drawer front/.test(piece.label) ? "fronts"
        : /Shelf|Drawer bottom|Drawer back|Custom internal panel/.test(piece.label) ? "internals" : "carcass",
      rotate: piece.rotate || stock === 1 && /^Upper\b/.test(piece.label) && Boolean(defaults.rotateLoftBacks),
      hiddenOuter: Boolean(defaults.allowHiddenReverse && row.type === "wardrobe" && /^Upper M\d+ · (Left|Right) side$/.test(piece.label)
        && faces[0] === "IL" && !faces[1]),
      outerRef: refs.OL,
      unit: row.name.trim(),
      room: row.room.trim(),
      panelId: unitCode + "-" + String(++number).padStart(2,"0"),
      faces,
      finishRefs: faces.map(face => face ? refs[face] : null),
    };
  }));
}

export const STOCK_SECTIONS = [["carcass","18 mm carcass"],["fronts","18 mm shutters and fronts"],
  ["internals","18 mm internal customisation"]];

function packingKey(part) {
  return JSON.stringify([part.stock,part.category,...part.faces,...part.finishRefs]);
}

function hasKnownFinishes(part) {
  return part.faces.every((face,index) => !face || Boolean(part.finishRefs[index]));
}

function optimiseConcealedReverses(grouped) {
  for (const [key, original] of grouped) {
    if (!original.some(part => part.hiddenOuter)) continue;
    const current = packSheets(original,true);
    const smallestFirst = current.slice().sort((a,b) => a.length-b.length);
    for (const sheet of smallestFirst) {
      // Empty a board only when every piece on it can move to an already-required board.
      const candidates = sheet.filter(piece => original.find(p => p.panelId === piece.panelId)?.hiddenOuter);
      if (candidates.length !== sheet.length) continue;
      const ids = new Set(candidates.map(piece => piece.panelId));
      const moved = original.filter(part => ids.has(part.panelId)).map(part => ({
        ...part, faces:["IL","OL"], finishRefs:[part.finishRefs[0],part.outerRef],
        hiddenOuter:false, approvedHiddenReverse:true,
      }));
      const otherKey = packingKey(moved[0]);
      const target = grouped.get(otherKey);
      if (!target || moved.some(part => packingKey(part) !== otherKey)) continue;
      const remaining = original.filter(part => !ids.has(part.panelId));
      const shared = [...target,...moved];
      if (packSheets(remaining) < current.length && packSheets(shared) === packSheets(target)) {
        grouped.set(key,remaining);
        grouped.set(otherKey,shared);
        break;
      }
    }
  }
}

export function laminatedLayouts(parts) {
  const grouped = new Map();
  const layouts = MATERIALS.map(() => []);
  for (const part of parts) {
    const key = packingKey(part);
    if (!grouped.has(key)) grouped.set(key,[]);
    grouped.get(key).push(part);
  }
  optimiseConcealedReverses(grouped);
  for (const panels of grouped.values()) {
    if (!panels.length) continue;
    const {stock,faces,finishRefs,category} = panels[0];
    for (const pieces of packSheets(panels,true)) {
      const carrier = {stock,index:layouts[stock].length};
      const source = {pieces,faces,finishRefs,category,carrier,laminates:[null,null]};
      layouts[stock].push(source);
      for (const [face,laminate] of faces.entries()) {
        if (!laminate) continue;
        const material = laminate === "IL" ? 2 : 3;
        source.laminates[face] = {stock:material,index:layouts[material].length};
        layouts[material].push({
          faces,
          finishRefs,
          category,
          carrier,
          appliedFace:face,
          pieces: face === 0 ? pieces : pieces.map(piece => ({
            ...piece,
            x: Math.max(0,W-piece.x-piece.width),
          })),
        });
      }
    }
  }
  return layouts;
}

export function panelPerimeterMm(pieces) {
  return pieces.reduce((sum,{width,height}) => sum + 2 * (width + height), 0);
}

export function edgeBindingMetres(mm) {
  return (mm / 1000).toFixed(3) + " m";
}

function plywoodPerimeter(layouts) {
  return layouts.slice(0,2).map(sheets =>
    sheets.reduce((sum,sheet) => sum + panelPerimeterMm(sheet.pieces), 0));
}

function stockSummary(layouts) {
  return STOCK_SECTIONS.map(([key]) => layouts[0].filter(sheet => sheet.category === key).length);
}

export function estimate(rows, defaults={}) {
  const rooms = new Map(), errors = [];
  rows.forEach((row, index) => {
    try {
      if (!row.name.trim()) throw Error("Enter the unit name.");
      if (!row.room.trim()) throw Error("Enter the room name.");
      if (!row.width || !row.height) throw Error("Enter both the width and height in feet.");
      const room = row.room.trim();
      const code = "U" + String(index+1).padStart(2,"0");
      const parts = stockParts(panelsFor(row), row, code, defaults);
      const unitLayouts = laminatedLayouts(parts);
      const counts = unitLayouts.map(sheets => sheets.length);
      const unassigned = room.toLowerCase() === "room to confirm";
      const key = unassigned ? index : room;
      if (!rooms.has(key)) rooms.set(key, { name: unassigned ? room + " · " + row.name.trim() : room,
        lines: [], parts: [], unassigned });
      const group = rooms.get(key);
      group.lines.push({ ...row, counts, code, plyBreakdown:stockSummary(unitLayouts),
        edgeBindingMm:plywoodPerimeter(unitLayouts).reduce((sum,mm) => sum + mm, 0) });
      group.parts.push(...parts);
    } catch (error) {
      errors.push({ index, message: error.message });
    }
  });
  function packGroup({name,lines,parts}) {
    const layouts = laminatedLayouts(parts);
    return { name, lines, layouts, counts: layouts.map(sheets => sheets.length),
      plyBreakdown:stockSummary(layouts), edgeBindingByPlyMm:plywoodPerimeter(layouts) };
  }
  const roomsWithParts = [...rooms.values()];
  const groups = roomsWithParts.map(packGroup);
  const totalSheets = packed => MATERIALS.map((_,i) =>
    packed.reduce((sum,group) => sum + group.counts[i], 0));
  const standaloneTotals = totalSheets(groups);
  const confirmed = roomsWithParts.filter(room => !room.unassigned);
  let boardGroups = groups;
  let missingSharingFinishes = false;
  if (defaults.reuseAcrossRooms !== false && confirmed.length > 1) {
    missingSharingFinishes = confirmed.some(room => room.parts.some(part => !hasKnownFinishes(part)));
    const keyRooms = new Map();
    for (const room of confirmed) {
      for (const part of room.parts) {
        if (!hasKnownFinishes(part)) continue;
        const key = packingKey(part);
        if (!keyRooms.has(key)) keyRooms.set(key, new Set());
        keyRooms.get(key).add(room);
      }
    }
    const isShareable = part => keyRooms.get(packingKey(part))?.size > 1;
    const shared = confirmed.flatMap(room => room.parts.filter(isShareable));
    if (shared.length) {
      const candidate = [
        packGroup({name:"Shared project sheets",lines:[],parts:shared}),
        ...roomsWithParts.flatMap((room,index) => {
          if (room.unassigned) return [groups[index]];
          const parts = room.parts.filter(part => !isShareable(part));
          if (parts.length === room.parts.length) return [groups[index]];
          return parts.length ? [packGroup({...room,parts})] : [];
        }),
      ];
      const candidateTotals = totalSheets(candidate);
      if (candidateTotals.every((count,i) => count <= standaloneTotals[i])
          && candidateTotals.some((count,i) => count < standaloneTotals[i])) boardGroups = candidate;
    }
  }
  const pooled = boardGroups !== groups;
  const totals = pooled ? totalSheets(boardGroups) : standaloneTotals;
  const savings = standaloneTotals.map((count,i) => count - totals[i]);
  const plyBreakdown = STOCK_SECTIONS.map((_,i) => boardGroups.reduce((sum,group) => sum + group.plyBreakdown[i], 0));
  const edgeBindingByPlyMm = totals.slice(0,2).map((_,i) =>
    boardGroups.reduce((sum,group) => sum + group.edgeBindingByPlyMm[i], 0));
  return { groups, boardGroups, totals, plyBreakdown, pooled, savings, missingSharingFinishes, edgeBindingByPlyMm, errors };
}
