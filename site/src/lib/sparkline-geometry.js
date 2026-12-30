// Prices divided by each other differ in their last digits, which must not look like a move.
const FLAT_TOLERANCE = 1e-10;

const round = (value) => Math.round(value * 100) / 100;

// The line of a small chart. A value that is not a number leaves a gap. `positions`, such as years, say where each value
// is on the line; without them the values are evenly spaced.
export function sparklineGeometry(series, width = 96, height = 24, padding = 3, positions) {
  const values = (Array.isArray(series) ? series : []).map((value) => (Number.isFinite(value) ? value : null));
  const known = values.filter((value) => value !== null);

  if (known.length === 0) {
    return null;
  }

  const min = Math.min(...known);
  const max = Math.max(...known);
  const isFlat = max - min <= Math.max(Math.abs(max), Math.abs(min)) * FLAT_TOLERANCE;
  const plotWidth = width - padding * 2;
  const plotHeight = height - padding * 2;
  const at = positions ?? values.map((_, index) => index);
  const span = at.at(-1) - at[0];
  let path = '';
  let start = null;
  let end = null;

  values.forEach((value, index) => {
    if (value === null) {
      return;
    }

    const x = round(values.length === 1 ? width / 2 : padding + ((at[index] - at[0]) * plotWidth) / span);
    const y = round(isFlat ? height / 2 : padding + ((max - value) * plotHeight) / (max - min));
    const isKnown = (other) => typeof values[other] === 'number';

    path += `${isKnown(index - 1) ? 'L' : 'M'}${x},${y}`;

    // A move alone draws nothing. A line without length draws a dot, because the line has round ends.
    if (!isKnown(index - 1) && !isKnown(index + 1)) {
      path += 'h0';
    }

    end = { x, y };
    start ??= end;
  });

  const change = isFlat ? 0 : known.at(-1) - known[0];

  return { tone: change > 0 ? 'gain' : change < 0 ? 'loss' : 'flat', path, start, end };
}
