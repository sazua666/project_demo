// Runs before the first paint, so a dark dashboard never flashes white while the app loads. It is a plain file
// because the content security policy blocks inline scripts. src/lib/theme.ts takes over once the app starts:
// keep the storage key the same in both.
(function () {
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem('pmosathi-theme'); } catch (error) { /* storage is blocked: follow the system */ }
  var dark = saved === 'dark' || saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  // The dashboard's own background. Workspace.tsx adds the same class; the public pages never have it.
  if (location.pathname.indexOf('/dashboard/') === 0) root.classList.add('ws-mode');
})();
