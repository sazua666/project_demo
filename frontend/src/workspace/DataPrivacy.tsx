import { useRef, type ChangeEvent } from 'react';
import { Icon } from '../components/Icon';
import { today } from '../lib/dates';
import { MAX_LOG_ARCHIVE_BYTES, parseLogArchive } from '../lib/records';
import { useSession } from '../lib/session';
import { AccountForm } from './AccountForm';
import { useWorkspace } from './WorkspaceContext';

function SyncCard() {
  const workspace = useWorkspace();
  const session = useSession();
  const info = session.info;
  const user = info?.user;
  let details;
  if (workspace.syncActive) {
    details = (
      <>
        <p>{user && <>Signed in as <strong>{user.full_name}</strong> ({user.email}). </>}New check-ins go to your database. You can use this browser only again at any time.</p>
        <div className="data-actions">
          <button type="button" className="button button-outline" onClick={workspace.stopSync}>Use this browser only</button>
          {workspace.browserEntryCount > 0 && (
            <button type="button" className="button button-outline" onClick={() => workspace.setDialog({
              kind: 'confirm', title: 'Copy logs to your server?', label: 'Copy logs', onConfirm: workspace.copyBrowserLogs,
              body: 'Your browser records will be sent to the server. Existing server records with the same date will be kept.',
            })}>Copy browser logs to server</button>
          )}
        </div>
      </>
    );
  } else if (info === null) {
    details = <p>Checking the connection…</p>;
  } else if (info.enabled === false) {
    details = <p>Server sync is unavailable in this setup. Browser storage and JSON downloads are available.</p>;
  } else if (info.authenticated) {
    details = <><p>Activate sync to save new check-ins to your database and access them when you reconnect.</p><button type="button" className="button button-primary" onClick={workspace.startSync}>Use server sync</button></>;
  } else {
    const intro = workspace.syncMode === 'register'
      ? 'Create an account to keep check-ins in your database and chat with Sakhi.'
      : 'Sign in to your PMOSathi account to keep check-ins in your database and chat with Sakhi.';
    details = <><p>{intro}</p><AccountForm /></>;
  }
  return <section className="surface data-card" id="sync-card"><div className="metric-icon sage"><Icon name="cycle" size={20} /></div><h2>Server sync</h2>{details}</section>;
}

export function DataPrivacy() {
  const workspace = useWorkspace();
  const fileInput = useRef<HTMLInputElement>(null);
  const count = workspace.personalEntries.length;
  const location = workspace.syncActive ? 'your server database' : 'this browser';

  function exportLogs() {
    const file = new Blob([JSON.stringify({ entries: workspace.personalEntries }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = Object.assign(document.createElement('a'), { href: url, download: `pmosathi-logs-${today()}.json` });
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > MAX_LOG_ARCHIVE_BYTES) throw new Error('Choose a PMOSathi JSON file under 512 KB.');
      const { entries } = parseLogArchive(await file.text());
      await workspace.importRecords(entries);
    } catch (error) {
      workspace.showToast((error as Error).message);
    }
  }

  return (
    <>
      <header className="page-heading"><h1>Data &amp; privacy</h1><p>Choose where your check-ins are saved and manage your records.</p></header>
      <div className="data-grid">
        <section className="surface data-card">
          <div className="metric-icon lavender"><Icon name="lock" size={20} /></div>
          <h2>{workspace.syncActive ? 'Server records' : 'Browser records'}</h2>
          <p>{workspace.syncActive ? 'These records sync to your account or private server. Files you download may contain sensitive information.' : 'These records stay in browser storage. Download a copy before clearing site data or switching browsers.'}</p>
          <p className="data-count">{count} personal {count === 1 ? 'check-in' : 'check-ins'} in {location}</p>
          <div className="data-actions">
            <button type="button" className="button button-outline" onClick={exportLogs} disabled={!count}><Icon name="download" size={17} /> Download my logs</button>
            <label className="button button-outline data-import"><Icon name="plus" size={16} /> Import logs
              <input ref={fileInput} type="file" accept="application/json,.json" aria-label="Import PMOSathi logs from a JSON file" onChange={importFile} /></label>
          </div>
        </section>
        <SyncCard />
        <section className="surface data-card">
          <div className="metric-icon peach"><Icon name="chart" size={20} /></div><h2>Sample dashboard</h2>
          <p>Explore the app with fictional check-ins. Your personal records stay saved separately.</p>
          <button type="button" className="button button-outline" onClick={workspace.toggleSample}><Icon name={workspace.sample ? 'user' : 'chart'} size={17} /> {workspace.sample ? 'Switch to my dashboard' : 'Show sample dashboard'}</button>
        </section>
        <section className="surface data-card">
          <div className="metric-icon peach"><Icon name="trash" size={20} /></div><h2>Clear my logs</h2>
          <p>Permanently delete the personal check-ins in {location}.</p>
          <button type="button" className="button button-danger" disabled={!count} onClick={() => workspace.setDialog({
            kind: 'confirm', title: 'Delete your personal logs?', label: 'Delete logs', danger: true, onConfirm: workspace.deleteLogs,
            body: workspace.syncActive ? 'This permanently removes all your check-ins, logs and chat messages saved in your account database.' : 'This permanently removes all personal check-ins saved in this browser.',
          })}><Icon name="trash" size={17} /> Delete personal logs</button>
        </section>
        {workspace.syncActive && (
          <section className="surface data-card">
            <div className="metric-icon peach"><Icon name="user" size={20} /></div><h2>Delete my account</h2>
            <p>Permanently delete your account, profile, logs, chat history and Bloom Circle posts from the server. Check-ins kept in this browser are not affected.</p>
            <button type="button" className="button button-danger" onClick={() => workspace.setDialog({ kind: 'delete-account' })}><Icon name="trash" size={17} /> Delete my account</button>
          </section>
        )}
      </div>
    </>
  );
}
