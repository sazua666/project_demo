import { Route, Routes } from 'react-router';
import { SessionProvider } from './lib/session';
import { SiteLayout } from './site/SiteLayout';
import { Landing } from './site/Landing';
import { Lifestyle } from './site/Lifestyle';
import { DashboardEntry } from './site/AuthPage';
import { NotFound } from './site/NotFound';
import { Credits } from './site/Credits';
import { BloomCircle } from './community/BloomCircle';
import { PostPage } from './community/PostPage';
import { WorkspacePage } from './workspace/Workspace';

export function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Landing />} />
          <Route path="lifestyle" element={<Lifestyle />} />
          <Route path="bloom-circle" element={<BloomCircle />} />
          <Route path="bloom-circle/:postId" element={<PostPage />} />
          <Route path="dashboard" element={<DashboardEntry />} />
          <Route path="credits" element={<Credits />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="dashboard/:section" element={<WorkspacePage />} />
      </Routes>
    </SessionProvider>
  );
}
