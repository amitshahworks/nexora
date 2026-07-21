import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  useUpdateLeadStatus,
} from "../hooks/useUpdateLeadStatus";

import type {
  LeadStatus,
} from "../types/lead.types";

interface Props {
  leadId: string;
  status: LeadStatus;
}

const statuses: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "ADMISSION_DONE",
  "LOST",
];

export default function LeadStatusSelect({
  leadId,
  status,
}: Props) {
  const mutation =
    useUpdateLeadStatus();

  return (
    <Select
      value={status}
      disabled={mutation.isPending}
      onValueChange={(value) =>
        mutation.mutate({
          leadId,
          status:
            value as LeadStatus,
        })
      }
    >
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>

      <SelectContent>
        {statuses.map((item) => (
          <SelectItem
            key={item}
            value={item}
          >
            {item.replaceAll(
              "_",
              " "
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}