// Sleep, water, stress or movement over some days, with its takeaway. The Overview and Trends share it.
import { mean, weekBlocks } from '../../lib/chart';
import { readable } from '../../lib/dates';
import { GLASS_GUIDE, SLEEP_GUIDE, axesFor, movementUnit, seriesFor, type Metric } from '../../lib/overview';
import { axisLabel, formatMetric, takeaway } from '../../lib/takeaway';
import { useWorkspace } from '../WorkspaceContext';
import { LineChart, type ChartPoint } from './LineChart';
import { EmptyState } from './States';

export const METRICS = [['sleep', 'Sleep'], ['water', 'Water'], ['stress', 'Stress'], ['movement', 'Movement']] as const satisfies [Metric, string][];
const known = (values: (number | null)[]) => values.filter((value): value is number => value !== null);

export function MetricChart({ metric, days, weekly = false }: { metric: Metric; days: string[]; weekly?: boolean }) {
  const { records, openCheckin } = useWorkspace();
  const unit = movementUnit(records[0]);
  const values = seriesFor(records, days, metric, unit);
  const name = METRICS.find(([id]) => id === metric)![1];
  if (!known(values).length) return <EmptyState title={`No ${name.toLowerCase()} logged in this time`} action="Add a check-in" onAction={() => openCheckin()} />;

  const points: ChartPoint[] = weekly
    ? weekBlocks(days).map(block => {
      const logged = known(seriesFor(records, block, metric, unit));
      return { key: block[0], label: readable(block[0]), title: `Average, ${readable(block[0])} – ${readable(block.at(-1))}`, value: logged.length ? mean(logged) : null };
    })
    : days.map((day, index) => ({
      key: day, value: values[index], title: readable(day, { weekday: 'long', month: 'short', day: 'numeric' }),
      label: days.length <= 7 ? readable(day, { weekday: 'short', day: 'numeric' }) : readable(day),
    }));
  const average = mean(known(values));
  const guide = metric === 'sleep' ? { value: SLEEP_GUIDE, label: `Goal ${SLEEP_GUIDE}h` }
    : metric === 'water' ? { value: GLASS_GUIDE, label: `Goal ${GLASS_GUIDE} glasses` }
      : { value: average, label: 'Your average' };
  const measure = { sleep: 'Hours a night', water: 'Glasses a day', stress: 'Stress, from 1 to 5', movement: unit === 'minutes' ? 'Minutes a day' : 'Steps a day' }[metric];
  return (
    <>
      <p className="chart-takeaway">{takeaway(metric, unit, days, values)}</p>
      <LineChart name={name} tone={metric} points={points} measure={measure} axes={axesFor(metric, unit, points.map(point => point.value))} guide={guide}
        format={value => formatMetric(metric, unit, value)} axis={value => axisLabel(metric, unit, value)} />
    </>
  );
}
