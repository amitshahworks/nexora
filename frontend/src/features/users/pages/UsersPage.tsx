import PageHeader from "@/components/common/PageHeader";

import AddUserDialog from "../components/AddUserDialog";
import UserTable from "../components/UserTable";

export default function UsersPage() {
  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Users"
          description="Manage administrators and counselors"
        />

        <AddUserDialog />
      </div>

      <UserTable />
    </div>
  );
}