import { Suspense, lazy, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuthStore } from "./store/authStore";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const EditorPage = lazy(() => import("./pages/EditorPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const ActivityDetailsPage = lazy(() => import("./pages/ActivityDetailsPage"));
const AnalyzerPage = lazy(() => import("./pages/AnalyzerPage"));

function AuthPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6 text-slate-200">
      <div className="rounded-3xl border border-white/10 bg-white/6 px-8 py-6 text-center shadow-2xl shadow-slate-950/40 backdrop-blur-xl">
        <div className="mx-auto h-12 w-12 animate-pulse rounded-2xl bg-gradient-to-br from-cyan-300 to-emerald-300" />
        <p className="mt-4 font-['Space_Grotesk'] text-xl font-semibold text-white">Loading workspace access...</p>
        <p className="mt-2 text-sm text-slate-400">Preparing your auth experience.</p>
      </div>
    </div>
  );
}

// Redirects to /login if no JWT token is stored
function ProtectedRoute({ children }) {
  const token = useAuthStore((state) => state.token);
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

// Redirects already-logged-in users away from auth pages to the editor
function GuestRoute({ children }) {
  const token = useAuthStore((state) => state.token);
  if (token) return <Navigate to="/editor" replace />;
  return children;
}


function App() {
  const restoreSession = useAuthStore((state) => state.restoreSession);

  // Re-validate the saved JWT token once on app load
  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  return (
    <Suspense fallback={<AuthPageLoader />}>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/activity/:id"
          element={
            <ProtectedRoute>
              <ActivityDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/analyzer"
          element={
            <ProtectedRoute>
              <AnalyzerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/architect"
          element={
            <ProtectedRoute>
              <AnalyzerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/analyze-repo"
          element={
            <ProtectedRoute>
              <AnalyzerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dna-analyzer"
          element={
            <ProtectedRoute>
              <AnalyzerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/editor"
          element={
            <ProtectedRoute>
              <EditorPage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Suspense>
  );
}

export default App;
