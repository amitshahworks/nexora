import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import {
  hasSubscriptionFeature,
  useCurrentSubscription,
} from "@/features/subscription/hooks/useSubscription";
import SubscriptionUpgradeBanner from "@/features/subscription/components/SubscriptionUpgradeBanner";
import type {
  MessageTemplate,
  MessageTemplateCategory,
} from "../types/message-template.types";

const CATEGORIES: MessageTemplateCategory[] = [
  "WELCOME",
  "FOLLOW_UP",
  "DOCUMENT",
  "PAYMENT",
  "ADMISSION",
  "CUSTOM",
];

const VARIABLES = [
  "{{leadName}}",
  "{{leadPhone}}",
  "{{organizationName}}",
  "{{counselorName}}",
];

export default function MessageTemplatesPage() {
  const user = useAuthStore((state) => state.user);
  const { data: subscription } = useCurrentSubscription();
  const templatesEnabled = hasSubscriptionFeature(
    subscription,
    "MESSAGE_TEMPLATES"
  );
  const canWrite = user?.role === "ADMIN" || user?.role === "COUNSELOR";
  const isAdmin = user?.role === "ADMIN";
  const queryClient = useQueryClient();

  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MessageTemplate | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<MessageTemplateCategory>("WELCOME");
  const [content, setContent] = useState("");
  const [isActive, setIsActive] = useState(true);

  const { data: templates = [], isLoading, isError } = useQuery<
    MessageTemplate[]
  >({
    queryKey: ["message-templates", categoryFilter],
    queryFn: async () => {
      const res = await api.get("/message-templates", {
        params:
          categoryFilter !== "ALL" ? { category: categoryFilter } : undefined,
      });
      return res.data.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        category,
        channel: "WHATSAPP",
        content: content.trim(),
        isActive,
      };
      if (editing) {
        const res = await api.patch(`/message-templates/${editing.id}`, payload);
        return res.data.data;
      }
      const res = await api.post("/message-templates", payload);
      return res.data.data;
    },
    onSuccess: () => {
      toast.success(
        editing ? "Template updated successfully" : "Template created successfully"
      );
      queryClient.invalidateQueries({ queryKey: ["message-templates"] });
      setDialogOpen(false);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to save template"));
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      api.patch(`/message-templates/${id}`, { isActive: active }),
    onSuccess: () => {
      toast.success("Template status updated");
      queryClient.invalidateQueries({ queryKey: ["message-templates"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update template"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/message-templates/${id}`),
    onSuccess: () => {
      toast.success("Template deleted");
      queryClient.invalidateQueries({ queryKey: ["message-templates"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to delete template"));
    },
  });

  function openCreate() {
    setEditing(null);
    setName("");
    setCategory("WELCOME");
    setContent("");
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(template: MessageTemplate) {
    setEditing(template);
    setName(template.name);
    setCategory(template.category);
    setContent(template.content);
    setIsActive(template.isActive);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Message Templates"
          description="Manage reusable WhatsApp templates for manual messaging and automations."
        />

        {canWrite && (
          <Button onClick={openCreate} disabled={!templatesEnabled}>
            <Plus size={16} className="mr-2" />
            New Template
          </Button>
        )}
      </div>

      {!templatesEnabled && (
        <SubscriptionUpgradeBanner
          title="Message Templates Locked"
          description="Reusable WhatsApp templates require a PRO or ENTERPRISE subscription."
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filter category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All categories</SelectItem>
            {CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="py-8 text-sm text-muted-foreground">
          Loading templates...
        </div>
      ) : isError ? (
        <div className="py-8 text-sm text-destructive">
          Failed to load templates.
        </div>
      ) : templates.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No message templates found.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {templates.map((template) => (
            <Card key={template.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{template.name}</h3>
                    <div className="mt-1 flex flex-wrap gap-2">
                      <Badge variant="outline">
                        {template.category.replace(/_/g, " ")}
                      </Badge>
                      <Badge
                        variant={template.isActive ? "default" : "secondary"}
                      >
                        {template.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>

                  {canWrite && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="icon"
                        variant="outline"
                        aria-label="Edit template"
                        onClick={() => openEdit(template)}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={toggleMutation.isPending}
                        onClick={() =>
                          toggleMutation.mutate({
                            id: template.id,
                            active: !template.isActive,
                          })
                        }
                      >
                        {template.isActive ? "Disable" : "Enable"}
                      </Button>
                      {isAdmin && (
                        <Button
                          size="icon"
                          variant="destructive"
                          aria-label="Delete template"
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(template.id)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                <p className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
                  {template.content}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Template" : "Create Message Template"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">Template Name</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Admission Welcome Message"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Category</label>
              <Select
                value={category}
                onValueChange={(val) =>
                  setCategory(val as MessageTemplateCategory)
                }
              >
                <SelectTrigger className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium">Message Content</label>
              <Textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Hello {{leadName}}, welcome to {{organizationName}}..."
                className="mt-1.5"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {VARIABLES.map((token) => (
                  <Button
                    key={token}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => setContent((c) => `${c}${c ? " " : ""}${token}`)}
                  >
                    + {token}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                name.trim().length < 2 ||
                !content.trim() ||
                saveMutation.isPending
              }
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? "Saving..." : "Save Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
