import express from "express";

import authRoutes from "./modules/auth/auth.routes";
import { authMiddleware } from "./middlewares/auth.middleware";
import { authorize } from "./middlewares/authorize.middleware";
import { Role } from "@prisma/client";
import userRoutes from "./modules/user/user.routes";

const app = express();

// Middleware
app.use(express.json());

// Health Check
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "NEXORA API Running",
  });
});

app.get("/api/me",authMiddleware,(_req, res) => {
    res.json({
      success: true,
      message: "Protected Route",
    });
  }
);

app.get("/api/admin-test",authMiddleware,authorize(Role.ADMIN),(_req, res) => {
    res.json({
      success: true,
      message: "Welcome Admin",
    });
  }
);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);

export default app;