// Your insights opens here: two cards, each with a live preview, that lead to Insights and Trends.
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { getGuidance } from '../lib/guidance';
import { monotonePath, runs, type XY } from '../lib/chart';
import { dayWindow, movementUnit, seriesFor, type Metric } from '../lib/overview';
import { formatMetric } from '../lib/takeaway';
import { StatusPanel } from './Insights';
import { PageHeader } from './ui/PageHeader';
import { useWorkspace } from './WorkspaceContext';

const previews: [Metric, IconName, string][] = [['sleep', 'moon', 'Sleep'], ['water', 'droplet', 'Water'], ['stress', 'stress', 'Stress'], ['movement', 'walk', 'Movement']];

function Sparkline({ values }: { values: (number | null)[] }) {
  const known = values.filter(value => value !== null);
  const [low, high] = [Math.min(...known), Math.max(...known)];
  const point = (index: number, value: number): XY => [4 + index * 19, high === low ? 18 : 32 - (value - low) / (high - low) * 28];
  return (
    <svg className="hub-spark" viewBox="0 0 122 36" aria-hidden="true">
      {runs(values.map(value => ({ value }))).map(run => <path key={run[0].index} d={monotonePath(run.map(item => point(item.index, item.value)))} />)}
    </svg>
  );
}

function HubCard({ view, icon, title, description, children }: { view: string; icon: IconName; title: string; description: string; children: ReactNode }) {
  return (
    <Link className="glass panel hub-card" to={`/dashboard/insights?view=${view}`} aria-labelledby={`hub-${view}`}>
      <span className="hub-head"><span className="icon-tile"><Icon name={icon} size={26} /></span><Icon name="arrow-right" size={22} /></span>
      <h2 id={`hub-${view}`}>{title}</h2>
      <p className="section-intro">{description}</p>
      <div className="hub-preview">{children}</div>
    </Link>
  );
}

export function InsightsHub() {
  const { records } = useWorkspace();
  const latest = records[0];
  const guidance = getGuidance(latest ?? {}, new Date(), records);
  const unit = movementUnit(latest);
  const days = dayWindow(records);
  const empty = <p className="hub-empty">Nothing logged yet. Your first check-in fills this in.</p>;
  return (
    <>
      <PageHeader title="Your insights" intro="What your check-ins suggest today, and how things change over time." />
      {guidance.level === 'urgent' && <StatusPanel result={guidance} />}
      <div className="hub-grid">
        <HubCard view="insights" icon="bulb" title="Insights" description="Guidance and next steps from your latest check-in.">
          {latest ? (
            <><strong>{guidance.title}</strong><ul>{(guidance.flags.length ? guidance.flags : guidance.insights).slice(0, 3).map(item => <li key={item.title}><Icon name={guidance.flags.length ? 'alert' : 'check'} size={16} /> {item.title}</li>)}</ul></>
          ) : empty}
        </HubCard>
        <HubCard view="trends" icon="chart" title="Trends" description="Charts of your sleep, water, stress, movement and more.">
          {latest ? previews.map(([metric, icon, label]) => {
            const values = seriesFor(records, days, metric, unit);
            const last = values.findLast(value => value !== null);
            return (
              <div key={metric} className={`hub-row tone-${metric}`}>
                <Icon name={icon} size={20} /><span>{label}</span><Sparkline values={values} />
                <strong>{last == null ? '—' : formatMetric(metric, unit, last).replace(/^Stress | ·.*| \(.*/g, '')}</strong>
              </div>
            );
          }) : empty}
        </HubCard>
      </div>
      <p className="page-footnote"><Icon name="shield" size={16} /> For self-reflection, not a diagnosis. Talk to a doctor about anything that worries you.</p>
    </>
  );
}
