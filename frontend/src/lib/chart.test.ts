import { describe, expect, it } from 'vitest';
import { monotonePath, runs, ticks, weekBlocks, type XY } from './chart';
import { formatMetric, takeaway } from './takeaway';

// Points along the drawn curve, read back from its path.
function sample(path: string): XY[] {
  const [start, ...curves] = path.split(/[MC]/).filter(Boolean).map(part => part.trim().split(/[ ,]/).map(Number));
  let [x0, y0] = start;
  return curves.flatMap(([x1, y1, x2, y2, x3, y3]) => {
    const steps = Array.from({ length: 41 }, (_, step): XY => {
      const t = step / 40;
      const at = (a: number, b: number, c: number, d: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
      return [at(x0, x1, x2, x3), at(y0, y1, y2, y3)];
    });
    [x0, y0] = [x3, y3];
    return steps;
  });
}

describe('chart geometry', () => {
  it('draws a curve through every point that never overshoots its neighbours', () => {
    const series = [[6.5, 7.5, 7.75, 6.42, 7, 7.58, 7.33], [1, 5, 1, 5, 5, 5, 1], [0, 0.1, 60, 60, 59, 0], [3, 3, 3]];
    for (const values of series) {
      const points = values.map((value, index): XY => [index * 40, value * 10]);
      const curve = sample(monotonePath(points));
      for (const [x, y] of curve) {
        const index = Math.min(Math.floor(x / 40 + 1e-6), values.length - 2);
        const [low, high] = [points[index][1], points[index + 1][1]].sort((a, b) => a - b);
        expect(y).toBeGreaterThanOrEqual(low - 0.02);
        expect(y).toBeLessThanOrEqual(high + 0.02);
      }
      for (const [px, py] of points) expect(curve.some(([x, y]) => Math.abs(x - px) < 0.02 && Math.abs(y - py) < 0.02)).toBe(true);
    }
    expect(monotonePath([[5, 6]])).toBe('M5,6');
  });

  it('keeps days without a log as gaps', () => {
    const values = [1, 2, null, 4, null, null, 0].map(value => ({ value }));
    expect(runs(values).map(run => run.map(point => point.index))).toEqual([[0, 1], [3], [6]]);
    expect(runs([{ value: null }])).toEqual([]);
  });

  it('chooses round axis values and seven-day blocks ending on the last day', () => {
    expect(ticks(0, 150)).toEqual([0, 50, 100, 150]);
    expect(ticks(68.1, 69.4)).toEqual([68, 68.5, 69, 69.5]);
    expect(weekBlocks(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'])).toEqual([['a', 'b'], ['c', 'd', 'e', 'f', 'g', 'h', 'i']]);
  });
});

describe('takeaways', () => {
  const days = ['2026-12-22', '2026-12-23', '2026-12-24'];
  it('says what the logged days show', () => {
    expect(takeaway('sleep', 'minutes', days, [6, null, 8])).toBe('You slept 7h a night on average, with 7 hours or more on 1 of 2 nights.');
    expect(takeaway('water', 'minutes', days, [8, 6, 5])).toBe('You drank 6.3 glasses a day on average, and reached 8 glasses on 1 of 3 days.');
    expect(takeaway('stress', 'minutes', days, [2, 4, 3])).toBe('Stress averaged 3 of 5. It was highest, at 4, on Wed, 23 Dec.');
    expect(takeaway('stress', 'minutes', days, [2, 2, null])).toBe('Stress stayed at 2 of 5 on all 2 days you logged.');
    expect(takeaway('movement', 'minutes', days, [20, 0, 40])).toBe('You moved for 60 min in all, about 20 a day.');
    expect(takeaway('movement', 'steps', days, [4000, 6000, null])).toBe('You walked 5,000 steps a day on average.');
  });

  it('handles one logged day and none', () => {
    expect(takeaway('water', 'minutes', days, [null, 1, null])).toBe('One day logged so far: 1 glass (0.25 L). Log another to see a line.');
    expect(takeaway('sleep', 'minutes', days, [null, null, null])).toBe('');
    expect(formatMetric('stress', 'minutes', 2)).toBe('Stress 2 of 5 · Calm');
  });
});
