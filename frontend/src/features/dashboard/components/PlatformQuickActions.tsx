/**
 * Displays common Super Admin platform actions.
 *
 * Navigation behavior is contained within this component so the platform
 * dashboard page remains focused on composition rather than interaction logic.
 */

import {
  Activity,
  Plus,
  Settings,
  Users,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  Button,
} from "@/components/ui/button";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function PlatformQuickActions() {
  const navigate =
    useNavigate();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity
            size={18}
          />

          Quick Actions
        </CardTitle>

        <CardDescription>
          Common platform administration tasks.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-3">
        <Button
          type="button"
          className="justify-start"
          onClick={() =>
            navigate(
              "/organizations"
            )
          }
        >
          <Plus
            size={16}
          />

          Create Organization
        </Button>

        <Button
          type="button"
          variant="outline"
          className="justify-start"
          onClick={() =>
            navigate(
              "/users"
            )
          }
        >
          <Users
            size={16}
          />

          View Platform Users
        </Button>

        <Button
          type="button"
          variant="outline"
          className="justify-start"
          onClick={() =>
            navigate(
              "/settings"
            )
          }
        >
          <Settings
            size={16}
          />

          Platform Settings
        </Button>
      </CardContent>
    </Card>
  );
}