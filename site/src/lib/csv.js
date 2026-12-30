// A spreadsheet runs a text that starts with one of these as a formula. The apostrophe makes it plain text. A number is
// left as it is.
const FORMULA_START = /^[=+\-@\p{Cc}]/u;
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

const csvCell = (value) => {
  const raw = String(value ?? '');
  const text = FORMULA_START.test(raw) && !PLAIN_NUMBER.test(raw) ? `'${raw}` : raw;

  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

// `header` is the list of column names, and every row has its values in that order.
export const toCsv = (header, rows) => `${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')}\n`;
