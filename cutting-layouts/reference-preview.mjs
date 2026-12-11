import { BACK_PLY_MM } from "./estimate.mjs?v=15";
import { nearbyWardrobes, referenceRow, SHEET_LABELS } from "./wardrobe-reference.mjs?v=15";

const $ = id => document.getElementById(id);
const text = (tag, value) => {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  return element;
};
const showWidth = width => Number(width.toFixed(2))+"′";
const showSplit = boxes => boxes.map(x=>Number(x.toFixed(2))).join(" + ")+"″";
const rowLabels = ["Width","Box split","Boxes","Main doors","Loft fronts"];
const netLabels = ["18 mm ply",BACK_PLY_MM + " mm ply","Inner laminate","Outer laminate"];

function tableHead(table,labels) {
  const head = text("thead"), row = text("tr");
  for (const label of labels) row.append(text("th",label));
  head.append(row);
  table.append(head);
}

function addRow(body, values, highlighted=false) {
  const row = text("tr");
  if (highlighted) row.className = "reference-current";
  for (const value of values) row.append(text("td",value));
  body.append(row);
}

function rowValues(row, area=false) {
  return [showWidth(row.width),showSplit(row.boxes),row.boxes.length,row.doors,row.loftFronts,
    ...(area ? row.areas.map(a=>a.toFixed(1)) : row.counts)];
}

export function setupReferenceTable(readOptions) {
  const disclosure = $("wardrobe-reference");
  let batch = 0;
  async function render() {
    const token = ++batch;
    if (!disclosure.open) return;
    const table = $("wardrobe-reference-table");
    const height = Number($("reference-height").value);
    const endsValue = $("reference-ends").value;
    const conditions = { height, depth:22, ends:["Left","Right"].includes(endsValue) ? 1 : Number(endsValue),
      endSide:endsValue==="Right" ? "Right" : "Left" };
    const area = $("reference-view").value === "area";
    const rules = readOptions();
    table.replaceChildren();
    tableHead(table,[...rowLabels,...(area ? netLabels.map(x=>x+" (sq ft)") : SHEET_LABELS)]);
    const body = text("tbody");
    table.append(body);
    $("reference-status").textContent = "Preparing widths 1′ to 20′…";
    try {
      for (let width=1;width<=20;width++) {
        if (width % 3 === 1) await new Promise(resolve=>setTimeout(resolve,0));
        if (token !== batch) return;
        addRow(body,rowValues(referenceRow(width,conditions,rules),area));
      }
      const enabled = [rules.rotateLoftBacks && "loft-back rotation",rules.allowHiddenReverse && "concealed loft reverse"].filter(Boolean);
      $("reference-status").textContent = (area
        ? "Net area before cutting waste and full-sheet allowances."
        : "Whole 4′ × 8′ sheets for a standalone wardrobe. Internal customisation is separate.")+
        (enabled.length && !area ? " Enabled: "+enabled.join(" and ")+".":"");
    } catch (error) {
      if (token === batch) $("reference-status").textContent = error.message;
    }
  }
  disclosure.addEventListener("toggle",render);
  for (const id of ["reference-height","reference-ends","reference-view","rotate-loft-backs","hidden-reverse"]) {
    $(id).addEventListener("change",render);
  }
}

export function renderNearbyChecks(groups,options) {
  const target = $("nearby-wardrobes");
  target.replaceChildren();
  for (const group of groups) for (const unit of group.lines) {
    const check = nearbyWardrobes(unit,options);
    if (!check) continue;
    const details = text("details");
    details.className = "workshop-unit";
    details.append(text("summary",unit.code+" · "+group.name+" · "+unit.name));
    const ends = unit.ends===2 ? "both ends exposed" : unit.ends===0 ? "both ends against walls" :
      (unit.endSide==="Right" ? "right end exposed" : "left end exposed");
    details.append(text("p",unit.height+"′ high · "+unit.depth+"″ deep · "+ends+
      ". The check compares standalone sheets before any sharing across units."));
    const wrap = text("div"), table = text("table"), body = text("tbody");
    wrap.className = "table-wrap";
    table.className = "reference-table";
    tableHead(table,["Basis",...rowLabels,...SHEET_LABELS]);
    addRow(body,["This wardrobe",...rowValues(check.current)],true);
    for (const row of check.neighbours) {
      addRow(body,[row.width===unit.width ? "Exact reference" : "Nearby reference",...rowValues(row)]);
    }
    table.append(body);
    wrap.append(table);
    details.append(wrap);
    const reason = check.outside.length
      ? "Outside nearby sheet counts: "+check.outside.join(", ")+". Review box changes, laminate faces and cutting fit."
      : check.whole ? "Matches the same-width reference under these settings."
        : "Sheet counts fall within the nearby reference range.";
    details.append(text("p",reason));
    target.append(details);
  }
  $("nearby-check-section").hidden = !target.children.length;
}
