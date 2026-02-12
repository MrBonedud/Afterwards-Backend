import express, { Application, Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import prisma from "./db";
import { apiLimiter } from "./middleware/rateLimiter";
import { startCleanupJob } from "./jobs/cleanup";

// Routes Import
import albumRoutes from "./routes/albums";
import photoRoutes from "./routes/photos";
import downloadRoutes from "./routes/download";
import authRoutes from "./routes/auth";

dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 5000;

// Trust proxy in production (for Render, Heroku, etc.)
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// Middleware
const frontendOrigins = (
  process.env.FRONTEND_URLS ||
  process.env.FRONTEND_URL ||
  "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: frontendOrigins,
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

// Routes
app.use("/auth", authRoutes);
app.use("/albums", apiLimiter, albumRoutes);
app.use("/", apiLimiter, photoRoutes);
app.use("/", apiLimiter, downloadRoutes);

// Test route
app.get("/", (req: Request, res: Response) => {
  res.json({ message: "Photo share API running" });
});

// Test DB connection
app.get("/health", async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", message: "Database connected" });
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({
      status: "error",
      message: "Database connection failed",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Start cleanup job
startCleanupJob();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
