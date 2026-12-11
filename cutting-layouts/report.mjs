import { BACK_PLY_MM, MATERIALS, OPTIONS, STOCK, STOCK_SECTIONS, TYPES, edgeBindingMetres } from "./estimate.mjs?v=15";
import { COST_HEADERS, formatRupees, materialCost, materialCostRow } from "./material-cost.mjs?v=16";
import { CUT_NOTE, describeSheet, dimension, layoutSets, sheetLaminationText } from "./cut-layout.mjs?v=15";

import { finishNames, laminateOrder, panelFinish, WORKSHOP_STEPS, workshopIndex } from "./workshop.mjs?v=15";

const COLOURS = {
  ink: "0.1333 0.1255 0.1098",
  goldInk: "0.3961 0.2824 0.0627",
  cream: "0.9608 0.9255 0.8588",
  rule: "0.8863 0.8471 0.7725",
  offcut: "0.9686 0.9490 0.9098",
};

const PAGE_W = 595, PAGE_H = 842, LEFT = 42, RIGHT = PAGE_W - 42;
const safe = text => String(text).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[×]/g,"x").replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/·/g,"-")
  .replace(/[–—]/g,"-").replace(/[^\x20-\x7e]/g,"?").replace(/[\\()]/g,"\\$&");

export function reportPdf({ title, groups, boardGroups=groups, totals, plyBreakdown=[], pooled=false, savings=[], edgeBindingMm=0, finishes=finishNames() }) {
  const units = workshopIndex(groups,boardGroups);
  const byId = new Map(units.flatMap(unit=>unit.panels.map(panel=>[panel.id,panel])));
  const pages = [], deferred = [], guidePages = new Map(), sheetPages = new Map();
  let ops, y;
  const text = (value,x,top,size=10,bold=false,colour=COLOURS.ink) => {
    ops.push(`${colour} rg BT /${bold ? "F2" : "F1"} ${size} Tf 1 0 0 1 ${x} ${PAGE_H-top} Tm (${safe(value)}) Tj ET`);
  };
  const band = (top, height, fill=COLOURS.cream) => {
    ops.push(`${fill} rg ${LEFT} ${PAGE_H-top-height} ${RIGHT-LEFT} ${height} re f`);
  };
  const rule = top => ops.push(`${COLOURS.rule} RG 0.5 w ${LEFT} ${PAGE_H-top} m ${RIGHT} ${PAGE_H-top} l S`);
  const cols = [LEFT+7, 280, 337, 391, 470];
  function start(heading="Room-wise material schedule") {
    ops = [];
    pages.push(ops);
    text("VISWAKARMA CREATIVE SPACES", LEFT, 46, 10, true, COLOURS.goldInk);
    text(heading, LEFT, 76, 23, true);
    text(title.slice(0,84), LEFT, 98, 11);
    text("Estimated 4 x 8 ft sheets", LEFT, 116, 9);
    y = 135;
  }
  function ensure(height) { if (y + height > 786) start(); }
  function header() {
    band(y,23);
    ["Unit / size", ...MATERIALS].forEach((t,i) => text(t,cols[i],y+15,8.5,true,COLOURS.goldInk));
    y += 24;
  }
  function roomLabel(name) {
    text(name.slice(0,65),LEFT,y+16,12,true);
    y += 23;
    header();
  }
  function dataRow(label,counts,bold=false,detail="") {
    if (bold) band(y,22);
    text(label.slice(0,46),cols[0],y+15,9,bold);
    counts.forEach((n,i) => text(n,cols[i+1]+7,y+15,10,bold));
    if (detail) text(detail,cols[0],y+26,7.6);
    y += detail ? 30 : 22;
    rule(y);
  }
  function boardRect(x, top, width, height, colour) {
    const box = [x,PAGE_H-top-height,width,height].map(mm => mm.toFixed(3)).join(" ");
    ops.push(colour + " rg " + COLOURS.goldInk + " RG 0.48 w " + box + " re B");
  }
  function drawingPage(sheet, continuation=false) {
    start(continuation ? "Cutting list continued" : "Sheet cutting drawing");
    text((sheet.room + " / " + sheet.material).slice(0,82),LEFT,139,12,true);
    text(sheet.code + "  |  Layout " + sheet.number + " of " + sheet.total + "   |   Panels " + sheet.parts.length +
      "   |   Unused incl. kerf " + dimension(100-sheet.use) + "%",LEFT,158,10);
    text("Stock " + dimension(STOCK.width) + " x " + dimension(STOCK.height) +
      " mm   |   Kerf " + STOCK.kerf + " mm   |   Edge trim " + STOCK.edgeTrim + " mm",LEFT,176,9);
    wrapped(sheetLaminationText(sheet,finishes),LEFT,190,108,8);
    rule(208);
    if (sheet.edgeBindingMm !== null) {
      text("Edge binding (all edges): " + edgeBindingMetres(sheet.edgeBindingMm),LEFT+3,707,8,true);
    }
  }
  function vertical(value,x,top,size) {
    ops.push(COLOURS.ink + " rg BT /F1 " + size + " Tf 0 1 -1 0 " + x + " " + (PAGE_H-top)
      + " Tm (" + safe(value) + ") Tj ET");
  }
  function drawSheet(sheet) {
    drawingPage(sheet);
    sheetPages.set(sheet.code,pages.length);
    const top = 232, x = 245, width = 248, startX = LEFT+3;
    const scale = width/STOCK.width;
    const height = STOCK.height*scale;
    text(dimension(STOCK.width) + " mm",x+106,top-8,8);
    vertical(dimension(STOCK.height) + " mm",x-10,top+height/2+23,8);
    boardRect(x,top,width,height,COLOURS.offcut);
    for (const part of sheet.parts) {
      const w = part.width*scale, h = part.height*scale;
      const left = x+part.x*scale, edge = top+part.y*scale;
      boardRect(left,edge,w,h,"1 1 1");
      if (w < 10 || h < 8) continue;
      const size = w > 21 && h > 13 ? 8 : 6;
      const middleX = left+w/2, middleY = edge+h/2;
      const tag = part.id + (part.grainLocked ? "*" : "");
      const name = part.panel.split(" · ").at(-1);
      if (w >= 59 && h >= 33) {
        const label = tag + " " + name.slice(0,Math.floor(w/4)-tag.length-2);
        text(label,middleX-label.length*1.92,middleY-1,7,true);
        if (part.panelId && w >= 47) text(part.panelId,middleX-part.panelId.length*1.7,middleY+9,6.8);
      } else if (w >= 31 && h >= 85) {
        const label = tag + " " + name.slice(0,Math.floor(h/4)-tag.length-2);
        vertical(label,middleX,middleY+label.length*1.75,7);
        if (part.panelId && w >= 42) vertical(part.panelId,middleX+9,middleY+part.panelId.length*1.7,6.8);
      } else {
        text(tag,middleX-tag.length*size*.26,middleY+size*.30,size,true);
      }
      if (w >= 48 && h >= 43) {
        const label = dimension(part.width) + " mm";
        text(label,middleX-label.length*1.55,edge+10,6.4);
      }
      if (w >= 42 && h >= 55) {
        const label = dimension(part.height) + " mm";
        vertical(label,left+8,middleY+label.length*1.55,6.4);
      }
    }
    text(sheet.appliedFace === undefined ? "Unshaded area includes offcuts and kerf."
      : "Apply as one full sheet. Drawing is a reference to the ply cut layout.",x,746,7.7);

    if (sheet.parts.some(p=>p.approvedHiddenReverse)) text("* Approved outer finish on concealed reverse.",LEFT,759,8);
    const cols = [startX,89,145,198];
    const columnHeaderY = 244, firstRowY = 264, rowHeight = 15, perPage = 24;
    for (let offset = 0; offset < sheet.cuttingList.length; offset += perPage) {
      if (offset) drawingPage(sheet,true);
      text("Cutting list",startX,222,11,true);
      ["Symbol","Length","Width","Qty"].forEach((heading,i) => text(heading,cols[i],columnHeaderY,8,true));
      for (const [i,part] of sheet.cuttingList.slice(offset,offset+perPage).entries()) {
        const lineY = firstRowY+i*rowHeight;
        [part.id,part.length,part.width,part.quantity].forEach((value,j) => text(value,cols[j],lineY,8));
      }
      text("Millimetres  |  One physical sheet",startX,634,8,true);
      if (sheet.parts.some(part => part.grainLocked)) {
        text("Grain direction",startX,655,9,true);
        ops.push(COLOURS.goldInk + " RG 0.7 w 50 158 m 50 124 l 46 130 m 50 124 l 54 130 l S");
        text("Along sheet length",61,677,8);
        text("* Lengthwise orientation",61,691,8);
      }
      text(CUT_NOTE,LEFT,775,8);
    }
    const lastRowCount = sheet.cuttingList.length % perPage || perPage;
    let lineY = firstRowY + lastRowCount*rowHeight + 8;
    function keyHeader() {
      if (lineY > 575) { drawingPage(sheet,true); lineY = 216; }
      text("Size symbol / Full panel ID",startX,lineY,9,true);
      lineY += 13;
    }
    keyHeader();
    for (const part of sheet.parts) {
      if (lineY > 609) { drawingPage(sheet,true); lineY = 216; keyHeader(); }
      const material = sheet.materialIndex === 2 ? "IL" : sheet.materialIndex === 3 ? "OL" : "";
      const face = material ? byId.get(part.panelId).finishes.indexOf(material) : -1;
      const faceTag = face >= 0 ? " / Face " + (face === 0 ? "A" : "B") : "";
      text(part.id + "   " + part.panelId + faceTag + "   " + part.panel.split(" · ").at(-1).slice(0,16) + (part.approvedHiddenReverse ? " *" : ""),startX,lineY,8);
      text("At "+dimension(part.x)+", "+dimension(part.y)+" mm from sheet top-left",startX+11,lineY+9,7);
      lineY += 22;
    }
  }

  function wrapped(value,x,top,max,size=9) {
    let line = "";
    for (const word of value.split(/\s+/)) {
      if (line && (line+" "+word).length > max) { text(line,x,top,size); top += size+4; line = ""; }
      line += (line ? " " : "")+word;
    }
    if (line) { text(line,x,top,size); top += size+4; }
    return top;
  }

  start("Material cost estimate");
  const cost = materialCost(totals,edgeBindingMm);
  const costCols = [LEFT+7, 238, 352, 468];
  band(y,24);
  COST_HEADERS.forEach((label,i) => text(label,costCols[i],y+16,9,true,COLOURS.goldInk));
  y += 24;
  for (const line of cost.lines) {
    materialCostRow(line,"INR ").forEach((value,i) => text(value,costCols[i],y+16,10));
    y += 24;
    rule(y);
  }
  band(y,28);
  text("Total material cost",costCols[0],y+18,11,true);
  text(formatRupees(cost.total,"INR "),costCols[3],y+18,11,true);
  y += 51;
  text("Edge binding for 18 mm ply: " + edgeBindingMetres(edgeBindingMm) + " required.",LEFT,y,10);
  text("Purchase " + cost.purchasedEdgeMetres + " m in whole rolls.",LEFT,y+16,10);

  if (units.length) {
    start("Workshop index");
    text("Find the unit in this list, then use its panel ID and numbered cutting-sheet references.",LEFT,y,10);
    y += 24;
    for (const unit of units) {
      if (y+23 > 760) start("Workshop index (continued)");
      text(unit.code,LEFT,y+13,9.5,true);
      text((unit.room + " / " + unit.name).slice(0,69),LEFT+43,y+13,9.5);
      deferred.push({ ops, x:RIGHT-63, top:y+13, label:() => "Guide p. " + guidePages.get(unit.code) });
      y += 22;
      rule(y);
    }
    start("Workshop procedure");
    y = wrapped(finishes.inner+"  |  "+finishes.outer,LEFT,y+10,100,11)+11;
    y = wrapped("Default finishes are shown above. Unit overrides are shown on each sheet. Confirm grain and any backing before pressing.",LEFT,y,100,10)+13;
    WORKSHOP_STEPS.forEach((step,i) => {
      y = wrapped((i+1)+". "+step,LEFT,y,99,10)+11;
    });
    for (const unit of units) {
      function unitPage(continued=false) {
        start(continued ? "Unit assembly guide (continued)" : "Unit assembly guide");
        text((unit.code + " / " + unit.room + " / " + unit.name).slice(0,90),LEFT,y+13,11,true);
        y = wrapped(unit.instruction,LEFT,y+33,100,9)+8;
      }
      unitPage();
      guidePages.set(unit.code,pages.length);
      for (const panel of unit.panels) {
        if (y+62 > 767) unitPage(true);
        band(y,19);
        text(panel.id+" / "+panel.panel,LEFT+5,y+13,9.5,true);
        y += 31;
        for (const [i,side] of panel.sides.entries()) {
          const laminate = panelFinish(panel,i,finishes);
          y = wrapped("Face "+(i===0 ? "A" : "B")+" - "+side+": "+laminate+(i===1 && panel.approvedHiddenReverse ? " (approved concealed reverse)" : ""),LEFT+5,y,100,9);
        }
        deferred.push({ops,x:LEFT+5,top:y,label:()=>Object.values(panel.sheets)
          .map(code=>code+" (p. "+sheetPages.get(code)+")").join("  /  ")});
        y += 13;
      }
    }
  }

  start();
  for (const group of groups) {
    ensure(92);
    roomLabel(group.name);
    for (const item of group.lines) {
      if (y + 88 > 786) {
        start();
        roomLabel(group.name + " (continued)");
      }
      const size = `${item.width} x ${item.height} ft`;
      const name = item.name.slice(0,Math.max(10,42-size.length));
      const detail = `${item.depth} in deep | ${TYPES[item.type][0]} | ${item.ends} finished ends`;
      dataRow(`${name} / ${size}`,item.counts,false,detail);
    }
    dataRow(pooled ? "Room standalone subtotal" : "Room subtotal (compatible faces)",group.counts,true);
    text("18 mm: "+group.plyBreakdown[0]+" carcass / "+group.plyBreakdown[1]+" shutters and fronts / "+
      group.plyBreakdown[2]+" internal customisation",LEFT+7,y+13,8.7,true);
    if (group.edgeBindingMm !== undefined) {
      text("18 mm ply edge binding: " + edgeBindingMetres(group.edgeBindingMm),LEFT+7,y+26,8.7);
    }
    y += 36;
  }
  ensure(215);
  text("Project totals",LEFT,y+16,14,true);
  y += 24;
  header();
  dataRow("Total sheets by material",totals,true);
  if (pooled && savings.length) dataRow("Sheets saved vs room-by-room",savings,false);
  text(`18 mm ply: ${totals[0]} sheets     |     ${BACK_PLY_MM} mm ply: ${totals[1]} sheets`,LEFT,y+20,11,true);
  text("18 mm breakdown: "+(plyBreakdown[0]||0)+" carcass / "+(plyBreakdown[1]||0)+
    " shutters and fronts / "+(plyBreakdown[2]||0)+" internal customisation",LEFT,y+35,9,true);
  text("18 mm ply edge binding required: " + edgeBindingMetres(edgeBindingMm),LEFT,y+52,11,true);
  text("All four edges, before waste allowance.",LEFT,y+67,9);
  y += 85;
  for (const note of OPTIONS) {
    const words = note.split(" ");
    let line = "";
    for (const word of words) {
      if ((line+" "+word).length > 105) {
        ensure(12); text(line,LEFT,y,8); y += 12; line = "";
      }
      line += (line ? " " : "") + word;
    }
    ensure(12); text(line,LEFT,y,8); y += 12;
  }

  const sets = layoutSets(boardGroups);
  for (const set of sets) {
    set.sheets.forEach((_,index) => drawSheet(describeSheet(set,index)));
  }
  if (sets.length) {
    start("Project sheet totals");
    header();
    dataRow("Total sheets by material",totals,true);
  if (pooled && savings.length) dataRow("Sheets saved vs room-by-room",savings,false);
    text("18 mm ply: " + totals[0] + " sheets  |  " + BACK_PLY_MM + " mm ply: " + totals[1] + " sheets",LEFT,y+20,11,true);
    y += 42;
    for (const [i,[,name]] of STOCK_SECTIONS.entries()) {
      text(name + ": " + (plyBreakdown[i] || 0) + " sheets",LEFT,y,10,true);
      y += 17;
    }
    if (pooled) { text("Project totals share compatible offcuts across confirmed rooms.",LEFT,y,9); y += 18; }
    text("Full laminate sheets by finish",LEFT,y+5,12,true);
    y += 20;
    for (const item of laminateOrder(boardGroups)) {
      if (y > 758) { start("Laminate sheet totals (continued)"); y += 6; }
      y = wrapped(item.type + " / " + item.finish + ": " + item.count + " full sheets",LEFT,y,100,10)+3;
    }
  }

  for (const link of deferred) {
    ops = link.ops;
    text(link.label(),link.x,link.top,8.5,true);
  }

  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i) => `${5+i*2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];
  pages.forEach((page,index) => {
    page.push(`${COLOURS.ink} rg BT /F1 9 Tf 1 0 0 1 ${LEFT} 28 Tm (Page ${index+1} of ${pages.length}) Tj ET`);
    const stream = page.join("\n") + "\n";
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6+index*2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
  });
  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object,i) => {
    offsets.push(output.length);
    output += `${i+1} 0 obj\n${object}\nendobj\n`;
  });
  const startxref = output.length;
  output += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  output += offsets.slice(1).map(n => `${String(n).padStart(10,"0")} 00000 n \n`).join("");
  output += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${startxref}\n%%EOF\n`;
  return new TextEncoder().encode(output);
}
