import { MATERIALS, TYPES, OPTIONS, STOCK_SECTIONS, edgeBindingMetres, estimate, quotationRows } from "./estimate.mjs?v=15";
import { looksLikeFloorPlan, readQuotation } from "./quote.mjs?v=15";
import { reportPdf } from "./report.mjs?v=17";
import { COST_HEADERS, formatRupees, materialCost, materialCostRow } from "./material-cost.mjs?v=16";
import { renderCutPreview } from "./cut-preview.mjs?v=15";

import { finishNames, laminateOrder, panelFinish, WORKSHOP_STEPS, workshopIndex } from "./workshop.mjs?v=15";

import { renderNearbyChecks, setupReferenceTable } from "./reference-preview.mjs?v=15";

const $ = id => document.getElementById(id);
const create = (tag,text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
};
const state = { rows: [], result: null, busy: false };

function invalidate() {
  state.result = null;
  $("output").hidden = true;
  $("validation").textContent = "";
  for (const row of $("units").children) row.classList.remove("invalid");
}

function renderInputs() {
  $("units").replaceChildren();
  state.rows.forEach((row,index) => {
    const tr = create("tr");
    tr.dataset.index = index;
    const field = (key,label,options) => {
      const td = create("td");
      const input = create(options ? "select" : "input");
      input.setAttribute("aria-label", `Unit ${index+1} ${label}`);
      if (options) {
        for (const [value,text] of options) {
          const option = create("option",text);
          option.value = value;
          input.append(option);
        }
      } else if (!["room","name","innerFinish","outerFinish"].includes(key)) {
        input.type = "number";
        input.step = "any";
        input.min = "0";
      } else {
        input.maxLength = key === "room" ? 64 : 90;
      }
      input.value = key === "ends" && row.ends === 1 ? (row.endSide || "Left") : row[key] ?? (key === "qty" ? 1 : "");
      if (key === "qty") {
        input.min = "1";
        input.max = "60";
        input.step = "1";
        input.disabled = row.type !== "internal";
      }
      input.addEventListener("input",() => {
        if (key === "ends" && ["Left","Right"].includes(input.value)) {
          row.ends = 1;
          row.endSide = input.value;
        } else {
          row[key] = ["type","room","name","innerFinish","outerFinish"].includes(key) ? input.value : Number(input.value);
        }
        if (key === "type") tr.querySelector("[data-internal-qty]").disabled = row.type !== "internal";
        invalidate();
      });
      if (key === "qty") input.dataset.internalQty = "";
      td.append(input);
      tr.append(td);
    };
    field("room","room");
    field("name","name");
    field("width","width in feet");
    field("height","height in feet");
    field("depth","depth in inches");
    field("type","construction",Object.entries(TYPES).map(([key,[label]]) => [key,label]));
    field("ends","finished ends",[[0,"None"],["Left","Left only"],["Right","Right only"],[2,"Both"]]);
    field("innerFinish","inner finish override");
    field("outerFinish","outer finish override");
    field("qty","internal panel quantity");
    const actions = create("td");
    const remove = create("button","×");
    remove.type = "button";
    remove.className = "remove";
    remove.setAttribute("aria-label",`Remove unit ${index+1}`);
    remove.onclick = () => {
      state.rows.splice(index,1);
      invalidate();
      renderInputs();
    };
    actions.append(remove);
    tr.append(actions);
    $("units").append(tr);
  });
  $("empty").hidden = state.rows.length > 0;
  $("units-wrap").hidden = !state.rows.length;
  $("calculate").disabled = state.busy || !state.rows.length;
}

function renderMaterialCost(result) {
  const cost = materialCost(result.totals,result.edgeBindingMm);
  const table = $("material-cost");
  const heading = create("tr");
  for (const label of COST_HEADERS) {
    const cell = create("th",label);
    cell.scope = "col";
    heading.append(cell);
  }
  table.tHead.replaceChildren(heading);
  const body = table.tBodies[0];
  body.replaceChildren();
  for (const line of cost.lines) {
    const row = create("tr");
    for (const value of materialCostRow(line)) row.append(create("td",value));
    body.append(row);
  }
  $("material-cost-total").textContent = formatRupees(cost.total);
  $("material-cost-edge").textContent = "Edge binding: " + edgeBindingMetres(result.edgeBindingMm) +
    " required for 18 mm ply. Purchase " + cost.purchasedEdgeMetres + " m in whole rolls.";
}

function renderReport(result) {
  $("summary").replaceChildren();
  result.totals.forEach((count,i) => {
    const stat = create("div");
    stat.className = "stat";
    stat.append(create("strong",count),create("span",MATERIALS[i] + " sheets"));
    if (result.savings[i]) stat.append(create("span",result.savings[i] + " saved vs room-by-room"));
    $("summary").append(stat);
  });
  $("ply-breakdown").textContent = STOCK_SECTIONS.map(([,name],i) => name+" · "+result.plyBreakdown[i]).join("  |  ");
  $("edge-binding-total").textContent = edgeBindingMetres(result.edgeBindingMm);
  renderMaterialCost(result);
  const poolMessages = [];
  if (result.pooled) poolMessages.push("Project totals include shared sheets. Room subtotals are standalone estimates.");
  if (result.missingSharingFinishes) poolMessages.push("Enter missing laminate finish SKUs to check for more savings across rooms.");
  $("pool-note").textContent = poolMessages.join(" ");
  $("pool-note").hidden = !poolMessages.length;
  $("results").replaceChildren();
  for (const group of result.groups) {
    const section = create("section");
    section.className = "group";
    section.append(create("h3",group.name));
    const wrap = create("div"), table = create("table"), header = create("tr"), body = create("tbody");
    wrap.className = "table-wrap";
    ["Unit", "Quoted size", ...STOCK_SECTIONS.map(([,name])=>name), ...MATERIALS.slice(1), "18 mm ply edge binding"].forEach(name => header.append(create("th",name)));
    const head = create("thead");
    head.append(header);
    table.append(head,body);
    const addRow = (values, subtotal = false) => {
      const tr = create("tr");
      if (subtotal) tr.className = "subtotal";
      values.forEach(value => tr.append(create("td",value)));
      body.append(tr);
    };
    for (const item of group.lines) addRow([
      item.name, `${item.width}′ × ${item.height}′`, ...item.plyBreakdown, ...item.counts.slice(1), edgeBindingMetres(item.edgeBindingMm),
    ]);
    addRow([result.pooled ? "Room standalone subtotal" : "Room subtotal","",...group.plyBreakdown,...group.counts.slice(1),
      edgeBindingMetres(group.edgeBindingMm)],true);
    wrap.append(table);
    section.append(wrap);
    $("results").append(section);
  }
  renderNearbyChecks(result.groups,readEstimateOptions());
  renderWorkshop(result.groups,result.boardGroups);
  renderCutPreview(result.boardGroups,selectedFinishes(),result.groups);
  $("output").hidden = false;
  $("output").scrollIntoView({behavior:"smooth",block:"start"});
}

function selectedFinishes() {
  return finishNames($("inner-finish").value,$("outer-finish").value);
}

function renderWorkshop(groups,boardGroups) {
  const names = selectedFinishes();
  $("finish-legend").textContent = names.inner + " | " + names.outer +
    ". Enter the approved finish references above before production.";
  const order = $("laminate-order");
  order.replaceChildren();
  for (const item of laminateOrder(boardGroups)) {
    order.append(create("li",item.type+" · "+item.finish+" · "+item.count+" full sheets"));
  }
  $("workshop-units").replaceChildren();
  for (const unit of workshopIndex(groups,boardGroups)) {
    const detail = create("details");
    detail.className = "workshop-unit";
    detail.append(create("summary",unit.code + " · " + unit.room + " · " + unit.name),create("p",unit.instruction));
    const wrapper = create("div");
    wrapper.className = "table-wrap";
    const table = create("table"), head = create("thead"), row = create("tr");
    table.className = "workshop-table";
    for (const title of ["Panel ID / position","Face A","Face B","Sheets"]) row.append(create("th",title));
    head.append(row);
    const body = create("tbody");
    for (const panel of unit.panels) {
      const tr = create("tr");
      const faces = panel.sides.map((side,i) => side + " · " +
        panelFinish(panel,i,names) + (i === 1 && panel.approvedHiddenReverse ? " (approved concealed reverse)" : ""));
      for (const cell of [panel.id + " · " + panel.panel,...faces,Object.values(panel.sheets).join(" / ")]) {
        tr.append(create("td",cell));
      }
      body.append(tr);
    }
    table.append(head,body);
    wrapper.append(table);
    detail.append(wrapper);
    $("workshop-units").append(detail);
  }
}

function showImportedRows(rows, sourceDescription) {
  const status = $("status");
  const missing = rows.filter(r => !r.width || !r.height).length;
  const numbered = rows.filter(r => r.ref !== null);
  const gaps = numbered.some((row,i) => i && row.ref > numbered[i-1].ref + 1);
  const unassigned = rows.some(r => r.room === "Room to confirm");
  state.rows = rows;
  $("plan-help").hidden = true;
  invalidate();
  status.classList.toggle("warning", Boolean(missing || gaps || unassigned));
  status.textContent = [
    "Imported " + rows.length + " " + (rows.length === 1 ? "unit" : "units") + sourceDescription + ".",
    missing ? "Enter the missing width and height for " + missing + " " + (missing === 1 ? "unit." : "units.") : "",
    gaps ? "Check item numbering for missed rows." : "",
    unassigned ? "Some rooms need confirmation." : "",
    "Review all dimensions, depths, and construction."
  ].filter(Boolean).join(" ");
  renderInputs();
}

function showPlanHelpIfNeeded(lines) {
  $("plan-help").hidden = !looksLikeFloorPlan(lines);
  if ($("plan-help").hidden) return false;
  $("status").classList.add("warning");
  $("status").textContent = "This looks like a floor plan. Use the Plan Estimator for drawing measurements, or upload a cabinet quotation here.";
  return true;
}

$("file").addEventListener("change",async event => {
  const file = event.target.files[0];
  if (!file || state.busy) return;
  const status = $("status");
  $("plan-help").hidden = true;
  $("source").open = false;
  $("source-text").value = "";
  status.classList.remove("warning");
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
    status.textContent = "Choose a quotation in PDF format.";
    return;
  }
  state.busy = true;
  $("file").disabled = true;
  $("add").disabled = true;
  $("import-text").disabled = true;
  $("calculate").disabled = true;
  status.textContent = "Reading quotation…";
  try {
    const { rows, lines, pageCount } = await readQuotation(file);
    $("source-text").value = lines.join("\n");
    if (showPlanHelpIfNeeded(lines)) return;
    if (!rows.length) {
      $("source").open = true;
      throw Error(lines.length ? "The PDF text was read, but no cabinet rows were identified. Edit the text below and choose Import text."
        : "This PDF has no selectable text. Paste the quoted cabinet rows or add units manually.");
    }
    $("project").value = file.name.replace(/\.pdf$/i,"").slice(0,84);
    showImportedRows(rows, " from " + pageCount + (pageCount === 1 ? " page" : " pages"));
  } catch (error) {
    status.classList.add("warning");
    status.textContent = error.message || "Could not read the PDF. You can add units manually.";
  } finally {
    state.busy = false;
    $("file").disabled = false;
    $("file").value = "";
    $("add").disabled = false;
    $("import-text").disabled = false;
    renderInputs();
  }
});

$("import-text").onclick = () => {
  const lines = $("source-text").value.split(/\r?\n/);
  if (showPlanHelpIfNeeded(lines)) return;
  const rows = quotationRows(lines);
  if (!rows.length) {
    $("status").classList.add("warning");
    $("status").textContent = "No cabinet rows found in the pasted text. Use one cabinet per line, with its width and height where available.";
    return;
  }
  showImportedRows(rows, " from the text");
  $("source").open = false;
};

$("add").onclick = () => {
  state.rows.push({room:"",name:"",width:"",height:"",depth:22,type:"cabinet",ends:2});
  invalidate();
  renderInputs();
  $("units").lastElementChild.querySelector("input").focus();
};

function readEstimateOptions() {
  return {
    inner:$("inner-finish").value, outer:$("outer-finish").value,
    rotateLoftBacks:$("rotate-loft-backs").checked,
    allowHiddenReverse:$("hidden-reverse").checked,
    reuseAcrossRooms:$("reuse-across-rooms").checked,
  };
}
setupReferenceTable(readEstimateOptions);

$("calculate").onclick = () => {
  invalidate();
  if (!state.rows.length) return;
  const result = estimate(state.rows,readEstimateOptions());
  if (result.errors.length) {
    for (const {index} of result.errors) $("units").children[index].classList.add("invalid");
    const error = result.errors[0];
    $("validation").textContent = `Unit ${error.index+1}. ${error.message}`;
    $("units").children[error.index].querySelector("input").focus();
    return;
  }
  state.result = result;
  renderReport(result);
};

$("download").onclick = () => {
  if (!state.result) return;
  const title = $("project").value.trim() || "Quotation";
  const bytes = reportPdf({title,...state.result,finishes:selectedFinishes()});
  const url = URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));
  const link = create("a");
  link.href = url;
  link.download = `${title.replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,"") || "Quotation"}-Material-Schedule.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};

for (const field of ["inner-finish","outer-finish","rotate-loft-backs","hidden-reverse","reuse-across-rooms"]) $(field).addEventListener("change",() => {
  if (state.result) invalidate();
});
for (const step of WORKSHOP_STEPS) $("workshop-steps").append(create("li",step));
for (const note of OPTIONS) $("assumptions").append(create("li",note));
