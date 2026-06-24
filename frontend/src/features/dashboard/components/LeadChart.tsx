import { Card } from "@/components/ui/card";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  Tooltip,
} from "recharts";

interface Trend {
  month: string;
  leads: number;
}

interface Props {
  data?: Trend[];
}

export default function LeadChart({
  data = [],
}: Props) {
  return (
    <Card className="p-6 h-[400px]">
      <h3 className="font-semibold mb-6">
        Lead Growth
      </h3>

      {data.length === 0 ? (
        <div className="flex items-center justify-center h-[300px] text-muted-foreground">
          No chart data
        </div>
      ) : (
        <ResponsiveContainer
          width="100%"
          height="90%"
        >
          <LineChart data={data}>
            <XAxis dataKey="month" />

            <Tooltip />

            <Line
              type="monotone"
              dataKey="leads"
              stroke="#3b82f6"
              strokeWidth={3}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}