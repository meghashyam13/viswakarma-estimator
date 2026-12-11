import { quotationRows } from "./estimate.mjs?v=15";

const PDF_BUILD = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build";

export function looksLikeFloorPlan(lines) {
  const text = lines.join("\n");
  // Pricing headings take precedence for quotations with an attached plan.
  if (/\b(?:quotation|bill of quantities|price per unit|grand total|subtotal)\b|₹/i.test(text)) return false;
  if (/^\s*(?:(?:ground|first|second|typical|proposed)\s+)?floor\s+plan\b/im.test(text)) return true;
  const planLabels = [
    /^\s*(?:UP|DN|DOWN)\s*$/im,
    /^\s*(?:MAIN\s+)?GATE\b/im,
    /\b(?:GODOWN|SETBACK|STAIRCASE|PLOT BOUNDARY)\b/i,
  ];
  return planLabels.filter(label => label.test(text)).length >= 2;
}

export function textLines(content) {
  const lines = [];
  for (const item of content.items) {
    if (!item.str?.trim()) continue;
    const [, , , , x, y] = item.transform;
    let line = lines.find(l => Math.abs(l.y-y) < 2);
    if (!line) {
      line = {y, pieces:[]};
      lines.push(line);
    }
    line.pieces.push({x,end:x + (item.width || 0),value:item.str});
  }
  return lines.sort((a,b) => b.y-a.y).map(l => {
    const pieces = l.pieces.sort((a,b) => a.x-b.x);
    return pieces.map((piece,i) => {
      const separator = !i ? "" : piece.x-pieces[i-1].end > 10 ? "\t" : " ";
      return separator + piece.value.trim();
    }).join("");
  });
}

export async function readQuotation(file) {
  const lib = await import(PDF_BUILD + "/pdf.min.mjs");
  lib.GlobalWorkerOptions.workerSrc = PDF_BUILD + "/pdf.worker.min.mjs";
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  try {
    const pdf = await task.promise;
    const lines = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      lines.push(...textLines(await page.getTextContent()));
    }
    return { rows: quotationRows(lines), lines, pageCount: pdf.numPages };
  } finally {
    await task.destroy();
  }
}
