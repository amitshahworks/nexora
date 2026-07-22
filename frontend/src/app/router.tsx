/* eslint-disable react-refresh/only-export-components */

import {
  lazy,
} from "react";

import {
  createBrowserRouter,
} from "react-router-dom";

import ProtectedRoute
  from "@/components/common/ProtectedRoute";

import RouteLoader
  from "@/components/common/RouteLoader";

const DashboardLayout =
  lazy(
    () =>
      import(
        "@/layouts/DashboardLayout"
      )
  );

const LoginPage =
  lazy(
    () =>
      import(
        "@/features/auth/pages/LoginPage"
      )
  );

const DashboardPage =
  lazy(
    () =>
      import(
        "@/features/dashboard/pages/DashboardPage"
      )
  );

const LeadsPage =
  lazy(
    () =>
      import(
        "@/features/leads/pages/LeadsPage"
      )
  );

const LeadDetailsPage =
  lazy(
    () =>
      import(
        "@/features/leads/pages/LeadDetailsPage"
      )
  );

const FollowupsPage =
  lazy(
    () =>
      import(
        "@/features/followups/pages/FollowupsPage"
      )
  );

const NotificationsPage =
  lazy(
    () =>
      import(
        "@/features/notifications/pages/NotificationsPage"
      )
  );

const UsersPage =
  lazy(
    () =>
      import(
        "@/features/users/pages/UsersPage"
      )
  );

const OrganizationsPage =
  lazy(
    () =>
      import(
        "@/features/organizations/pages/OrganizationsPage"
      )
  );

const DocumentsPage =
  lazy(
    () =>
      import(
        "@/features/documents/pages/DocumentsPage"
      )
  );

const SettingsPage =
  lazy(
    () =>
      import(
        "@/features/settings/pages/SettingsPage"
      )
  );

export const router =
  createBrowserRouter([
    {
      path: "/auth",
      children: [
        {
          path: "login",
          element: (
            <RouteLoader>
              <LoginPage />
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
              <LeadsPage />
            </RouteLoader>
          ),
        },

        {
          path: "leads/:id",
          element: (
            <RouteLoader>
              <LeadDetailsPage />
            </RouteLoader>
          ),
        },

        {
          path: "followups",
          element: (
            <RouteLoader>
              <FollowupsPage />
            </RouteLoader>
          ),
        },

        {
          path: "notifications",
          element: (
            <RouteLoader>
              <NotificationsPage />
            </RouteLoader>
          ),
        },

        {
          path: "users",
          element: (
            <RouteLoader>
              <ProtectedRoute
                roles={[
                  "SUPER_ADMIN",
                  "ADMIN",
                ]}
              >
                <UsersPage />
              </ProtectedRoute>
            </RouteLoader>
          ),
        },

        {
          path: "organizations",
          element: (
            <RouteLoader>
              <ProtectedRoute
                roles={[
                  "SUPER_ADMIN",
                ]}
              >
                <OrganizationsPage />
              </ProtectedRoute>
            </RouteLoader>
          ),
        },

        {
          path: "documents",
          element: (
            <RouteLoader>
              <DocumentsPage />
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
      ],
    },
  ]);