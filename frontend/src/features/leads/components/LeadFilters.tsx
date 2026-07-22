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
  LeadStage,
  LeadStatus,
} from "../types/lead.types";

interface Props {
  search: string;
  setSearch: (
    value: string
  ) => void;

  status: LeadStatus | "";
  setStatus: (
    value: LeadStatus | ""
  ) => void;

  stage: LeadStage | "";
  setStage: (
    value: LeadStage | ""
  ) => void;

  setPage: (
    value: number
  ) => void;
}

export default function LeadFilters({
  search,
  setSearch,
  status,
  setStatus,
  stage,
  setStage,
  setPage,
}: Props) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:items-center">
      <Input
        placeholder="Search leads..."
        value={search}
        onChange={(event) => {
          setSearch(
            event.target.value
          );

          setPage(1);
        }}
        className="w-full sm:col-span-2 lg:w-80"
      />

      <Select
        value={
          status || "ALL"
        }
        onValueChange={(value) => {
          setStatus(
            value === "ALL"
              ? ""
              : (value as LeadStatus)
          );

          setPage(1);
        }}
      >
        <SelectTrigger className="w-full lg:w-[180px]">
          <SelectValue placeholder="Status" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="ALL">
            All Status
          </SelectItem>

          <SelectItem value="NEW">
            New
          </SelectItem>

          <SelectItem value="CONTACTED">
            Contacted
          </SelectItem>

          <SelectItem value="QUALIFIED">
            Qualified
          </SelectItem>

          <SelectItem value="ADMISSION_DONE">
            Admission Done
          </SelectItem>

          <SelectItem value="LOST">
            Lost
          </SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={
          stage || "ALL"
        }
        onValueChange={(value) => {
          setStage(
            value === "ALL"
              ? ""
              : (value as LeadStage)
          );

          setPage(1);
        }}
      >
        <SelectTrigger className="w-full lg:w-[220px]">
          <SelectValue placeholder="Stage" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="ALL">
            All Stages
          </SelectItem>

          <SelectItem value="NEW">
            New
          </SelectItem>

          <SelectItem value="CONTACTED">
            Contacted
          </SelectItem>

          <SelectItem value="COUNSELLING">
            Counselling
          </SelectItem>

          <SelectItem value="DOCUMENT_PENDING">
            Document Pending
          </SelectItem>

          <SelectItem value="PAYMENT_PENDING">
            Payment Pending
          </SelectItem>

          <SelectItem value="ADMISSION_DONE">
            Admission Done
          </SelectItem>

          <SelectItem value="LOST">
            Lost
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}