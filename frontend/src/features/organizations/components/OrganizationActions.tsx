import { useState } from "react";
import { Eye, Pencil } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/services/api";
import { useUpdateOrganization } from "../hooks/useUpdateOrganization";
import { useUpdateOrganizationStatus } from "../hooks/useUpdateOrganizationStatus";
import type { Organization, Plan } from "../types/organization.types";

interface Props {
  organization: Organization;
}

interface OrganizationDetail extends Organization {
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
  }>;
  _count: {
    users: number;
    leads: number;
    followUps: number;
    notifications: number;
  };
}

export default function OrganizationActions({ organization }: Props) {
  const [editOpen, setEditOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editName, setEditName] = useState(organization.name);
  const [editPlan, setEditPlan] = useState<Plan>(organization.plan);

  const updateMutation = useUpdateOrganization();
  const statusMutation = useUpdateOrganizationStatus();

  const { data: detail, isLoading: detailLoading } = useQuery<OrganizationDetail>(
    {
      queryKey: ["organization", organization.id],
      enabled: detailOpen,
      queryFn: async () => {
        const res = await api.get(`/organizations/${organization.id}`);
        return res.data.data;
      },
    }
  );

  async function handleEditSave() {
    const trimmed = editName.trim();
    if (trimmed.length < 2) return;
    try {
      await updateMutation.mutateAsync({
        organizationId: organization.id,
        data: { name: trimmed, plan: editPlan },
      });
      setEditOpen(false);
    } catch {
      // Error toast is handled by mutation hook.
    }
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <Select
        value={organization.plan}
        onValueChange={(value) =>
          updateMutation.mutate({
            organizationId: organization.id,
            data: {
              name: organization.name,
              plan: value as Plan,
            },
          })
        }
      >
        <SelectTrigger className="w-32">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="FREE">Free</SelectItem>
          <SelectItem value="PRO">Pro</SelectItem>
          <SelectItem value="ENTERPRISE">Enterprise</SelectItem>
        </SelectContent>
      </Select>

      <Button
        size="icon"
        variant="outline"
        aria-label="View organization details"
        onClick={() => setDetailOpen(true)}
      >
        <Eye size={15} />
      </Button>

      <Button
        size="icon"
        variant="outline"
        aria-label="Edit organization"
        onClick={() => {
          setEditName(organization.name);
          setEditPlan(organization.plan);
          setEditOpen(true);
        }}
      >
        <Pencil size={15} />
      </Button>

      <Button
        size="sm"
        variant={organization.isActive ? "destructive" : "default"}
        disabled={updateMutation.isPending || statusMutation.isPending}
        onClick={() =>
          statusMutation.mutate({
            organizationId: organization.id,
            isActive: !organization.isActive,
          })
        }
      >
        {organization.isActive ? "Suspend" : "Activate"}
      </Button>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Organization</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">Organization Name</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Plan</label>
              <Select
                value={editPlan}
                onValueChange={(val) => setEditPlan(val as Plan)}
              >
                <SelectTrigger className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FREE">Free</SelectItem>
                  <SelectItem value="PRO">Pro</SelectItem>
                  <SelectItem value="ENTERPRISE">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={editName.trim().length < 2 || updateMutation.isPending}
              onClick={handleEditSave}
            >
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{organization.name}</DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <p className="py-4 text-sm text-muted-foreground">Loading...</p>
          ) : detail ? (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">Slug: {detail.slug}</Badge>
                <Badge>{detail.plan}</Badge>
                <Badge variant={detail.isActive ? "default" : "destructive"}>
                  {detail.isActive ? "Active" : "Suspended"}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border p-2.5 text-center">
                  <p className="text-xs text-muted-foreground">Users</p>
                  <p className="font-semibold">{detail._count.users}</p>
                </div>
                <div className="rounded-lg border p-2.5 text-center">
                  <p className="text-xs text-muted-foreground">Leads</p>
                  <p className="font-semibold">{detail._count.leads}</p>
                </div>
                <div className="rounded-lg border p-2.5 text-center">
                  <p className="text-xs text-muted-foreground">Follow-ups</p>
                  <p className="font-semibold">{detail._count.followUps}</p>
                </div>
                <div className="rounded-lg border p-2.5 text-center">
                  <p className="text-xs text-muted-foreground">Notifications</p>
                  <p className="font-semibold">{detail._count.notifications}</p>
                </div>
              </div>
              <div>
                <p className="mb-2 font-medium">Organization Users</p>
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {detail.users.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between rounded-lg border px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{u.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {u.email}
                        </p>
                      </div>
                      <Badge variant="secondary">{u.role}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
