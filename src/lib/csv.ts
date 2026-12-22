/** Reads CSV as described in RFC 4180: quoted cells may hold commas, line breaks and doubled quotes. */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell);
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some((value) => value.trim())) rows.push(row);
    row = [];
  };
  for (let i = 0; i < input.length; i++) {
    const character = input[i];
    if (quoted) {
      if (character !== '"') cell += character;
      else if (input[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (character === '"' && cell === "") quoted = true;
    else if (character === ",") endCell();
    else if (character === "\n") endRow();
    else if (character !== "\r") cell += character;
  }
  endRow();
  return rows;
}

/**
 * A spreadsheet runs a cell that starts with one of these as a formula. Anyone who can add a contact chooses its name,
 * so a leading apostrophe marks it as text. A phone number written "+977 9812345678" isn't a formula and stays as it is.
 */
const isFormula = (value: string) => /^[=+\-@\t\r]/.test(value) && !/^\+\d{1,3} \d{10}$/.test(value);

function toCell(value: string | number | null): string {
  if (value === null) return "";
  const text = typeof value === "string" && isFormula(value) ? `'${value}` : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Starts with a byte order mark. Without it, Excel reads names such as "सीता" as garbage. */
export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  return `\uFEFF${[header, ...rows].map((row) => row.map(toCell).join(",")).join("\r\n")}\r\n`;
}
