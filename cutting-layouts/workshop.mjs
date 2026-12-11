import { describeSheet, layoutSets } from "./cut-layout.mjs?v=15";

export const WORKSHOP_STEPS = [
  "Use the unit code in this index. M1, M2 and M3 run left to right when facing the cabinet. Main and Upper are separate assemblies.",
  "Before cutting, identify the whole plywood sheet by its board code. Apply a single unspliced laminate sheet to each face marked IL or OL. Match the approved finish and grain before pressing.",
  "Cut the laminated board using the plywood drawing viewed from Face A. Face B laminate drawings are mirrored for identification. Label each finished piece with its full panel ID and sort by room, unit and module.",
  "Dry-fit the sides, top and bottom; check square before fixing the back. Fit the shelves and drawers, then align the shutters or profile fronts.",
  "Check the hardware instructions for hinge cups, runners and fixings. Confirm cut order, edge banding and mounting at the workshop before production.",
];

export function finishNames(inner="", outer="") {
  return {
    inner: inner.trim() ? "IL · " + inner.trim() : "IL · Inner laminate 0.8 mm",
    outer: outer.trim() ? "OL · " + outer.trim() : "OL · Outer laminate 1 mm or thicker",
  };
}

function orientation(panel, partition) {
  if (/Shutter|Drawer front/.test(panel)) return ["Room-facing front", "Cabinet-facing reverse"];
  if (/Front face|Back face/.test(panel)) return ["Exposed face", "Partition cavity"];
  if (/Left side|Right side/.test(panel)) return [partition ? "Outside end" : "Inside of box", partition ? "Partition cavity" : "Outside of box"];
  if (/Drawer bottom|Shelf|Bottom/.test(panel)) return ["Top face", "Underside"];
  if (/Drawer back/.test(panel)) return ["Inside of drawer", "Outside of drawer"];
  if (/Back$/.test(panel)) return ["Inside of box", "Wall side"];
  return ["Underside", "Top face"];
}

const UNIT_STEPS = {
  internal:"Sort these separately specified internal panels by unit and panel ID. Confirm their orientation and fixing points against the cabinet drawing.",
  fronts:"Sort the shutters by module and dry-fit their handing and swing. Confirm hinge positions before drilling.",
  sink:"Keep the plumbing opening clear. Confirm sink clearance and cabinet support before fitting shutters.",
  profile:"Assemble and square the carcass first. Fit the separately specified profile and glass front after checking its clearances.",
  tandem:"Assemble each drawer by its numbered front, bottom and back. Follow the selected runner system for hole and setback dimensions.",
  partition:"Assemble and square the frame first. Identify each exposed face, then verify the site anchorage and any upper modules against the drawing.",
  wardrobe:"Dry-fit and square each Main module before joining modules left to right. Fit the Upper modules separately, then align shutters.",
  loft:"Dry-fit the box and check its fixing and opening clearances before fitting the loft shutters.",
};

export function workshopIndex(groups, boardGroups=groups) {
  const pieces = new Map();
  for (const set of layoutSets(boardGroups)) set.sheets.forEach((_,index) => {
    const sheet = describeSheet(set,index);
    for (const part of sheet.parts) {
      if (!pieces.has(part.panelId)) pieces.set(part.panelId, { panel:part.panel, refs:{}, finishes:part.faces, finishRefs:part.finishRefs, approvedHiddenReverse:part.approvedHiddenReverse });
      const entry = pieces.get(part.panelId);
      entry.refs[set.materialIndex] = sheet.code;
    }
  });
  return groups.flatMap(group => group.lines.map(line => {
    const panels = [...pieces.entries()].filter(([id]) => id.startsWith(line.code+"-"));
    return {
      code:line.code, name:line.name, room:group.name,
      instruction:UNIT_STEPS[line.type] || "Square the carcass, fit the back and shelves shown, then align the fronts. Confirm the mounting details before installation.",
      panels:panels.map(([id,part]) => {
        const partition = line.type === "partition";
        const sides = orientation(part.panel,partition);
        return { id, panel:part.panel, sheets:part.refs, sides, finishes:part.finishes, finishRefs:part.finishRefs, approvedHiddenReverse:part.approvedHiddenReverse };
      }).sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true})),
    };
  }));
}

export function panelFinish(panel, index, defaults) {
  const code = panel.finishes[index];
  if (!code) return "No laminate allocated";
  if (panel.finishRefs[index]) return code+" · "+panel.finishRefs[index];
  return code === "OL" ? defaults.outer : defaults.inner;
}

export function laminateOrder(groups) {
  const order = new Map();
  for (const set of layoutSets(groups)) for (const sheet of set.sheets) {
    const face = sheet.appliedFace;
    if (face === undefined) continue;
    const type = sheet.faces[face], finish = sheet.finishRefs[face] || "Confirm finish";
    const key = JSON.stringify([type,finish]);
    if (!order.has(key)) order.set(key,{type,finish,count:0});
    order.get(key).count++;
  }
  return [...order.values()];
}
