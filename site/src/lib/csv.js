const csvCell = (value) => {
  const text = String(value ?? '');

  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

// `header` is the list of column names, and every row has its values in that order.
export const toCsv = (header, rows) => `${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')}\n`;
