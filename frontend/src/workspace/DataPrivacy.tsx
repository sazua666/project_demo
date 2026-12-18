import { useRef, type ChangeEvent } from 'react';
import { Icon } from '../components/Icon';
import { today } from '../lib/dates';
import { MAX_LOG_ARCHIVE_BYTES, parseLogArchive } from '../lib/records';
import { useWorkspace } from './WorkspaceContext';

export function DataPrivacy() {
  const workspace = useWorkspace();
  const fileInput = useRef<HTMLInputElement>(null);
  const count = workspace.personalEntries.length;
  const location = workspace.syncActive ? 'your account' : 'this browser';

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
      <header className="page-heading"><h1>Data &amp; privacy</h1><p>Download, import or delete the check-ins saved in {location}.</p></header>
      <div className="data-grid">
        <section className="surface data-card">
          <div className="metric-icon lavender"><Icon name="lock" size={20} /></div>
          <h2>{workspace.syncActive ? 'Your account’s records' : 'Browser records'}</h2>
          <p>{workspace.syncActive ? 'These records are saved to your account. Files you download may contain sensitive information.' : 'These records stay in browser storage. Download a copy before clearing site data or switching browsers.'}</p>
          <p className="data-count">{count} personal {count === 1 ? 'check-in' : 'check-ins'} in {location}</p>
          <div className="data-actions">
            <button type="button" className="button button-outline" onClick={exportLogs} disabled={!count}><Icon name="download" size={17} /> Download my logs</button>
            <label className="button button-outline data-import"><Icon name="plus" size={16} /> Import logs
              <input ref={fileInput} type="file" accept="application/json,.json" aria-label="Import PMOSathi logs from a JSON file" onChange={importFile} /></label>
          </div>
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
