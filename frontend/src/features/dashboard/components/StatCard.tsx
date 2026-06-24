import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";

interface Props {
  title: string;
  value: string;
  icon: LucideIcon;
  change?: string;
}

export default function StatCard({
  title,
  value,
  icon: Icon,
  change,
}: Props) {
  return (
    <Card className="p-6">
      <div className="flex justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            {title}
          </p>

          <h2 className="text-3xl font-bold mt-2">
            {value}
          </h2>

          {change && (
            <p className="text-xs text-green-600 mt-2">
              {change}
            </p>
          )}
        </div>

        <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
          <Icon
            size={22}
            className="text-primary"
          />
        </div>
      </div>
    </Card>
  );
}