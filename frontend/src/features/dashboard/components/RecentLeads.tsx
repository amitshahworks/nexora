import { Card } from "@/components/ui/card";

interface Lead {
  _id?: string;
  name: string;
  course?: string;
  status?: string;
}

interface Props {
  leads: Lead[];
}

export default function RecentLeads({
  leads,
}: Props) {
  return (
    <Card className="p-6">
      <h3 className="font-semibold mb-4">
        Recent Leads
      </h3>

      {leads.length === 0 ? (
        <p className="text-muted-foreground">
          No recent leads
        </p>
      ) : (
        <div className="space-y-4">
          {leads.map((lead) => (
            <div
              key={lead._id || lead.name}
              className="flex justify-between border-b pb-3"
            >
              <div>
                <p className="font-medium">
                  {lead.name}
                </p>

                <p className="text-sm text-muted-foreground">
                  {lead.course}
                </p>
              </div>

              <span className="text-xs text-muted-foreground">
                {lead.status || "New"}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}