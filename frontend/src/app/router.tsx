/* eslint-disable react-refresh/only-export-components */

import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import ProtectedRoute from "@/components/common/ProtectedRoute";
import RouteLoader from "@/components/common/RouteLoader";

const DashboardLayout = lazy(() => import("@/layouts/DashboardLayout"));
const LoginPage = lazy(() => import("@/features/auth/pages/LoginPage"));
const RegisterPage = lazy(() => import("@/features/auth/pages/RegisterPage"));
const ForgotPasswordPage = lazy(
  () => import("@/features/auth/pages/ForgotPasswordPage")
);
const ResetPasswordPage = lazy(
  () => import("@/features/auth/pages/ResetPasswordPage")
);
const DashboardPage = lazy(
  () => import("@/features/dashboard/pages/DashboardPage")
);
const LeadsPage = lazy(() => import("@/features/leads/pages/LeadsPage"));
const LeadDetailsPage = lazy(
  () => import("@/features/leads/pages/LeadDetailsPage")
);
const FollowupsPage = lazy(
  () => import("@/features/followups/pages/FollowupsPage")
);
const NotificationsPage = lazy(
  () => import("@/features/notifications/pages/NotificationsPage")
);
const UsersPage = lazy(() => import("@/features/users/pages/UsersPage"));
const OrganizationsPage = lazy(
  () => import("@/features/organizations/pages/OrganizationsPage")
);
const DocumentsPage = lazy(
  () => import("@/features/documents/pages/DocumentsPage")
);
const MessageTemplatesPage = lazy(
  () => import("@/features/communication/pages/MessageTemplatesPage")
);
const AutomationsPage = lazy(
  () => import("@/features/communication/pages/AutomationsPage")
);
const SettingsPage = lazy(
  () => import("@/features/settings/pages/SettingsPage")
);
const PricingPage = lazy(
  () => import("@/features/subscription/pages/PricingPage")
);
const BillingPage = lazy(
  () => import("@/features/subscription/pages/BillingPage")
);
const NotFoundPage = lazy(
  () => import("@/components/common/NotFoundPage")
);

const TENANT_ROLES = ["ADMIN", "COUNSELOR", "VIEWER"];

export const router = createBrowserRouter([
  {
    path: "/pricing",
    element: (
      <RouteLoader>
        <PricingPage />
      </RouteLoader>
    ),
  },
  {
    path: "/auth",
    children: [
      {
        index: true,
        element: <Navigate to="/auth/login" replace />,
      },
      {
        path: "login",
        element: (
          <RouteLoader>
            <LoginPage />
          </RouteLoader>
        ),
      },
      {
        path: "register",
        element: (
          <RouteLoader>
            <RegisterPage />
          </RouteLoader>
        ),
      },
      {
        path: "forgot-password",
        element: (
          <RouteLoader>
            <ForgotPasswordPage />
          </RouteLoader>
        ),
      },
      {
        path: "reset-password",
        element: (
          <RouteLoader>
            <ResetPasswordPage />
          </RouteLoader>
        ),
      },
    ],
  },
  {
    path: "/",
    element: (
      <RouteLoader>
        <ProtectedRoute>
          <DashboardLayout />
        </ProtectedRoute>
      </RouteLoader>
    ),
    children: [
      {
        index: true,
        element: (
          <RouteLoader>
            <DashboardPage />
          </RouteLoader>
        ),
      },
      {
        path: "leads",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={TENANT_ROLES}>
              <LeadsPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
      {
        path: "leads/:id",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={TENANT_ROLES}>
              <LeadDetailsPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
      {
        path: "followups",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={TENANT_ROLES}>
              <FollowupsPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
      {
        path: "notifications",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={TENANT_ROLES}>
              <NotificationsPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
      {
        path: "documents",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={TENANT_ROLES}>
              <DocumentsPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
      {
        path: "templates",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={TENANT_ROLES}>
              <MessageTemplatesPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
      {
        path: "automations",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={TENANT_ROLES}>
              <AutomationsPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
      {
        path: "users",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={["SUPER_ADMIN", "ADMIN"]}>
              <UsersPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
      {
        path: "organizations",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={["SUPER_ADMIN"]}>
              <OrganizationsPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
      {
        path: "settings",
        element: (
          <RouteLoader>
            <SettingsPage />
          </RouteLoader>
        ),
      },
      {
        path: "billing",
        element: (
          <RouteLoader>
            <ProtectedRoute roles={["ADMIN"]}>
              <BillingPage />
            </ProtectedRoute>
          </RouteLoader>
        ),
      },
    ],
  },
  {
    path: "*",
    element: (
      <RouteLoader>
        <NotFoundPage />
      </RouteLoader>
    ),
  },
]);
