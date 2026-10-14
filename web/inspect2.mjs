import ExcelJS from "exceljs";

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(process.argv[2]);
const ws = wb.worksheets[0];

const colName = (n) => {
  let s = "";
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};

console.log("=== СТРОКИ 16-44 (все непустые ячейки) ===");
for (let r = 16; r <= 44; r++) {
  const row = ws.getRow(r);
  const cells = [];
  for (let c = 1; c <= ws.columnCount; c++) {
    const cell = row.getCell(c);
    let v = cell.value;
    if (v && typeof v === "object") {
      if (v.richText) v = v.richText.map((t) => t.text).join("");
      else if (v.text) v = v.text;
      else if (v.result !== undefined) v = v.result;
    }
    if (v === null || v === undefined || String(v).trim() === "") continue;
    cells.push(`${colName(c)}${r}="${String(v).replace(/\n/g, "⏎").slice(0, 90)}"`);
  }
  console.log(`r${r}:`, cells.join(" | ") || "(пусто)");
}
