import { useEffect } from 'react';
import { Route, Routes } from 'react-router';
import { endFirstScreen } from './components/IntroAnimation';
import { SessionProvider } from './lib/session';
import { SiteLayout } from './site/SiteLayout';
import { Landing } from './site/Landing';
import { Lifestyle } from './site/Lifestyle';
import { DashboardEntry } from './site/AuthPage';
import { NotFound } from './site/NotFound';
import { Credits } from './site/Credits';
import { WorkspacePage } from './workspace/Workspace';

export function App() {
  useEffect(endFirstScreen, []);
  return (
    <SessionProvider>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Landing />} />
          <Route path="lifestyle" element={<Lifestyle />} />
          <Route path="dashboard" element={<DashboardEntry />} />
          <Route path="credits" element={<Credits />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="dashboard/:section" element={<WorkspacePage />} />
        <Route path="dashboard/bloom-circle/:postId" element={<WorkspacePage />} />
      </Routes>
    </SessionProvider>
  );
}
