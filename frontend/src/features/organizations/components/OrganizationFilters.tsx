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

import type {
  Plan,
} from "../types/organization.types";

interface Props {
  search: string;
  setSearch: (value: string) => void;

  plan: Plan | "";
  setPlan: (value: Plan | "") => void;

  isActive: string;
  setIsActive: (value: string) => void;

  setPage: (value: number) => void;
}

export default function OrganizationFilters({
  search,
  setSearch,
  plan,
  setPlan,
  isActive,
  setIsActive,
  setPage,
}: Props) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <Input
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        placeholder="Search organizations..."
        className="md:max-w-sm"
      />

      <div className="flex gap-3">
        <Select
          value={plan || "ALL"}
          onValueChange={(value) => {
            setPlan(
              value === "ALL"
                ? ""
                : (value as Plan)
            );
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Plan" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="ALL">
              All Plans
            </SelectItem>

            <SelectItem value="FREE">
              Free
            </SelectItem>

            <SelectItem value="PRO">
              Pro
            </SelectItem>

            <SelectItem value="ENTERPRISE">
              Enterprise
            </SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={isActive || "ALL"}
          onValueChange={(value) => {
            setIsActive(
              value === "ALL"
                ? ""
                : value
            );
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="ALL">
              All Status
            </SelectItem>

            <SelectItem value="true">
              Active
            </SelectItem>

            <SelectItem value="false">
              Suspended
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}