import { Bell, Search } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";

export default function AppNavbar() {
  return (
    <header className="h-16 border-b bg-background flex items-center justify-between px-6">
      <div className="relative w-80">
        <Search
          size={18}
          className="absolute left-3 top-3 text-muted-foreground"
        />

        <Input
          className="pl-10"
          placeholder="Search..."
        />
      </div>

      <div className="flex items-center gap-5">
        <Bell size={22} />

        <Avatar>
          <div className="h-full w-full flex items-center justify-center bg-primary text-primary-foreground">
            A
          </div>
        </Avatar>
      </div>
    </header>
  );
}