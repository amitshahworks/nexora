import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  useUsers,
} from "@/features/users/hooks/useUsers";

import {
  useAssignLead,
} from "../hooks/useAssignLead";

interface Props {
  leadId: string;
  assignedToId?: string | null;
}

export default function LeadAssignSelect({
  leadId,
  assignedToId,
}: Props) {
  const mutation = useAssignLead();

  const {
    data,
    isLoading,
  } = useUsers({
    role: "COUNSELOR",
    limit: 100,
  });

  const counselors =
    data?.users.filter(
      (user) =>
        user.role === "COUNSELOR" &&
        user.isActive
    ) ?? [];

  return (
    <Select
      value={assignedToId ?? "unassigned"}
      onValueChange={(value) => {
        if (value === "unassigned") {
          return;
        }

        mutation.mutate({
          leadId,
          assignedToId: value,
        });
      }}
    >
      <SelectTrigger className="w-[240px]">
        <SelectValue
          placeholder={
            isLoading
              ? "Loading..."
              : "Select Counselor"
          }
        />
      </SelectTrigger>

      <SelectContent>
        <SelectItem value="unassigned">
          Unassigned
        </SelectItem>

        {counselors.map((counselor) => (
          <SelectItem
            key={counselor.id}
            value={counselor.id}
          >
            {counselor.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}