import { MATERIALS } from "./estimate.mjs?v=15";

const EDGE_ROLL_METRES = 50;
const EDGE_ROLL_MM = EDGE_ROLL_METRES * 1000;
const EDGE_ROLL_RATE = 1700;
const SHEET_RATES = [4000, 2400, 600, 2000];
const numberInIndia = new Intl.NumberFormat("en-IN");
export const COST_HEADERS = ["Material", "Purchase quantity", "Unit rate", "Amount"];

export function formatRupees(amount, prefix = "₹") {
  return prefix + numberInIndia.format(amount);
}

export function materialCost(totals, edgeBindingMm) {
  const lines = MATERIALS.map((material,index) => ({
    material, quantity: totals[index], unit: "sheet", rate: SHEET_RATES[index],
    amount: totals[index] * SHEET_RATES[index],
  }));
  // Ignore sub-micrometre floating-point differences at exact roll boundaries.
  const rollCount = Math.ceil((edgeBindingMm - 1e-6) / EDGE_ROLL_MM) || 0;
  lines.push({
    material: "Edge binding (" + EDGE_ROLL_METRES + " m rolls)",
    quantity: rollCount, unit: "roll", rate: EDGE_ROLL_RATE, amount: rollCount * EDGE_ROLL_RATE,
  });
  return {
    lines, total: lines.reduce((sum,line) => sum + line.amount, 0),
    purchasedEdgeMetres: rollCount * EDGE_ROLL_METRES,
  };
}

export function materialCostRow(line, currencyPrefix) {
  return [
    line.material,
    line.quantity + " " + line.unit + (line.quantity === 1 ? "" : "s"),
    formatRupees(line.rate,currencyPrefix) + " / " + line.unit,
    formatRupees(line.amount,currencyPrefix),
  ];
}
