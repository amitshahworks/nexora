import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createOrganizationSchema,
  type CreateOrganizationFormData,
} from "../schemas/organization.schema";

interface Props {
  onSubmit: (data: CreateOrganizationFormData) => void | Promise<void>;
  loading?: boolean;
}

export default function OrganizationForm({ onSubmit, loading }: Props) {
  const form = useForm<CreateOrganizationFormData>({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: {
      organizationName: "",
      adminName: "",
      adminEmail: "",
      adminPassword: "",
      plan: "FREE",
      isComplimentary: false,
      complimentaryExpiresAt: null,
      customMaxLeads: null,
      customMaxUsers: null,
    },
  });

  const { errors } = form.formState;
  const selectedPlan = useWatch({ control: form.control, name: "plan" });
  const isComplimentary =
    useWatch({ control: form.control, name: "isComplimentary" }) ?? false;

  return (
    <form
      onSubmit={form.handleSubmit((values) => {
        const cleaned: CreateOrganizationFormData = {
          ...values,
          complimentaryExpiresAt:
            values.isComplimentary && values.complimentaryExpiresAt
              ? new Date(values.complimentaryExpiresAt).toISOString()
              : null,
          customMaxLeads:
            typeof values.customMaxLeads === "number" &&
            !Number.isNaN(values.customMaxLeads)
              ? values.customMaxLeads
              : null,
          customMaxUsers:
            typeof values.customMaxUsers === "number" &&
            !Number.isNaN(values.customMaxUsers)
              ? values.customMaxUsers
              : null,
        };
        return onSubmit(cleaned);
      })}
      className="space-y-4"
    >
      <div>
        <Input
          placeholder="Organization Name"
          {...form.register("organizationName")}
        />
        {errors.organizationName && (
          <p className="mt-1 text-xs text-destructive">
            {errors.organizationName.message}
          </p>
        )}
      </div>

      <div>
        <Input placeholder="Admin Name" {...form.register("adminName")} />
        {errors.adminName && (
          <p className="mt-1 text-xs text-destructive">
            {errors.adminName.message}
          </p>
        )}
      </div>

      <div>
        <Input
          type="email"
          placeholder="Admin Email"
          {...form.register("adminEmail")}
        />
        {errors.adminEmail && (
          <p className="mt-1 text-xs text-destructive">
            {errors.adminEmail.message}
          </p>
        )}
      </div>

      <div>
        <Input
          type="password"
          placeholder="Admin Password (8+ chars, mixed case, number, symbol)"
          {...form.register("adminPassword")}
        />
        {errors.adminPassword && (
          <p className="mt-1 text-xs text-destructive">
            {errors.adminPassword.message}
          </p>
        )}
      </div>

      <Select
        defaultValue="FREE"
        onValueChange={(value) =>
          form.setValue("plan", value as "FREE" | "PRO" | "ENTERPRISE")
        }
      >
        <SelectTrigger>
          <SelectValue placeholder="Select Plan" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="FREE">Free (₹0/mo)</SelectItem>
          <SelectItem value="PRO">Pro (₹1,499/mo)</SelectItem>
          <SelectItem value="ENTERPRISE">Enterprise (₹4,999/mo)</SelectItem>
        </SelectContent>
      </Select>

      {selectedPlan !== "FREE" && (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-3 text-sm">
          <label className="flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={isComplimentary}
              onChange={(e) =>
                form.setValue("isComplimentary", e.target.checked)
              }
            />
            Grant Complimentary Access (no gateway payment required)
          </label>

          {isComplimentary && (
            <div>
              <label className="text-xs text-muted-foreground">
                Complimentary Expiry (optional)
              </label>
              <Input
                type="date"
                className="mt-1"
                onChange={(e) =>
                  form.setValue(
                    "complimentaryExpiresAt",
                    e.target.value || null
                  )
                }
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-muted-foreground">
                Custom Max Leads (optional)
              </label>
              <Input
                type="number"
                min={1}
                placeholder="Default plan quota"
                className="mt-1"
                onChange={(e) =>
                  form.setValue(
                    "customMaxLeads",
                    e.target.value ? Number(e.target.value) : null
                  )
                }
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">
                Custom Max Users (optional)
              </label>
              <Input
                type="number"
                min={1}
                placeholder="Default plan quota"
                className="mt-1"
                onChange={(e) =>
                  form.setValue(
                    "customMaxUsers",
                    e.target.value ? Number(e.target.value) : null
                  )
                }
              />
            </div>
          </div>
        </div>
      )}

      <Button className="w-full" disabled={loading}>
        {loading ? "Creating..." : "Create Organization"}
      </Button>
    </form>
  );
}
