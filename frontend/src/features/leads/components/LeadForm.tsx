import {
  useEffect,
} from "react";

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
  Textarea,
} from "@/components/ui/textarea";

import {
  leadSchema,
  type LeadFormData,
} from "../schemas/lead.schema";

interface Props {
  onSubmit: (
    data: LeadFormData
  ) => void;

  defaultValues?: Partial<LeadFormData>;

  loading?: boolean;

  submitLabel?: string;
}

export default function LeadForm({
  onSubmit,
  defaultValues,
  loading = false,
  submitLabel = "Create Lead",
}: Props) {
  const form =
    useForm<LeadFormData>({
      resolver:
        zodResolver(
          leadSchema
        ),

      defaultValues: {
        name:
          defaultValues?.name ?? "",

        email:
          defaultValues?.email ?? "",

        phone:
          defaultValues?.phone ?? "",

        source:
          defaultValues?.source ?? "",

        notes:
          defaultValues?.notes ?? "",
      },
    });

  useEffect(() => {
    form.reset({
      name:
        defaultValues?.name ?? "",

      email:
        defaultValues?.email ?? "",

      phone:
        defaultValues?.phone ?? "",

      source:
        defaultValues?.source ?? "",

      notes:
        defaultValues?.notes ?? "",
    });
  }, [
    defaultValues,
    form,
  ]);

  return (
    <form
      onSubmit={form.handleSubmit(
        onSubmit
      )}
      className="space-y-5"
    >
      <Input
        placeholder="Student Name"
        {...form.register(
          "name"
        )}
      />

      <Input
        type="email"
        placeholder="Email"
        {...form.register(
          "email"
        )}
      />

      <Input
        placeholder="Phone"
        {...form.register(
          "phone"
        )}
      />

      <Input
        placeholder="Lead Source"
        {...form.register(
          "source"
        )}
      />

      <Textarea
        placeholder="Notes"
        {...form.register(
          "notes"
        )}
      />

      <Button
        type="submit"
        className="w-full"
        disabled={loading}
      >
        {loading
          ? "Saving..."
          : submitLabel}
      </Button>
    </form>
  );
}