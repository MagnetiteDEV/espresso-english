import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Component, Suspense, lazy, useEffect, useRef, type ReactNode } from "react";
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { BackupPanel } from "../core/BackupPanel";
import { Icon, LoadingState } from "../design-system/components";
import { speechService } from "../platform/web/webSpeech";

const DashboardPage = lazy(() => import("../features/dashboard/DashboardPage"));
const QuizHubPage = lazy(() => import("../features/dashboard/QuizHubPage"));
const VocabularyCardsPage = lazy(() => import("../features/vocabulary-cards/VocabularyCardsPage"));
const VocabularyCardDetailPage = lazy(() => import("../features/vocabulary-cards/VocabularyCardDetailPage"));
const GrammarCardsPage = lazy(() => import("../features/grammar-cards/GrammarCardsPage"));
const GrammarCardDetailPage = lazy(() => import("../features/grammar-cards/GrammarCardDetailPage"));
const VocabularyQuizPage = lazy(() => import("../features/vocabulary-quiz/VocabularyQuizPage"));
const GrammarQuizPage = lazy(() => import("../features/grammar-quiz/GrammarQuizPage"));
const WritingTasksPage = lazy(() => import("../features/writing-tasks/WritingTasksPage"));
const WritingTaskDetailPage = lazy(() => import("../features/writing-tasks/WritingTaskDetailPage"));
const ReviewPage = lazy(() => import("../features/review/ReviewPage"));
const AudioSettingsPage = lazy(() => import("../features/settings/AudioSettingsPage"));

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) {
      return (
        <div className="card empty" role="alert">
          <p>Something went wrong in this section. Your saved data on this device is untouched.</p>
          <button className="btn primary" onClick={() => window.location.reload()}>Reload</button>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Stop any speech and scroll to top when the route changes. */
function SpeechRouteGuard() {
  const { pathname } = useLocation();
  useEffect(() => {
    speechService.stop();
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** Error state resets on navigation instead of sticking across pages. */
function RouteBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <ErrorBoundary key={pathname}>{children}</ErrorBoundary>;
}

/**
 * Android hardware back button (native only; no-op on web): go back in app
 * history, return home when there is no history, exit at the root.
 */
function NativeBackButton() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => Promise<void> } | undefined;
    void CapacitorApp.addListener("backButton", ({ canGoBack }) => {
      if (pathRef.current === "/") void CapacitorApp.exitApp();
      else if (canGoBack) window.history.back();
      else navigate("/");
    }).then((h) => { handle = h; }).catch(() => {});
    return () => { void handle?.remove().catch(() => {}); };
  }, [navigate]);
  return null;
}

const NAV = [
  { to: "/", label: "Home", icon: "home" as const, end: true },
  { to: "/vocabulary/cards", label: "Vocabulary", icon: "book" as const, end: false },
  { to: "/grammar/cards", label: "Grammar", icon: "layers" as const, end: false },
  { to: "/quizzes", label: "Quizzes", icon: "zap" as const, end: false },
  { to: "/writing/tasks", label: "Writing", icon: "pen" as const, end: false },
];

export default function App() {
  return (
    // HashRouter keeps deep links working on static hosting and inside a
    // Capacitor WebView without server rewrites.
    <HashRouter>
      <SpeechRouteGuard />
      <NativeBackButton />
      <div className="shell">
        <RouteBoundary>
          <Suspense fallback={<LoadingState />}>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/vocabulary/cards" element={<VocabularyCardsPage />} />
              <Route path="/vocabulary/cards/:cardId" element={<VocabularyCardDetailPage />} />
              <Route path="/grammar/cards" element={<GrammarCardsPage />} />
              <Route path="/grammar/cards/:cardId" element={<GrammarCardDetailPage />} />
              <Route path="/quizzes" element={<QuizHubPage />} />
              <Route path="/quizzes/vocabulary" element={<VocabularyQuizPage />} />
              <Route path="/quizzes/grammar" element={<GrammarQuizPage />} />
              <Route path="/writing/tasks" element={<WritingTasksPage />} />
              <Route path="/writing/tasks/:taskId" element={<WritingTaskDetailPage />} />
              <Route path="/review" element={<ReviewPage />} />
              <Route path="/settings/audio" element={<><AudioSettingsPage /><BackupPanel /></>} />
              {/* Legacy v0.1 routes */}
              <Route path="/vocabulary" element={<Navigate to="/vocabulary/cards" replace />} />
              <Route path="/grammar" element={<Navigate to="/grammar/cards" replace />} />
              <Route path="/writing" element={<Navigate to="/writing/tasks" replace />} />
              <Route path="*" element={<div className="card empty">Page not found.</div>} />
            </Routes>
          </Suspense>
        </RouteBoundary>
      </div>
      <nav className="bottom-nav" aria-label="Main navigation" onClick={() => speechService.stop()}>
        <div className="bottom-nav-inner">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}
              className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </HashRouter>
  );
}
