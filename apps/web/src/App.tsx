import { useEffect, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { AppLayout } from "./components/Layout";
import { Loading } from "./components/ui";
import { useSession } from "./lib/auth";
import { AiTeacherPage } from "./pages/AiTeacher";
import { CalendarPage } from "./pages/Calendar";
import { CoursePage } from "./pages/Course";
import { DashboardPage } from "./pages/Dashboard";
import { HomePage } from "./pages/Home";
import { LibraryPage } from "./pages/Library";
import { LoginPage, SignupPage } from "./pages/Auth";
import { MyCoursesPage } from "./pages/MyCourses";
import { SubmissionPage } from "./pages/Submission";
import { SubmissionsPage } from "./pages/Submissions";
import { WeekPage } from "./pages/Week";
import { WelcomePage } from "./pages/Welcome";

function RequireAuth({ children }: { children: ReactNode }) {
  const { data, isPending } = useSession();
  const location = useLocation();
  if (isPending) return <Loading />;
  if (!data) return <Navigate to={`/connexion?retour=${encodeURIComponent(location.pathname)}`} replace />;
  return children;
}

/** Remonte en haut de page à chaque navigation. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/connexion" element={<LoginPage />} />
        <Route path="/inscription" element={<SignupPage />} />
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route path="/bienvenue" element={<WelcomePage />} />
          <Route path="/tableau-de-bord" element={<DashboardPage />} />
          <Route path="/cours" element={<MyCoursesPage />} />
          <Route path="/cours/:slug" element={<CoursePage />} />
          <Route path="/suivi/:enrollmentId/semaine/:n" element={<WeekPage />} />
          <Route path="/suivi/:enrollmentId/rendus/:assignmentId" element={<SubmissionPage />} />
          <Route path="/calendrier" element={<CalendarPage />} />
          <Route path="/rendus" element={<SubmissionsPage />} />
          <Route path="/bibliotheque" element={<LibraryPage />} />
          <Route path="/enseignant-ia" element={<AiTeacherPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
