import { MATERIALS, TYPES, OPTIONS, estimate } from "./estimate.mjs";
import { readQuotation } from "./quote.mjs";
import { reportPdf } from "./report.mjs";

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
      } else if (!["room","name"].includes(key)) {
        input.type = "number";
        input.step = "any";
        input.min = "0";
      } else {
        input.maxLength = key === "room" ? 64 : 90;
      }
      input.value = row[key];
      input.addEventListener("input",() => {
        row[key] = ["type","room","name"].includes(key) ? input.value : Number(input.value);
        invalidate();
      });
      td.append(input);
      tr.append(td);
    };
    field("room","room");
    field("name","name");
    field("width","width in feet");
    field("height","height in feet");
    field("depth","depth in inches");
    field("type","construction",Object.entries(TYPES).map(([key,[label]]) => [key,label]));
    field("ends","finished ends",[[0,"0"],[1,"1"],[2,"2"]]);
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

function renderReport(result) {
  $("summary").replaceChildren();
  result.totals.forEach((count,i) => {
    const stat = create("div");
    stat.className = "stat";
    stat.append(create("strong",count),create("span",MATERIALS[i] + " sheets"));
    $("summary").append(stat);
  });
  $("results").replaceChildren();
  for (const group of result.groups) {
    const section = create("section");
    section.className = "group";
    section.append(create("h3",group.name));
    const wrap = create("div"), table = create("table"), header = create("tr"), body = create("tbody");
    wrap.className = "table-wrap";
    ["Unit", "Quoted size", ...MATERIALS].forEach(name => header.append(create("th",name)));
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
      item.name, `${item.width}′ × ${item.height}′`, ...item.counts,
    ]);
    addRow(["Room subtotal","",...group.counts],true);
    wrap.append(table);
    section.append(wrap);
    $("results").append(section);
  }
  $("output").hidden = false;
  $("output").scrollIntoView({behavior:"smooth",block:"start"});
}

$("file").addEventListener("change",async event => {
  const file = event.target.files[0];
  if (!file || state.busy) return;
  const status = $("status");
  $("source").hidden = true;
  $("source-text").textContent = "";
  status.classList.remove("warning");
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
    status.textContent = "Choose a quotation in PDF format.";
    return;
  }
  state.busy = true;
  $("file").disabled = true;
  $("add").disabled = true;
  $("calculate").disabled = true;
  status.textContent = "Reading quotation…";
  try {
    const { rows, lines, pageCount } = await readQuotation(file);
    $("source-text").textContent = lines.join("\n");
    $("source").hidden = !lines.length;
    if (!rows.length) {
      throw Error(lines.length ? "No size rows were recognised. Check the extracted text and add units manually."
        : "This PDF has no selectable text. Use a text-based PDF or add units manually.");
    }
    const seq = rows.length > 1 && rows.every((row,index) => row.ref === rows[0].ref + index);
    state.rows = rows;
    $("project").value = file.name.replace(/\.pdf$/i,"").slice(0,84);
    invalidate();
    status.textContent = `Imported ${rows.length} units from ${pageCount} page${pageCount === 1 ? "" : "s"}. Review assumed depths and construction. ${seq ? "" : "Check item numbering for missed rows. "}${rows.some(r=>r.room === "Room to confirm") ? "Some rooms need confirmation." : ""}`.trim();
  } catch (error) {
    status.classList.add("warning");
    status.textContent = error.message || "Could not read the PDF. You can add units manually.";
  } finally {
    state.busy = false;
    $("file").disabled = false;
    $("file").value = "";
    $("add").disabled = false;
    renderInputs();
  }
});

$("add").onclick = () => {
  state.rows.push({room:"",name:"",width:"",height:"",depth:22,type:"cabinet",ends:2});
  invalidate();
  renderInputs();
  $("units").lastElementChild.querySelector("input").focus();
};

$("calculate").onclick = () => {
  invalidate();
  if (!state.rows.length) return;
  const result = estimate(state.rows);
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
  const bytes = reportPdf({title,...state.result});
  const url = URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));
  const link = create("a");
  link.href = url;
  link.download = `${title.replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,"") || "Quotation"}-Material-Schedule.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};

for (const note of OPTIONS) $("assumptions").append(create("li",note));
