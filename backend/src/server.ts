import app from "./app";
import { startFollowupDueScheduler} from "./jobs/followupDue.scheduler";
import { startOverdueScheduler } from "./jobs/overdue.scheduler";
import { startSummaryScheduler } from "./jobs/summary.scheduler";

const PORT =
  process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(
    `🚀 Server running on port ${PORT}`
  );

  startFollowupDueScheduler();
  startOverdueScheduler();
  startSummaryScheduler();
});