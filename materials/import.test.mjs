import test from "node:test";
import assert from "node:assert/strict";
import { estimate, quotationRows } from "./estimate.mjs";
import { looksLikeFloorPlan, textLines } from "./quote.mjs";

test("routes floor plan labels separately from cabinet quotations", () => {
  const labels = ["22'-6\"", "21' X 47'3\" GODOWN", "30'", "UP", "GATE"];
  assert.equal(looksLikeFloorPlan(labels), true);
  assert.equal(looksLikeFloorPlan(["FIRST FLOOR PLAN", "WARDROBE 7 x 9 ft"]), true);
  assert.equal(looksLikeFloorPlan(["Interior quotation", ...labels, "1 GODOWN STORAGE 8 x 6 ft"]), false);
  assert.equal(looksLikeFloorPlan(["1 GODOWN STORAGE 8 x 6 ft"]), false);
});

test("identifies quotation rows with and without a serial number or shared feet suffix", () => {
  const rows = quotationRows([
    "Master Bedroom",
    "1.\tWardrobe\t7' 6\" × 9'-0\" × 22\"",
    "TV Unit 7 x 2",
    "PRICE PER UNIT",
    "TOTAL ₹30000",
  ]);
  assert.deepEqual(rows.map(({name,width,height,depth,room}) => [name,width,height,depth,room]), [
    ["Wardrobe",7.5,9,22,"Master Bedroom"],
    ["TV Unit",7,2,16,"Master Bedroom"],
  ]);
});

test("converts units in separate PDF columns", () => {
  const items = [
    ["Sl No",0,45,60],["Item",65,25,60],["Width (mm)",160,65,60],
    ["Height (mm)",240,65,60],["Depth (mm)",315,65,60],
    ["1",0,10,40],["MBR Wardrobe",65,70,40],["2133.6",160,35,40],
    ["2743.2",240,35,40],["558.8",315,35,40],
  ].map(([str,x,width,y]) => ({str,width,transform:[1,0,0,1,x,y]}));
  const [row] = quotationRows(textLines({items}));
  assert.deepEqual([row.name,row.width,row.height,row.depth], ["MBR Wardrobe",7,9,22]);
});

test("uses a following dimension line and keeps area-only entries for review", () => {
  const rows = quotationRows([
    "Kitchen",
    "Wall Unit W: 4 ft H: 3 ft D: 13 in",
    "Loft",
    "Size: 4 x 2 ft",
    "3\tUnder-Sink Unit\t9 sq ft\t₹3000",
  ]);
  assert.deepEqual(rows.map(({name,width,height,depth}) => [name,width,height,depth]), [
    ["Wall Unit",4,3,13],["Loft",4,2,12],["Under-Sink Unit",null,null,22],
  ]);
  assert.deepEqual(estimate(rows).errors,[{index:2,message:"Enter both the width and height in feet."}]);
});
