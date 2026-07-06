"use strict";
/**
 * Application entry point for the Nexora backend API.
 *
 * This file is responsible for starting the Express server and initializing
 * background schedulers after the HTTP server is running.
 *
 * Keep this file limited to application bootstrap logic only.
 * Do not add business logic, route logic, or database operations here.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = __importDefault(require("./app"));
const followupDue_scheduler_1 = require("./jobs/followupDue.scheduler");
const overdue_scheduler_1 = require("./jobs/overdue.scheduler");
const summary_scheduler_1 = require("./jobs/summary.scheduler");
/**
 * Server port configuration.
 *
 * Uses the environment-defined PORT in production/deployment environments.
 * Falls back to 5000 for local development.
 */
const PORT = process.env.PORT || 5000;
/**
 * Starts the HTTP server and initializes background jobs.
 *
 * Schedulers are started only after the API server is successfully listening.
 * Each scheduler is wrapped separately so one failed scheduler startup does
 * not prevent the remaining schedulers from starting.
 */
app_1.default.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    try {
        (0, followupDue_scheduler_1.startFollowupDueScheduler)();
    }
    catch (error) {
        console.error("Failed to start Follow-up Due Scheduler", error);
    }
    try {
        (0, overdue_scheduler_1.startOverdueScheduler)();
    }
    catch (error) {
        console.error("Failed to start Overdue Scheduler", error);
    }
    try {
        (0, summary_scheduler_1.startSummaryScheduler)();
    }
    catch (error) {
        console.error("Failed to start Summary Scheduler", error);
    }
});
//# sourceMappingURL=server.js.map