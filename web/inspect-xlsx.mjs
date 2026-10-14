import ExcelJS from "exceljs";

const path = process.argv[2];
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(path);

console.log("=== ЛИСТЫ ===");
wb.eachSheet((ws) => {
  console.log(`- "${ws.name}": ${ws.rowCount} строк × ${ws.columnCount} колонок`);
});

const ws = wb.worksheets[0];
console.log("\n=== MERGED (первые 20) ===");
const merges = [];
ws.model.merges?.forEach((m) => merges.push(m));
console.log(merges.slice(0, 20));

console.log("\n=== ЯЧЕЙКИ (строки 1-25, колонки 1-10) ===");
for (let r = 1; r <= Math.min(25, ws.rowCount); r++) {
  const row = ws.getRow(r);
  const cells = [];
  for (let c = 1; c <= Math.min(10, ws.columnCount); c++) {
    const cell = row.getCell(c);
    let v = cell.value;
    if (v && typeof v === "object") {
      if (v.richText) v = v.richText.map((t) => t.text).join("");
      else if (v.text) v = v.text + (v.hyperlink ? ` [${v.hyperlink}]` : "");
      else if (v.result !== undefined) v = v.result;
    }
    const s = v === null || v === undefined ? "" : String(v).replace(/\n/g, "⏎");
    cells.push(`[${c}]${s === "" ? "" : s.slice(0, 60)}`);
  }
  console.log(`r${r}:`, cells.filter((x) => !x.endsWith("]")).join(" | ") || "(пусто)");
}
