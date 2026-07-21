import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  useUpdateLeadStage,
} from "../hooks/useUpdateLeadStage";

import type {
  LeadStage,
} from "../types/lead.types";

interface Props {
  leadId: string;
  stage: LeadStage;
}

const stages: Array<{
  value: LeadStage;
  label: string;
}> = [
  {
    value: "NEW",
    label: "New",
  },
  {
    value: "CONTACTED",
    label: "Contacted",
  },
  {
    value: "COUNSELLING",
    label: "Counselling",
  },
  {
    value: "DOCUMENT_PENDING",
    label: "Document Pending",
  },
  {
    value: "PAYMENT_PENDING",
    label: "Payment Pending",
  },
  {
    value: "ADMISSION_DONE",
    label: "Admission Done",
  },
  {
    value: "LOST",
    label: "Lost",
  },
];

export default function LeadStageSelect({
  leadId,
  stage,
}: Props) {
  const mutation =
    useUpdateLeadStage();

  return (
    <Select
      value={stage}
      disabled={mutation.isPending}
      onValueChange={(value) =>
        mutation.mutate({
          leadId,
          stage:
            value as LeadStage,
        })
      }
    >
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>

      <SelectContent>
        {stages.map((item) => (
          <SelectItem
            key={item.value}
            value={item.value}
          >
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}