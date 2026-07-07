import {
  Button,
} from "@/components/ui/button";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  useUpdateOrganization,
} from "../hooks/useUpdateOrganization";

import {
  useUpdateOrganizationStatus,
} from "../hooks/useUpdateOrganizationStatus";

import type {
  Organization,
  Plan,
} from "../types/organization.types";

interface Props {
  organization: Organization;
}

export default function OrganizationActions({
  organization,
}: Props) {
  const updateMutation =
    useUpdateOrganization();

  const statusMutation =
    useUpdateOrganizationStatus();

  return (
    <div className="flex items-center justify-end gap-2">
      <Select
        value={organization.plan}
        onValueChange={(value) =>
          updateMutation.mutate({
            organizationId:
              organization.id,
            data: {
              name:
                organization.name,
              plan:
                value as Plan,
            },
          })
        }
      >
        <SelectTrigger className="w-36">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="FREE">
            Free
          </SelectItem>

          <SelectItem value="PRO">
            Pro
          </SelectItem>

          <SelectItem value="ENTERPRISE">
            Enterprise
          </SelectItem>
        </SelectContent>
      </Select>

      <Button
        size="sm"
        variant={
          organization.isActive
            ? "destructive"
            : "default"
        }
        disabled={
          updateMutation.isPending ||
          statusMutation.isPending
        }
        onClick={() =>
          statusMutation.mutate({
            organizationId:
              organization.id,
            isActive:
              !organization.isActive,
          })
        }
      >
        {organization.isActive
          ? "Suspend"
          : "Activate"}
      </Button>
    </div>
  );
}