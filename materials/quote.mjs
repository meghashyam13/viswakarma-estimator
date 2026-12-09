import { quotationRows } from "./estimate.mjs";

const PDF_BUILD = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build";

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
    line.pieces.push({x,value:item.str});
  }
  return lines.sort((a,b) => b.y-a.y).map(l =>
    l.pieces.sort((a,b) => a.x-b.x).map(p => p.value).join(" "));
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
