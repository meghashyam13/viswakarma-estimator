import { MATERIALS, OPTIONS, TYPES } from "./estimate.mjs";

const PAGE_W = 595, PAGE_H = 842, LEFT = 42, RIGHT = PAGE_W - 42;
const safe = text => String(text).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[×]/g,"x").replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/·/g,"-")
  .replace(/[–—]/g,"-").replace(/[^\x20-\x7e]/g,"?").replace(/[\\()]/g,"\\$&");

export function reportPdf({ title, groups, totals }) {
  const pages = [];
  let ops, y;
  const text = (value,x,top,size=10,bold=false) => {
    ops.push(`0.11 0.19 0.16 rg BT /${bold ? "F2" : "F1"} ${size} Tf 1 0 0 1 ${x} ${PAGE_H-top} Tm (${safe(value)}) Tj ET`);
  };
  const band = (top, height, fill="0.92 0.95 0.92") => {
    ops.push(`${fill} rg ${LEFT} ${PAGE_H-top-height} ${RIGHT-LEFT} ${height} re f`);
  };
  const rule = top => ops.push(`0.82 0.86 0.83 RG 0.5 w ${LEFT} ${PAGE_H-top} m ${RIGHT} ${PAGE_H-top} l S`);
  const cols = [LEFT+7, 280, 337, 391, 470];
  function start() {
    ops = [];
    pages.push(ops);
    text("VISWAKARMA CREATIVE SPACES", LEFT, 46, 10, true);
    text("Room-wise material schedule", LEFT, 76, 23, true);
    text(title.slice(0,84), LEFT, 98, 11);
    text("Estimated 4 x 8 ft sheets", LEFT, 116, 9);
    y = 135;
  }
  function ensure(height) { if (y + height > 786) start(); }
  function header() {
    band(y,23);
    ["Unit / size", ...MATERIALS].forEach((t,i) => text(t,cols[i],y+15,8.5,true));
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
  start();
  for (const group of groups) {
    ensure(92);
    roomLabel(group.name);
    for (const item of group.lines) {
      if (y + 56 > 786) {
        start();
        roomLabel(group.name + " (continued)");
      }
      const size = `${item.width} x ${item.height} ft`;
      const name = item.name.slice(0,Math.max(10,42-size.length));
      const detail = `${item.depth} in deep | ${TYPES[item.type][0]} | ${item.ends} finished ends`;
      dataRow(`${name} / ${size}`,item.counts,false,detail);
    }
    dataRow("Room subtotal (shared offcuts)",group.counts,true);
    y += 9;
  }
  ensure(190);
  text("Project totals",LEFT,y+16,14,true);
  y += 24;
  header();
  dataRow("Total sheets by material",totals,true);
  text(`18 mm ply: ${totals[0]} sheets     |     6 mm ply: ${totals[1]} sheets`,LEFT,y+20,11,true);
  y += 39;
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

  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i) => `${5+i*2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];
  pages.forEach((page,index) => {
    page.push(`0.11 0.19 0.16 rg BT /F1 9 Tf 1 0 0 1 ${LEFT} 28 Tm (Page ${index+1} of ${pages.length}) Tj ET`);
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
