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

export const router =
  createBrowserRouter([
    {
      path: "/login",
      element: <LoginPage />,
    },

    {
      path: "/",
      element: <DashboardLayout />,
      children: [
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
          element:
            <UsersPage />,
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