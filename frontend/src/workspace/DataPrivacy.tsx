import { useRef, type ChangeEvent } from 'react';
import { Icon } from '../components/Icon';
import { today } from '../lib/dates';
import { MAX_LOG_ARCHIVE_BYTES, parseLogArchive } from '../lib/records';
import { useSession } from '../lib/session';
import { PageHeader } from './ui/PageHeader';
import { useWorkspace } from './WorkspaceContext';

export function DataPrivacy() {
  const workspace = useWorkspace();
  const demo = useSession().info?.demo === true;
  const fileInput = useRef<HTMLInputElement>(null);
  const count = workspace.records.length;
  const location = workspace.syncActive ? 'your account' : 'this browser';

  function exportLogs() {
    const file = new Blob([JSON.stringify({ entries: workspace.records }, null, 2)], { type: 'application/json' });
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
      <PageHeader title="Data &amp; privacy" intro={`Download, import or delete the check-ins saved in ${location}.`} />
      <div className="data-grid">
        <section className="glass panel data-card">
          <span className="icon-tile"><Icon name="lock" size={22} /></span>
          <h2>{workspace.syncActive ? 'Your account’s records' : 'Browser records'}</h2>
          <p>{workspace.syncActive ? 'These records are saved to your account. Files you download may contain sensitive information.' : 'These records stay in browser storage. Download a copy before clearing site data or switching browsers.'}</p>
          <p className="data-count">{count} personal {count === 1 ? 'check-in' : 'check-ins'} in {location}</p>
          <div className="data-actions">
            <button type="button" className="button button-outline" onClick={exportLogs} disabled={!count}><Icon name="download" size={17} /> Download my logs</button>
            <label className="button button-outline data-import"><Icon name="plus" size={16} /> Import logs
              <input ref={fileInput} type="file" accept="application/json,.json" aria-label="Import PMOSathi logs from a JSON file" onChange={importFile} /></label>
          </div>
        </section>
        <section className="glass panel data-card">
          <span className="icon-tile tone-danger"><Icon name="trash" size={22} /></span>
          <h2>Clear my logs</h2>
          <p>Permanently delete the personal check-ins in {location}.</p>
          <button type="button" className="button button-danger" disabled={!count} onClick={() => workspace.setDialog({
            kind: 'confirm', title: 'Delete your personal logs?', label: 'Delete logs', danger: true, onConfirm: workspace.deleteLogs,
            body: workspace.syncActive ? 'This permanently removes all your check-ins, logs and chat messages saved in your account database.' : 'This permanently removes all personal check-ins saved in this browser.',
          })}><Icon name="trash" size={17} /> Delete personal logs</button>
        </section>
        {demo && (
          <section className="glass panel data-card">
            <span className="icon-tile"><Icon name="cycle" size={22} /></span>
            <h2>Reset demo</h2>
            <p>Put this demo account back to its original 105 days of data, ending today.</p>
            <button type="button" className="button button-primary" onClick={workspace.askResetDemo}><Icon name="cycle" size={17} /> Reset demo</button>
          </section>
        )}
        {workspace.syncActive && (
          <section className="glass panel data-card">
            <span className="icon-tile tone-danger"><Icon name="user" size={22} /></span>
            <h2>Delete my account</h2>
            <p>Permanently delete your account, profile, logs, chat history and Bloom Circle posts from the server. Check-ins kept in this browser are not affected.</p>
            <button type="button" className="button button-danger" onClick={() => workspace.setDialog({ kind: 'delete-account' })}><Icon name="trash" size={17} /> Delete my account</button>
          </section>
        )}
      </div>
    </>
  );
}
