import { useForm } from "react-hook-form";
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
    },
  });

  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
          <SelectItem value="FREE">Free</SelectItem>
          <SelectItem value="PRO">Pro</SelectItem>
          <SelectItem value="ENTERPRISE">Enterprise</SelectItem>
        </SelectContent>
      </Select>

      <Button className="w-full" disabled={loading}>
        {loading ? "Creating..." : "Create Organization"}
      </Button>
    </form>
  );
}
