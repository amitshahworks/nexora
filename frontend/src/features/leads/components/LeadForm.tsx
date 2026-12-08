import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { leadSchema, type LeadFormData } from "../schemas/lead.schema";

interface Props {
  onSubmit: (data: LeadFormData) => void | Promise<void>;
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
  const form = useForm<LeadFormData>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      name: defaultValues?.name ?? "",
      email: defaultValues?.email ?? "",
      phone: defaultValues?.phone ?? "",
      source: defaultValues?.source ?? "",
      notes: defaultValues?.notes ?? "",
    },
  });

  useEffect(() => {
    form.reset({
      name: defaultValues?.name ?? "",
      email: defaultValues?.email ?? "",
      phone: defaultValues?.phone ?? "",
      source: defaultValues?.source ?? "",
      notes: defaultValues?.notes ?? "",
    });
  }, [defaultValues, form]);

  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <Input placeholder="Student Name *" {...form.register("name")} />
        {errors.name && (
          <p className="mt-1 text-xs text-destructive">{errors.name.message}</p>
        )}
      </div>

      <div>
        <Input type="email" placeholder="Email" {...form.register("email")} />
        {errors.email && (
          <p className="mt-1 text-xs text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>

      <div>
        <Input placeholder="Phone *" {...form.register("phone")} />
        {errors.phone && (
          <p className="mt-1 text-xs text-destructive">
            {errors.phone.message}
          </p>
        )}
      </div>

      <div>
        <Input placeholder="Lead Source" {...form.register("source")} />
        {errors.source && (
          <p className="mt-1 text-xs text-destructive">
            {errors.source.message}
          </p>
        )}
      </div>

      <div>
        <Textarea placeholder="Notes" {...form.register("notes")} />
        {errors.notes && (
          <p className="mt-1 text-xs text-destructive">
            {errors.notes.message}
          </p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Saving..." : submitLabel}
      </Button>
    </form>
  );
}
