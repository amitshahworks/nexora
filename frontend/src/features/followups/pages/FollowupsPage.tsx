import PageHeader
  from "@/components/common/PageHeader";

import FollowupTable
  from "../components/FollowupTable";

import { useFollowups }
  from "../hooks/useFollowups";

export default function FollowupsPage() {
  const {
    data = [],
    isLoading,
    isError,
  } = useFollowups();

  if (isLoading) {
    return (
      <div>
        Loading followups...
      </div>
    );
  }

  if (isError) {
    return (
      <div>
        Failed to load followups.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Followups"
        description="Manage all followups"
      />

      <FollowupTable
        followups={data}
      />
    </div>
  );
}