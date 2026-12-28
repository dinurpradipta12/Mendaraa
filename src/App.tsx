import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from './services/authStore';
import { repository } from './services/repository';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { StudioLayout } from './features/dashboard/StudioShell';

// Code-split Studio & Editor chunks away from the lightweight Public Invitation Renderer
const AuthPage = lazy(() =>
  import('./features/auth/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const TemplateLibraryPage = lazy(() =>
  import('./features/templates/TemplateLibraryPage').then((m) => ({
    default: m.TemplateLibraryPage,
  }))
);
const EditorPage = lazy(() =>
  import('./features/editor/EditorPage').then((m) => ({ default: m.EditorPage }))
);
const GuestManagerPage = lazy(() =>
  import('./features/guests/GuestManagerPage').then((m) => ({ default: m.GuestManagerPage }))
);
const PublishPage = lazy(() =>
  import('./features/publishing/PublishPage').then((m) => ({ default: m.PublishPage }))
);
const PublicInvitationPage = lazy(() =>
  import('./features/public/PublicInvitationPage').then((m) => ({
    default: m.PublicInvitationPage,
  }))
);
const WorkspacePortalLayout = lazy(() =>
  import('./features/workspace/WorkspacePortalLayout').then((m) => ({
    default: m.WorkspacePortalLayout,
  }))
);
const WorkspaceOverviewPage = lazy(() =>
  import('./features/workspace/WorkspaceOverviewPage').then((m) => ({
    default: m.WorkspaceOverviewPage,
  }))
);

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, initialized } = useAuthStore();
  const location = useLocation();
  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-xs text-[var(--muted)]">
        Initializing Mendaraa Studio...
      </div>
    );
  }
  if (!user) {
    const nextPath = `${location.pathname}${location.search}`;
    const target =
      nextPath && nextPath !== '/' && !nextPath.startsWith('/auth')
        ? `/auth?next=${encodeURIComponent(nextPath)}`
        : '/auth';
    return <Navigate to={target} replace />;
  }
  return <>{children}</>;
}

function LatestOrNewEditorRoute() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const startedRef = useRef(false);

  useEffect(() => {
    if (!user || startedRef.current) return;
    startedRef.current = true;
    const activeWsId = repository.getActiveWorkspaceId(user);
    repository
      .listProjects(user, activeWsId)
      .then(async (projects) => {
        if (projects.length > 0) {
          navigate(`/editor/${projects[0].id}`, { replace: true });
          return;
        }
        const created = await repository.createProject(user, {
          name: 'Untitled Invitation',
          eventType: 'custom',
          template: null,
          workspaceId: activeWsId,
        });
        navigate(`/editor/${created.id}`, { replace: true });
      })
      .catch(() => {
        navigate('/dashboard', { replace: true });
      });
  }, [user, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-xs font-medium text-[var(--muted)]">
      Opening editor...
    </div>
  );
}

function NewBlankEditorRoute() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const startedRef = useRef(false);

  useEffect(() => {
    if (!user || startedRef.current) return;
    startedRef.current = true;
    repository
      .createProject(user, {
        name: 'Untitled Invitation',
        eventType: 'custom',
        template: null,
        workspaceId: repository.getActiveWorkspaceId(user),
      })
      .then((created) => {
        navigate(`/editor/${created.id}`, { replace: true });
      })
      .catch(() => {
        navigate('/dashboard', { replace: true });
      });
  }, [user, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-xs font-medium text-[var(--muted)]">
      Preparing blank canvas...
    </div>
  );
}

export function App() {
  const init = useAuthStore((s) => s.init);

  useEffect(() => {
    init();
  }, [init]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-xs text-[var(--muted)]">
              Loading...
            </div>
          }
        >
          <Routes>
            {/* Public Invitation Renderer — zero auth, zero editor bundle */}
            <Route path="/i/:slug" element={<PublicInvitationPage />} />
            <Route path="/i/:slug/:guestSlug" element={<PublicInvitationPage />} />
            <Route path="/g/:token" element={<PublicInvitationPage />} />

            {/* Studio Authentication */}
            <Route path="/auth" element={<AuthPage />} />

            {/* Persistent Studio Layout Route — top nav bar stays mounted across tab switches */}
            <Route
              element={
                <RequireAuth>
                  <StudioLayout />
                </RequireAuth>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/templates" element={<TemplateLibraryPage />} />
              <Route path="/projects/:projectId/guests" element={<GuestManagerPage />} />
              <Route path="/projects/:projectId/publish" element={<PublishPage />} />
            </Route>

            {/* Isolated Per-Invitation Workspace Portal — supports Admin session OR Client PIN unlock */}
            <Route path="/w/:projectId" element={<WorkspacePortalLayout />}>
              <Route index element={<WorkspaceOverviewPage />} />
              <Route path="guests" element={<GuestManagerPage mode="workspace" />} />
              <Route path="publish" element={<PublishPage mode="workspace" />} />
            </Route>

            {/* Full-Screen Visual Editor */}
            <Route
              path="/editor"
              element={
                <RequireAuth>
                  <LatestOrNewEditorRoute />
                </RequireAuth>
              }
            />
            <Route
              path="/editor/new"
              element={
                <RequireAuth>
                  <NewBlankEditorRoute />
                </RequireAuth>
              }
            />
            <Route
              path="/editor/:projectId"
              element={
                <RequireAuth>
                  <EditorPage />
                </RequireAuth>
              }
            />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            {/* Clean Root-Level Couple Slug URL (e.g., /fajaradzro and /fajaradzro/dinuramalia) */}
            <Route path="/:slug/:guestSlug" element={<PublicInvitationPage />} />
            <Route path="/:slug" element={<PublicInvitationPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
