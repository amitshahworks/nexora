import { Input } from "@/components/ui/input";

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
  setSearch: (value: string) => void;

  status: LeadStatus | "";
  setStatus: (value: LeadStatus | "") => void;

  stage: LeadStage | "";
  setStage: (value: LeadStage | "") => void;

  setPage: (value: number) => void;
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
    <div className="flex flex-col gap-4 md:flex-row">
      <Input
        placeholder="Search leads..."
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        className="md:w-80"
      />

      <Select
        value={status || "ALL"}
        onValueChange={(value) => {
          setStatus(
            value === "ALL"
              ? ""
              : (value as LeadStatus)
          );
          setPage(1);
        }}
      >
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="Status" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="ALL">
            All Status
          </SelectItem>

          <SelectItem value="NEW">NEW</SelectItem>
          <SelectItem value="CONTACTED">CONTACTED</SelectItem>
          <SelectItem value="QUALIFIED">QUALIFIED</SelectItem>
          <SelectItem value="ADMISSION_DONE">ADMISSION_DONE</SelectItem>
          <SelectItem value="LOST">LOST</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={stage || "ALL"}
        onValueChange={(value) => {
          setStage(
            value === "ALL"
              ? ""
              : (value as LeadStage)
          );
          setPage(1);
        }}
      >
        <SelectTrigger className="w-[220px]">
          <SelectValue placeholder="Stage" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="ALL">
            All Stages
          </SelectItem>

          <SelectItem value="NEW">NEW</SelectItem>
          <SelectItem value="CONTACTED">CONTACTED</SelectItem>
          <SelectItem value="COUNSELLING">COUNSELLING</SelectItem>
          <SelectItem value="DOCUMENT_PENDING">DOCUMENT_PENDING</SelectItem>
          <SelectItem value="PAYMENT_PENDING">PAYMENT_PENDING</SelectItem>
          <SelectItem value="ADMISSION_DONE">ADMISSION_DONE</SelectItem>
          <SelectItem value="LOST">LOST</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}