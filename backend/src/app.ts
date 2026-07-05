import express from "express";
import path from "path";
import { errorMiddleware } from "./middlewares/error.middleware";
import organizationRoutes from "./modules/organization/organization.routes";
import authRoutes from "./modules/auth/auth.routes";
import userRoutes from "./modules/user/user.routes";

import  LeadRoutes  from "./modules/lead/lead.routes";

import followUpRoutes from "./modules/followup/followup.routes"
import dashboardRoutes from "./modules/dashboard/dashboard.routes";

import notificationRoutes from "./modules/notification/notification.routes";
import documentRoutes from "./modules/document/document.routes";

import cors from "cors";

const app = express();

app.use(
  cors({
    origin:
      "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "NEXORA API Running",
  });
});

app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.use("/api", documentRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/organizations", organizationRoutes);
app.use("/api/users", userRoutes);
app.use("/api/leads", LeadRoutes);
app.use("/api/followups", followUpRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use(errorMiddleware);

export default app;