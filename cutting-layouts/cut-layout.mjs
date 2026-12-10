import { MATERIALS, STOCK } from "./estimate.mjs?v=5";

export const CUT_NOTE = "Packing layout only. Check grain, edge trim, usable sheet size and saw cut order before cutting.";
export const PART_COLOURS = ["#d8e6f0", "#e9deca", "#dce6d8", "#e6dce9", "#efe4cb"];
export const dimension = mm => String(Math.round(mm * 10) / 10);

export function layoutSets(groups) {
  return groups.flatMap(group => group.layouts.flatMap((sheets, index) => sheets.length
    ? [{ room: group.name, material: MATERIALS[index], colour: PART_COLOURS[index], sheets }] : []));
}

export function describeSheet(set, index) {
  const cuttingList = new Map();
  const parts = set.sheets[index].map(part => {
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
    room: set.room, material: set.material, colour: set.colour,
    number: index + 1, total: set.sheets.length, parts, cuttingList: [...cuttingList.values()],
    use: Math.round(1000 * used / (STOCK.width * STOCK.height)) / 10,
  };
}
