import express from "express";

import authRoutes from "./modules/auth/auth.routes";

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

// Routes
app.use("/api/auth", authRoutes);

export default app;