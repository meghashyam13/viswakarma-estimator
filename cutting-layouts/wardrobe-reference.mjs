import { BACK_PLY_MM, estimate, panelsFor, wardrobePattern } from "./estimate.mjs?v=15";

export const SHEET_LABELS = ["18 mm carcass", "18 mm fronts", BACK_PLY_MM + " mm backs", "Inner laminate", "Outer laminate"];
const cache = new Map();
const byWidth = (width, conditions) => ({ ...conditions, name:"Reference wardrobe", room:"Reference",
  type:"wardrobe", width, endSide: conditions.endSide || "Left" });

export function referenceRow(width, conditions, options={}) {
  const source = byWidth(width,conditions);
  const rules = {
    rotateLoftBacks:Boolean(options.rotateLoftBacks),
    allowHiddenReverse:Boolean(options.allowHiddenReverse),
  };
  const key = JSON.stringify([width,source.height,source.depth,source.ends,source.endSide,rules]);
  if (!cache.has(key)) {
    const pattern = wardrobePattern(width);
    const result = estimate([source],rules);
    if (!pattern || result.errors.length) throw Error(result.errors[0]?.message || "Reference width must be 1–20 ft.");
    const areas = panelsFor(source).map(parts =>
      parts.reduce((sum,part)=>sum + part.w*part.h/(304.8**2),0));
    cache.set(key,{
      width, boxes:pattern.boxes, doors:pattern.doors,
      loftFronts:source.height > 8 ? pattern.boxes.length : 0,
      areas,
      counts:[result.plyBreakdown[0],result.plyBreakdown[1],...result.totals.slice(1)],
    });
  }
  return cache.get(key);
}

export function nearbyWardrobes(unit, options={}) {
  if (unit.type !== "wardrobe" || unit.width < 1 || unit.width > 20 ||
      ![8,9].includes(unit.height)) return null;
  const pattern = wardrobePattern(unit.width);
  const whole = Number.isInteger(unit.width);
  const widths = whole ? [unit.width-1,unit.width,unit.width+1] : [Math.floor(unit.width),Math.ceil(unit.width)];
  const neighbours = widths.filter(width=>width >= 1 && width <= 20)
    .map(width=>referenceRow(width,unit,options));
  const counts = [...unit.plyBreakdown.slice(0,2),...unit.counts.slice(1)];
  const byRange = whole ? neighbours.filter(row=>row.width === unit.width) : neighbours;
  const outside = SHEET_LABELS.filter((_,i)=>{
    const values = byRange.map(row=>row.counts[i]);
    return counts[i] < Math.min(...values) || counts[i] > Math.max(...values);
  });
  return { neighbours, whole, outside, current:{width:unit.width,...pattern,counts,
    loftFronts:unit.height > 8 ? pattern.boxes.length : 0} };
}
