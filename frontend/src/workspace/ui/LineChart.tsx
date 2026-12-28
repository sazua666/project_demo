// The dashboard's one line chart, drawn as native SVG at its real pixel size so the text stays readable.
// The box is a slider: arrow keys, Home and End read out each logged value, and a table repeats them all.
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { monotonePath, runs, type XY } from '../../lib/chart';

export type ChartPoint = { key: string; title: string; label: string; value: number | null };
type Props = {
  name: string;
  tone: 'sleep' | 'water' | 'stress' | 'movement' | 'weight';
  points: ChartPoint[];
  measure: string; // what the axis counts, such as "Hours a night"
  axes: number[]; // low to high
  format: (value: number) => string;
  axis: (value: number) => string;
  guide?: { value: number; label: string }; // the dashed goal or average line
};

export function LineChart({ name, tone, points, measure, axes, format, axis, guide }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [active, setActive] = useState<number | null>(null);
  const gradient = useId();

  useLayoutEffect(() => {
    const element = box.current!;
    const resize = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const [left, right, top, bottom] = [46, size.width - 22, 12, size.height - 30];
  const [low, high] = [axes[0], axes.at(-1)!];
  const x = (index: number) => (points.length > 1 ? left + (right - left) * index / (points.length - 1) : (left + right) / 2);
  const y = (value: number) => bottom - (bottom - top) * (value - low) / (high - low);
  const groups = runs(points);
  const marks = groups.flat();
  const latest = marks.at(-1);
  const shown = active === null ? undefined : marks[active];
  const labelEvery = Math.ceil(points.length / Math.max(1, Math.floor((right - left) / 54) + 1));

  // Keep the tooltip inside the chart. Set through the DOM because the content security policy blocks style attributes.
  useLayoutEffect(() => {
    if (!tip.current || !shown) return;
    const half = tip.current.offsetWidth / 2;
    const above = y(shown.value) - tip.current.offsetHeight - 14;
    tip.current.style.left = `${Math.min(Math.max(x(shown.index) - half, 0), size.width - half * 2)}px`;
    tip.current.style.top = `${above < 0 ? y(shown.value) + 14 : above}px`;
  });

  function follow(event: PointerEvent<HTMLDivElement>) {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const distances = marks.map(mark => Math.abs(x(mark.index) - at));
    setActive(distances.indexOf(Math.min(...distances)));
  }

  function onKeyDown(event: KeyboardEvent) {
    const from = active ?? marks.length - 1;
    const next = ({ ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, Home: 0, End: marks.length - 1 } as Record<string, number>)[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(Math.max(next, 0), marks.length - 1));
  }

  if (!latest) return null;
  const read = shown ?? latest;
  return (
    <div className={`chart tone-${tone}`}>
      <p className="chart-key" aria-hidden="true"><span>{measure}</span>{guide && <span><i />{guide.label}</span>}</p>
      <div className="chart-box" ref={box} tabIndex={0} role="slider" aria-label={`${name} chart`} aria-valuemin={1} aria-valuemax={marks.length}
        aria-valuenow={(active ?? marks.length - 1) + 1} aria-valuetext={`${read.title}: ${format(read.value)}`}
        onPointerDown={follow} onPointerMove={follow} onPointerLeave={event => { if (event.pointerType === 'mouse') setActive(null); }}
        onFocus={() => setActive(current => current ?? marks.length - 1)} onBlur={() => setActive(null)} onKeyDown={onKeyDown}>
        {size.width > 0 && (
          <svg width={size.width} height={size.height} aria-hidden="true">
            <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1"><stop offset="0" className="chart-fade-top" /><stop offset="1" className="chart-fade-end" /></linearGradient></defs>
            {axes.map(value => (
              <g key={value}><line className="chart-grid" x1={left - 8} x2={right + 8} y1={y(value)} y2={y(value)} /><text className="chart-axis" x={left - 16} y={y(value) + 4} textAnchor="end">{axis(value)}</text></g>
            ))}
            {groups.map(group => {
              const line = monotonePath(group.map((point): XY => [x(point.index), y(point.value)]));
              const [first, last] = [x(group[0].index), x(group.at(-1)!.index)];
              return (
                <g key={group[0].key}>
                  {group.length > 1 && <path className="chart-area" fill={`url(#${gradient})`} d={`${line}L${last},${bottom}L${first},${bottom}Z`} />}
                  <path className="chart-line" d={line} />
                  {(group.length === 1 || points.length <= 14) && group.map(point => <circle key={point.key} className="chart-dot" cx={x(point.index)} cy={y(point.value)} r="4.5" />)}
                </g>
              );
            })}
            {guide && <line className="chart-guide" x1={left - 8} x2={right + 8} y1={y(guide.value)} y2={y(guide.value)} />}
            {shown && <line className="chart-cursor" x1={x(shown.index)} x2={x(shown.index)} y1={top} y2={bottom} />}
            <circle className="chart-halo" cx={x(latest.index)} cy={y(latest.value)} r="11" />
            <circle className="chart-dot is-latest" cx={x(latest.index)} cy={y(latest.value)} r="5.5" />
            {shown && shown !== latest && <circle className="chart-dot is-latest" cx={x(shown.index)} cy={y(shown.value)} r="5.5" />}
            {points.map((point, index) => ((points.length - 1 - index) % labelEvery ? null : (
              <text key={point.key} className="chart-axis" x={x(index)} y={size.height - 6} textAnchor="middle">{point.label}</text>
            )))}
          </svg>
        )}
        {shown && <div className="chart-tip" ref={tip} aria-hidden="true"><strong>{format(shown.value)}</strong><span>{shown.title}</span></div>}
      </div>
      <div className="sr-only"><table><caption>{name}</caption>
        <tbody>{points.map(point => <tr key={point.key}><th scope="row">{point.title}</th><td>{point.value === null ? 'No entry' : format(point.value)}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}
