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

interface Props {
  search: string;
  setSearch: (
    value: string
  ) => void;

  status: string;
  setStatus: (
    value: string
  ) => void;

  stage: string;
  setStage: (
    value: string
  ) => void;
}

export default function LeadFilters({
  search,
  setSearch,
  status,
  setStatus,
  stage,
  setStage,
}: Props) {
  return (
    <div className="flex flex-col gap-4 md:flex-row">
      <Input
        placeholder="Search leads..."
        value={search}
        onChange={(e) =>
          setSearch(
            e.target.value
          )
        }
        className="md:w-80"
      />

      <Select
        value={status}
        onValueChange={
          setStatus
        }
      >
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="Status" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="">
            All Status
          </SelectItem>

          <SelectItem value="NEW">
            NEW
          </SelectItem>

          <SelectItem value="CONTACTED">
            CONTACTED
          </SelectItem>

          <SelectItem value="QUALIFIED">
            QUALIFIED
          </SelectItem>

          <SelectItem value="ADMISSION_DONE">
            ADMISSION_DONE
          </SelectItem>

          <SelectItem value="LOST">
            LOST
          </SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={stage}
        onValueChange={
          setStage
        }
      >
        <SelectTrigger className="w-[220px]">
          <SelectValue placeholder="Stage" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="">
            All Stages
          </SelectItem>

          <SelectItem value="NEW">
            NEW
          </SelectItem>

          <SelectItem value="CONTACTED">
            CONTACTED
          </SelectItem>

          <SelectItem value="COUNSELLING">
            COUNSELLING
          </SelectItem>

          <SelectItem value="DOCUMENT_PENDING">
            DOCUMENT_PENDING
          </SelectItem>

          <SelectItem value="PAYMENT_PENDING">
            PAYMENT_PENDING
          </SelectItem>

          <SelectItem value="ADMISSION_DONE">
            ADMISSION_DONE
          </SelectItem>

          <SelectItem value="LOST">
            LOST
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}