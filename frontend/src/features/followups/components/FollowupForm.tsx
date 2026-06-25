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

      defaultValues: {
        title: "",
        notes: "",
        dueDate: "",
      },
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
          placeholder="Title"
          {...form.register(
            "title"
          )}
        />

        {form.formState.errors
          .title && (
          <p className="text-sm text-red-500 mt-1">
            {
              form
                .formState
                .errors.title
                ?.message
            }
          </p>
        )}
      </div>

      <div>
        <Input
          type="datetime-local"
          {...form.register(
            "dueDate"
          )}
        />

        {form.formState.errors
          .dueDate && (
          <p className="text-sm text-red-500 mt-1">
            {
              form
                .formState
                .errors
                .dueDate
                ?.message
            }
          </p>
        )}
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
        type="submit"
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