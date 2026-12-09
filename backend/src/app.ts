/**
 * Main Express application configuration.
 *
 * Configures middleware, CORS, API routes, static assets,
 * and global error handling.
 */

import express from "express";
import cors from "cors";
import helmet from "helmet";

import { errorMiddleware } from "./middlewares/error.middleware";

import authRoutes from "./modules/auth/auth.routes";
import organizationRoutes from "./modules/organization/organization.routes";
import userRoutes from "./modules/user/user.routes";
import LeadRoutes from "./modules/lead/lead.routes";
import followUpRoutes from "./modules/followup/followup.routes";
import dashboardRoutes from "./modules/dashboard/dashboard.routes";
import notificationRoutes from "./modules/notification/notification.routes";
import documentRoutes from "./modules/document/document.routes";
import platformDashboardRoutes from "./modules/platform-dashboard/platform-dashboard.routes";
import communicationRoutes from "./modules/communication/communication.routes";
import messageTemplateRoutes from "./modules/message-template/message-template.routes";
import automationRoutes from "./modules/automation/automation.routes";
import subscriptionRoutes from "./modules/subscription/subscription.routes";

const app = express();

app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin",
    },
  })
);

/**
 * Allowed frontend origins.
 *
 * Production frontend URL can be supplied through the FRONTEND_URL
 * environment variable. The deployed Vercel URL is also included
 * explicitly to avoid deployment issues.
 */
const allowedOrigins = [
  "http://localhost:5173",
  "https://nexora-admission-crm.vercel.app",
  process.env.FRONTEND_URL,
].filter((origin): origin is string => Boolean(origin));

/**
 * Configure Cross-Origin Resource Sharing.
 */
app.use(
  cors({
    origin: (origin, callback) => {
      /**
       * Allow requests without an Origin header.
       * Examples:
       * - Postman
       * - Render health checks
       * - Server-to-server requests
       */
      if (!origin) {
        return callback(null, true);
      }

      /**
       * Allow requests from approved frontend origins.
       */
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error(`Origin ${origin} is not allowed by CORS`)
      );
    },

    credentials: true,

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],
  })
);

/**
 * Parse JSON request bodies.
 */
app.use(
  express.json({
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
    },
  })
);

/**
 * Parse URL encoded request bodies.
 */
app.use(
  express.urlencoded({
    extended: true,
  })
);

/**
 * Health check endpoint.
 */
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "NEXORA API Running",
  });
});

/**
 * API Routes
 */
app.use("/api", documentRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/organizations", organizationRoutes);
app.use("/api/users", userRoutes);
app.use("/api/leads", LeadRoutes);
app.use("/api/followups", followUpRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/platform-dashboard", platformDashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/communications", communicationRoutes);
app.use("/api/message-templates", messageTemplateRoutes);
app.use("/api/automations", automationRoutes);
app.use("/api/subscriptions", subscriptionRoutes);

/**
 * Global error handler.
 */
app.use(errorMiddleware);

export default app;
