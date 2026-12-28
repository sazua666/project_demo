// The Evidence library's card on the PCOS research dataset in database/: how common each sign was in
// women with and without PCOS/PMOS. Group totals only; nothing here is compared with the person's own logs.
import { useEffect, useState } from 'react';
import * as api from '../lib/api';
import { ErrorState, LoadingState } from './ui/States';

const TICKS = [0, 25, 50, 75, 100];

// A bar from the baseline, rounded only at its data end: the small square rect squares the baseline corners.
function Bar({ y, value, kind, title }: { y: number; value: number; kind: 'with' | 'without'; title: string }) {
  return (
    <g className={`sample-bar sample-bar--${kind}`}>
      <title>{title}</title>
      <rect x="0" y={y} width={`${value}%`} height="12" rx="4" />
      <rect x="0" y={y} width="6" height="12" />
    </g>
  );
}

export function ClinicSample() {
  const [sample, setSample] = useState<api.PcosSample | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    api.pcosSample().then(result => { if (live) setSample(result); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  return (
    <section className="glass aara-ins-card sample-card" aria-labelledby="sample-title">
      <h3 id="sample-title">What one clinic study recorded</h3>
      <p className="sample-intro">Share of women with each sign, by whether clinicians found PCOS/PMOS.</p>
      {failed && <ErrorState message="The study numbers could not be loaded." />}
      {!failed && !sample && <LoadingState label="Loading the study numbers…" />}
      {sample && (
        <>
          <ul className="sample-legend">
            <li><i className="sample-key sample-key--with" /> With PCOS/PMOS ({sample.with_pcos} women)</li>
            <li><i className="sample-key sample-key--without" /> Without ({sample.without_pcos} women)</li>
          </ul>
          <div className="sample-chart" role="img" aria-label={`Bar chart of ${sample.signs.length} signs. The same numbers are in the table below.`}>
            {sample.signs.map(sign => (
              <div key={sign.label} className="sample-row">
                <span className="sample-label">{sign.label}</span>
                <svg className="sample-bars" height="26" aria-hidden="true">
                  {TICKS.slice(1, -1).map(tick => <line key={tick} className="sample-grid" x1={`${tick}%`} x2={`${tick}%`} y1="0" y2="26" />)}
                  <Bar y={0} value={sign.with_pcos} kind="with" title={`${sign.label}, with PCOS/PMOS: ${sign.with_pcos}%`} />
                  <Bar y={14} value={sign.without_pcos} kind="without" title={`${sign.label}, without: ${sign.without_pcos}%`} />
                  <text className="sample-value" x={`${sign.with_pcos}%`} dx="6" y="10">{sign.with_pcos}%</text>
                </svg>
              </div>
            ))}
            <div className="sample-row" aria-hidden="true">
              <span />
              <svg className="sample-bars sample-axis" height="14">
                {TICKS.map(tick => <text key={tick} x={`${tick}%`} y="11" textAnchor={tick === 0 ? 'start' : tick === 100 ? 'end' : 'middle'}>{tick}%</text>)}
              </svg>
            </div>
          </div>
          <details className="aara-ins-method sample-table">
            <summary>Show as a table</summary>
            <table>
              <thead><tr><th scope="col">Sign</th><th scope="col">With PCOS/PMOS</th><th scope="col">Without</th></tr></thead>
              <tbody>{sample.signs.map(sign => <tr key={sign.label}><th scope="row">{sign.label}</th><td>{sign.with_pcos}%</td><td>{sign.without_pcos}%</td></tr>)}</tbody>
            </table>
          </details>
          <p className="sample-note">Median AMH, a hormone measured in a blood test: {sample.amh_median.with_pcos} ng/mL with PCOS/PMOS, {sample.amh_median.without_pcos} ng/mL without.</p>
          <p className="sample-note">{sample.women} women seen at hospitals in Kerala, India (a public research dataset). It shows how common each sign was in this group. It is not a test: AMH has no single cut-off and labs differ, and only a clinician can diagnose PCOS/PMOS.</p>
        </>
      )}
    </section>
  );
}
