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

interface Props {
  leadId: string;
  status: string;
}

const statuses = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "ADMISSION_DONE",
];

export default function LeadStatusSelect({
  leadId,
  status,
}: Props) {
  const mutation =
    useUpdateLeadStatus();

  const handleChange = (
    value: string
  ) => {
    mutation.mutate({
      leadId,
      status: value,
    });
  };

  return (
    <Select
      defaultValue={status}
      onValueChange={
        handleChange
      }
    >
      <SelectTrigger className="w-[220px]">
        <SelectValue />
      </SelectTrigger>

      <SelectContent>
        {statuses.map(
          (item) => (
            <SelectItem
              key={item}
              value={item}
            >
              {item}
            </SelectItem>
          )
        )}
      </SelectContent>
    </Select>
  );
}