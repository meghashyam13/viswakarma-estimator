import { workshopIndex } from "./workshop.mjs?v=15";
import { STOCK, STOCK_SECTIONS, edgeBindingMetres } from "./estimate.mjs?v=15";
import { describeSheet, dimension, layoutSets, sheetLaminationText } from "./cut-layout.mjs?v=15";

const NS = "http://www.w3.org/2000/svg";
function svg(tag, attributes, label) {
  const node = document.createElementNS(NS,tag);
  for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
  if (label !== undefined) node.textContent = label;
  return node;
}

function drawing(sheet) {
  const image = svg("svg",{
    viewBox: [-125,-104,STOCK.width+180,STOCK.height+155].join(" "),
    role: "img",
    "aria-label": sheet.material + " cutting layout, sheet " + sheet.number,
    class: "cut-drawing",
  });
  const mid = STOCK.width / 2;
  image.append(
    svg("text",{x:mid,y:-30,"text-anchor":"middle","font-size":39,fill:"#4f4538"},dimension(STOCK.width) + " mm"),
    svg("text",{x:-74,y:STOCK.height/2,transform:"rotate(-90 -74 " + STOCK.height/2 + ")",
      "text-anchor":"middle","font-size":39,fill:"#4f4538"},dimension(STOCK.height) + " mm"),
    svg("rect",{width:STOCK.width,height:STOCK.height,fill:"#faf7f0",stroke:"#594b3b","stroke-width":5}),
  );
  for (const part of sheet.parts) {
    const rect = svg("rect",{x:part.x,y:part.y,width:part.width,height:part.height,
      fill:sheet.colour,stroke:"#594b3b","stroke-width":4});
    rect.append(svg("title",{},part.id + " · " + part.panelId + " · " + part.unit + " · " + part.panel + " · " + part.size + " mm"));
    image.append(rect);
    const size = Math.min(44,part.width/4,part.height/2);
    if (size < 14) continue;
    const x = part.x+part.width/2, y = part.y+part.height/2;
    const dimensionsFit = part.width > 300 && part.height > 145;
    image.append(svg("text",{x,y:dimensionsFit ? y-9 : y+size*.33,
      "font-size":size,"font-weight":"bold","text-anchor":"middle",fill:"#29241c"},part.id));
    if (dimensionsFit) image.append(svg("text",{x,y:y+38,"font-size":34,"text-anchor":"middle",fill:"#29241c"},part.size));
    const idSize = Math.min(31,part.width/(part.panelId.length*.68),part.height/4);
    if (dimensionsFit && idSize > 12 && part.height > 170) {
      image.append(svg("text",{x,y:y+74,"font-size":idSize,"text-anchor":"middle",fill:"#29241c"},part.panelId));
    }
  }
  return image;
}

function option(select, text, value) {
  const entry = document.createElement("option");
  entry.textContent = text;
  entry.value = value;
  select.append(entry);
}

export function renderCutPreview(groups, finishes, unitGroups=groups) {
  const sets = layoutSets(groups);
  const byId = new Map(workshopIndex(unitGroups,groups).flatMap(unit => unit.panels.map(panel => [panel.id,panel])));
  const category = document.getElementById("cut-set");
  const lamination = document.getElementById("sheet-lamination");
  const sheetSelect = document.getElementById("cut-sheet");
  const target = document.getElementById("cut-drawing");
  const details = document.getElementById("cut-details");
  const list = document.getElementById("cut-parts");
  const table = document.getElementById("cut-list");
  category.replaceChildren();
  sets.forEach((set,index) => option(category,set.room + " · " + set.material,index));
  function render() {
    const set = sets[Number(category.value)];
    if (!set) return;
    const sheet = describeSheet(set,Number(sheetSelect.value));
    target.replaceChildren(drawing(sheet));
    lamination.textContent = sheetLaminationText(sheet,finishes);
    const role = STOCK_SECTIONS.find(([key])=>key===sheet.category)?.[1].replace("18 mm ","") || "backs";
    details.textContent = sheet.code + " · " + role + " · Sheet " + sheet.number + " of " + sheet.total + " · " + sheet.parts.length +
      " panels · " + sheet.use + "% panel coverage after cutting · " + dimension(100-sheet.use) + "% unused including kerf" +
      (sheet.edgeBindingMm === null ? "" : " · Edge binding " + edgeBindingMetres(sheet.edgeBindingMm));
    table.replaceChildren();
    for (const part of sheet.cuttingList) {
      const row = document.createElement("tr");
      for (const value of [part.id,part.length,part.width,part.quantity]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      table.append(row);
    }
    list.replaceChildren();
    for (const part of sheet.parts) {
      const row = document.createElement("tr");
      const material = sheet.materialIndex === 2 ? "IL" : sheet.materialIndex === 3 ? "OL" : "";
      const face = material ? byId.get(part.panelId).finishes.indexOf(material) : -1;
      const label = face >= 0 ? part.panelId + " · Face " + (face === 0 ? "A" : "B") : part.panelId;
      for (const value of [part.id,label,part.room + " · " + part.unit,part.panel + (part.approvedHiddenReverse ? " (approved concealed reverse)" : ""),part.size,part.rotated ? "90°" : part.grainLocked ? "Lengthwise" : "0°"]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      list.append(row);
    }
  }
  function loadSheets() {
    sheetSelect.replaceChildren();
    const set = sets[Number(category.value)];
    if (!set) return;
    set.sheets.forEach((_,index) => option(sheetSelect,"Sheet " + (index+1),index));
    render();
  }
  category.onchange = loadSheets;
  sheetSelect.onchange = render;
  loadSheets();
}
