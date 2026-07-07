import {
  createBrowserRouter,
} from "react-router-dom";

import DashboardLayout
  from "@/layouts/DashboardLayout";

import LoginPage
  from "@/features/auth/pages/LoginPage";

import DashboardPage
  from "@/features/dashboard/pages/DashboardPage";

import LeadsPage
  from "@/features/leads/pages/LeadsPage";

import FollowupsPage
  from "@/features/followups/pages/FollowupsPage";

import NotificationsPage
  from "@/features/notifications/pages/NotificationsPage";

import UsersPage
  from "@/features/users/pages/UsersPage";

import DocumentsPage
  from "@/features/documents/pages/DocumentsPage";

import SettingsPage
  from "@/features/settings/pages/SettingsPage";

import ProtectedRoute
  from "@/components/common/ProtectedRoute";

import LeadDetailsPage
  from "@/features/leads/pages/LeadDetailsPage";

import OrganizationsPage
  from "@/features/organizations/pages/OrganizationsPage";

export const router =
  createBrowserRouter([
    {
      path: "/auth",
      children: [
        {
          path: "login",
        element: <LoginPage />,
        },
      ],
      
    },

    {
      path: "/",
      element: (
        <ProtectedRoute>
      <DashboardLayout />
      </ProtectedRoute>
      ),

      children: [
        {
          path: "leads/:id",
          element: <LeadDetailsPage />,
        },

        {
          index: true,
          element:
            <DashboardPage />,
        },

        {
          path: "leads",
          element:
            <LeadsPage />,
        },

        {
          path: "followups",
          element:
            <FollowupsPage />,
        },

        {
          path:
            "notifications",
          element:
            <NotificationsPage />,
        },

        {
          path: "users",
          element: (
            <ProtectedRoute
              roles={[
                "SUPER_ADMIN",
                "ADMIN",
              ]}
            >
              <UsersPage />
            </ProtectedRoute>
          ),
        },

        {
          path: "organizations",
          element: (
            <ProtectedRoute
              roles={[
                "SUPER_ADMIN",
              ]}
            >
              <OrganizationsPage />
            </ProtectedRoute>
          ),
        },

        {
          path:
            "documents",
          element:
            <DocumentsPage />,
        },

        {
          path:
            "settings",
          element:
            <SettingsPage />,
        },
      ],
    },
  ]);