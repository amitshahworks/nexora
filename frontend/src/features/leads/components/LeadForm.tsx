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

import type {
  LeadFormData,
} from "../schemas/lead.schema";

import { leadSchema } from "../schemas/lead.schema";

interface Props {
  onSubmit: (
    data: LeadFormData
  ) => void;

  loading?: boolean;
}

export default function LeadForm({
  onSubmit,
  loading,
}: Props) {
  const form =
    useForm<LeadFormData>({
      resolver:
        zodResolver(
          leadSchema
        ),
    });

  return (
    <form
      onSubmit={form.handleSubmit(
        onSubmit
      )}
      className="space-y-5"
    >
      <div>
        <Input
          placeholder="Student Name"
          {...form.register(
            "name"
          )}
        />
      </div>

      <div>
        <Input
          placeholder="Email"
          {...form.register(
            "email"
          )}
        />
      </div>

      <div>
        <Input
          placeholder="Phone"
          {...form.register(
            "phone"
          )}
        />
      </div>

      <div>
        <Input
          placeholder="Lead Source"
          {...form.register(
            "source"
          )}
        />
      </div>

      <div>
        <Textarea
          placeholder="Notes"
          {...form.register(
            "notes"
          )}
        />
      </div>

      <Button
        className="w-full"
        disabled={loading}
      >
        {loading
          ? "Creating..."
          : "Create Lead"}
      </Button>
    </form>
  );
}