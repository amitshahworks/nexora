import { Input } from "@/components/ui/input";

export default function LeadFilters() {
  return (
    <div className="flex items-center gap-4">
      <Input
        placeholder="Search leads..."
        className="max-w-sm"
      />
    </div>
  );
}