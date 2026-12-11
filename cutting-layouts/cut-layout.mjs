import { BACK_PLY_MM, MATERIALS, STOCK, panelPerimeterMm } from "./estimate.mjs?v=15";

export const CUT_NOTE = "Packing layout only. Check grain, edge trim, usable sheet size and saw cut order before cutting.";
const MATERIAL_CODES = ["P18","P" + String(BACK_PLY_MM).padStart(2,"0"),"IL","OL"];
export const PART_COLOURS = ["#d8e6f0", "#e9deca", "#dce6d8", "#e6dce9", "#efe4cb"];
export const dimension = mm => String(Math.round(mm * 10) / 10);

export function layoutSets(groups) {
  return groups.flatMap((group, roomIndex) => group.layouts.flatMap((sheets, index) => sheets.length
    ? [{ room: group.name, material: MATERIALS[index], colour: PART_COLOURS[index], materialIndex:index,
         roomCode: "R"+String(roomIndex+1).padStart(2,"0"), sheets }] : []));
}

const code = (room,stock,index) => room+"-"+MATERIAL_CODES[stock]+"-"+String(index+1).padStart(2,"0");

export function describeSheet(set, index) {
  const source = set.sheets[index];
  const cuttingList = new Map();
  const parts = source.pieces.map(part => {
    const length = dimension(Math.max(part.width, part.height));
    const width = dimension(Math.min(part.width, part.height));
    const key = length + " × " + width;
    if (!cuttingList.has(key)) cuttingList.set(key, { id:String(cuttingList.size+1), length, width, quantity:0 });
    const group = cuttingList.get(key);
    group.quantity += 1;
    return { ...part, id:group.id, size: dimension(part.width) + " × " + dimension(part.height) };
  });
  const used = parts.reduce((sum,part) => sum + part.width * part.height,0);
  return {
    room: set.room, material: set.material, materialIndex: set.materialIndex, colour: set.colour,
    number: index + 1, code: code(set.roomCode,set.materialIndex,index),
    category: source.category, faces: source.faces, finishRefs: source.finishRefs, appliedFace: source.appliedFace,
    carrierCode: code(set.roomCode,source.carrier.stock,source.carrier.index),
    laminateCodes: source.laminates?.map(ref => ref ? code(set.roomCode,ref.stock,ref.index) : null),
    total: set.sheets.length, parts, cuttingList: [...cuttingList.values()],
    edgeBindingMm: set.materialIndex === 0 ? panelPerimeterMm(parts) : null,
    use: Math.round(1000 * used / (STOCK.width * STOCK.height)) / 10,
  };
}

export function sheetLaminationText(sheet, finishes={inner:"IL",outer:"OL"}) {
  const name = (finish,index) => {
    if (!finish) return "Bare / confirm backing";
    if (sheet.finishRefs[index]) return finish+" · "+sheet.finishRefs[index];
    return finish === "IL" ? finishes.inner : finishes.outer;
  };
  const faceName = index => index === 0 ? "A" : "B";
  if (sheet.appliedFace !== undefined) {
    const face = sheet.appliedFace;
    return "Full sheet: "+name(sheet.faces[face],face)+" on Face "+faceName(face)+" of "+sheet.carrierCode+
      (face === 1 ? " (reverse view, flipped along the long edge)." : ".");
  }
  return sheet.faces.map((finish,index) => "Face "+faceName(index)+": "+name(finish,index)+
    (sheet.laminateCodes[index] ? " ["+sheet.laminateCodes[index]+"]" : "")).join("  |  ");
}
