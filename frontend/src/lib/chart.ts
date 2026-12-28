// Pure geometry for the dashboard charts.
export type XY = [x: number, y: number];

// A smooth path through the points that never rises above or dips below neighbouring values
// (monotone cubic interpolation, Fritsch-Carlson). Points must have increasing x.
export function monotonePath(points: XY[]): string {
  const slopes = points.slice(1).map(([x, y], index) => (y - points[index][1]) / (x - points[index][0]));
  const tangents = points.map((_, index) => {
    const [before, after] = [slopes[index - 1], slopes[index]];
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    // Flat at a peak, a dip or a plateau; otherwise no steeper than three times the gentler side.
    if (before * after <= 0) return 0;
    return Math.sign(before) * Math.min(Math.abs(before + after) / 2, 3 * Math.abs(before), 3 * Math.abs(after));
  });
  const n = (value: number) => Number(value.toFixed(2));
  return points.map(([x, y], index) => {
    if (!index) return `M${n(x)},${n(y)}`;
    const [px, py] = points[index - 1];
    const third = (x - px) / 3;
    return `C${n(px + third)},${n(py + tangents[index - 1] * third)} ${n(x - third)},${n(y - tangents[index] * third)} ${n(x)},${n(y)}`;
  }).join('');
}

// Neighbouring points that have a value. A day with nothing logged starts a new run, so it stays a gap.
export function runs<T extends { value: number | null }>(points: T[]): (T & { value: number; index: number })[][] {
  const found: (T & { value: number; index: number })[][] = [];
  points.forEach((point, index) => {
    const { value } = point;
    if (value === null) return;
    if (index && points[index - 1].value !== null) found.at(-1)!.push({ ...point, value, index });
    else found.push([{ ...point, value, index }]);
  });
  return found;
}

// Round axis values that cover a range.
export function ticks(low: number, high: number): number[] {
  const rough = (high - low) / 4 || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * [1, 2, 5, 10].find(factor => factor * power >= rough)!;
  const first = Math.floor(low / step) * step;
  const count = Math.ceil((high - first) / step - 1e-9);
  return Array.from({ length: count + 1 }, (_, index) => Number((first + index * step).toFixed(4)));
}

export function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

// Days in blocks of seven, counted back from the last day.
export function weekBlocks(days: string[]): string[][] {
  const blocks: string[][] = [];
  for (let stop = days.length; stop > 0; stop -= 7) blocks.unshift(days.slice(Math.max(0, stop - 7), stop));
  return blocks;
}
