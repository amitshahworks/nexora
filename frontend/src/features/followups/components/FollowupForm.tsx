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
  followupSchema,
  type FollowupFormData,
} from "../schemas/followup.schema";

interface Props {
  onSubmit: (
    data: FollowupFormData
  ) => void;

  loading?: boolean;
}

export default function FollowupForm({
  onSubmit,
  loading,
}: Props) {
  const form =
    useForm<FollowupFormData>({
      resolver:
        zodResolver(
          followupSchema
        ),
    });

  return (
    <form
      onSubmit={form.handleSubmit(
        onSubmit
      )}
      className="space-y-5"
    >
      <Input
        placeholder="Title"
        {...form.register(
          "title"
        )}
      />

      <Input
        type="datetime-local"
        {...form.register(
          "dueDate"
        )}
      />

      <Textarea
        placeholder="Notes"
        {...form.register(
          "notes"
        )}
      />

      <Button
        className="w-full"
        disabled={loading}
      >
        {loading
          ? "Creating..."
          : "Create Followup"}
      </Button>
    </form>
  );
}