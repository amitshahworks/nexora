/**
 * Application entry point for the Nexora backend API.
 *
 * This file is responsible for starting the Express server and initializing
 * background schedulers after the HTTP server is running.
 *
 * Keep this file limited to application bootstrap logic only.
 * Do not add business logic, route logic, or database operations here.
 */

import "dotenv/config";

import app from "./app";
import { validateJwtConfiguration } from "./utils/jwt";
import { startFollowupDueScheduler } from "./jobs/followupDue.scheduler";
import { startOverdueScheduler } from "./jobs/overdue.scheduler";
import { startSummaryScheduler } from "./jobs/summary.scheduler";

/**
 * Server port configuration.
 *
 * Uses the environment-defined PORT in production/deployment environments.
 * Falls back to 5000 for local development.
 */
const PORT = process.env.PORT || 5000;

validateJwtConfiguration();

/**
 * Starts the HTTP server and initializes background jobs.
 *
 * Schedulers are started only after the API server is successfully listening.
 * Each scheduler is wrapped separately so one failed scheduler startup does
 * not prevent the remaining schedulers from starting.
 */
app.listen(Number(PORT), "0.0.0.0", () => {
  console.log(`🚀 Server running on port ${PORT}`);

  try {
    startFollowupDueScheduler();
  } catch (error) {
    console.error("Failed to start Follow-up Due Scheduler", error);
  }

  try {
    startOverdueScheduler();
  } catch (error) {
    console.error("Failed to start Overdue Scheduler", error);
  }

  try {
    startSummaryScheduler();
  } catch (error) {
    console.error("Failed to start Summary Scheduler", error);
  }
});
