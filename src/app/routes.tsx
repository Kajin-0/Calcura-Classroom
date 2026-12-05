import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireSession } from '../features/auth/RequireSession';
import { SignInPage } from '../features/auth/SignInPage';
import { WorkspaceProvider } from '../features/workspaces/WorkspaceProvider';
import { ClassStudentPage } from '../features/classes/ClassCoursework';
import { ClassDetailPage } from '../features/classes/ClassDetailPage';
import { ClassListPage } from '../features/classes/ClassListPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { AssignmentBuilderPage } from '../features/assignments/AssignmentPages';
import { NewAssignmentPage } from '../features/assignments/NewAssignmentPage';
import { BillingPage } from '../features/billing/BillingPage';
import { TeacherLayout } from './TeacherLayout';
import { InstructionalAnalyticsPage } from '../features/analytics/InstructionalAnalyticsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/app" replace />} />
      <Route
        path="/signin"
        element={<SignInPage key="signin" mode="signin" />}
      />
      <Route
        path="/signup"
        element={<SignInPage key="signup" mode="signup" />}
      />
      <Route element={<RequireSession />}>
        <Route element={<WorkspaceProvider />}>
          <Route path="/app" element={<TeacherLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="analytics" element={<InstructionalAnalyticsPage />} />
            <Route path="billing" element={<BillingPage />} />
            <Route path="classes" element={<ClassListPage />} />
            <Route
              path="classes/:classId/assignments/new"
              element={<NewAssignmentPage />}
            />
            <Route
              path="classes/:classId/assignments/:assignmentId"
              element={<AssignmentBuilderPage />}
            />
            <Route
              path="classes/:classId/students/:studentId"
              element={<ClassStudentPage />}
            />
            <Route path="classes/:classId" element={<ClassDetailPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
