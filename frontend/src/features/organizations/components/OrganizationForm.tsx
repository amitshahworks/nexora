import {
  useForm,
} from "react-hook-form";

import {
  zodResolver,
} from "@hookform/resolvers/zod";

import {
  Button,
} from "@/components/ui/button";

import {
  Input,
} from "@/components/ui/input";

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
  onSubmit: (
    data: CreateOrganizationFormData
  ) => void;

  loading?: boolean;
}

export default function OrganizationForm({
  onSubmit,
  loading,
}: Props) {
  const form =
    useForm<CreateOrganizationFormData>({
      resolver:
        zodResolver(
          createOrganizationSchema
        ),

      defaultValues: {
        organizationName: "",
        adminName: "",
        adminEmail: "",
        adminPassword: "",
        plan: "FREE",
      },
    });

  return (
    <form
      onSubmit={form.handleSubmit(
        onSubmit
      )}
      className="space-y-5"
    >
      <Input
        placeholder="Organization Name"
        {...form.register(
          "organizationName"
        )}
      />

      <Input
        placeholder="Admin Name"
        {...form.register(
          "adminName"
        )}
      />

      <Input
        type="email"
        placeholder="Admin Email"
        {...form.register(
          "adminEmail"
        )}
      />

      <Input
        type="password"
        placeholder="Admin Password"
        {...form.register(
          "adminPassword"
        )}
      />

      <Select
        defaultValue="FREE"
        onValueChange={(value) =>
          form.setValue(
            "plan",
            value as
              | "FREE"
              | "PRO"
              | "ENTERPRISE"
          )
        }
      >
        <SelectTrigger>
          <SelectValue placeholder="Select Plan" />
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
        className="w-full"
        disabled={loading}
      >
        {loading
          ? "Creating..."
          : "Create Organization"}
      </Button>
    </form>
  );
}