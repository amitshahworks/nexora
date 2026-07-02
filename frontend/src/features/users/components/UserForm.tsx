import {
  useForm,
} from "react-hook-form";

import {
  zodResolver,
} from "@hookform/resolvers/zod";

import {
  Button,
} from "@/components/ui/button";

import { useAuthStore } from "@/store/auth.store";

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
  createUserSchema,
  type CreateUserFormData,
} from "../schemas/user.schema";

interface Props {
  onSubmit: (
    data: CreateUserFormData
  ) => void;

  loading?: boolean;
}

export default function UserForm({
  onSubmit,
  loading,
}: Props) {
  const form =
    useForm<CreateUserFormData>({
      resolver:
        zodResolver(
          createUserSchema
        ),

      defaultValues: {
        role:
          "COUNSELOR",
      },
      
    });

    const currentUser =
    useAuthStore(
        (state) => state.user
    );


  return (
    <form
      onSubmit={form.handleSubmit(
        onSubmit
      )}
      className="space-y-5"
    >
      <Input
        placeholder="Full Name"
        {...form.register(
          "name"
        )}
      />

      <Input
        type="email"
        placeholder="Email Address"
        {...form.register(
          "email"
        )}
      />

      <Input
        type="password"
        placeholder="Password"
        {...form.register(
          "password"
        )}
      />

      <Select
        defaultValue="COUNSELOR"
        onValueChange={(
          value
        ) =>
          form.setValue(
            "role",
            value as
              | "ADMIN"
              | "COUNSELOR"
          )
        }
      >
        <SelectTrigger>
          <SelectValue placeholder="Select Role" />
        </SelectTrigger>

        <SelectContent>
        {currentUser?.role ===
            "SUPER_ADMIN" && (
            <SelectItem value="ADMIN">
            Admin
            </SelectItem>
        )}
        {
            (currentUser?.role ===
            "SUPER_ADMIN" ||
            currentUser?.role ===
            "ADMIN") && (
                <SelectItem value="COUNSELOR">
                    Counselor
                </SelectItem>
            )}

        </SelectContent>
      </Select>

      <Button
        className="w-full"
        disabled={loading}
      >
        {loading
          ? "Creating..."
          : "Create User"}
      </Button>
    </form>
  );
}