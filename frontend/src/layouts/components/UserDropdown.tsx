import { Avatar } from "@/components/ui/avatar";

export default function UserDropdown() {
  return (
    <div className="flex items-center gap-3">
      <Avatar />

      <div>
        <p className="font-medium">
          Amit Shah
        </p>

        <p className="text-xs text-muted-foreground">
          Administrator
        </p>
      </div>
    </div>
  );
}