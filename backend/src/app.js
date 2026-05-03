import express from "express";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "./config.js";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import authRoutes from "./routes/authRoutes.js";
import editorRoutes from "./routes/editorRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import githubRoutes from "./routes/githubRoutes.js";
import dnaRoutes from "./routes/dnaRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Connect to MongoDB (non-blocking: server still starts without DB)
if (config.mongoUri) {
  mongoose
    .connect(config.mongoUri)
    .then(() => console.log("MongoDB connected."))
    .catch((err) => console.error("MongoDB connection error:", err.message));
} else {
  console.warn("MONGO_URI is not set. Auth endpoints will not work until it is configured.");
}

export function createApp() {
  const app = express();
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.jsdelivr.net"],
        "worker-src": ["'self'", "blob:"],
        "img-src": ["'self'", "data:", "https://*"],
      },
    },
  }));
  app.use(cors());
  app.use(compression());
  app.use(express.json({ limit: "1mb" }));

  // Mount API routes
  app.use("/api/auth", authRoutes);
  app.use("/api/editor", editorRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/github", githubRoutes);
  app.use("/api/dna", dnaRoutes);

  // Serve static files from the frontend/dist directory
  const frontendPath = path.join(__dirname, "../../frontend/dist");
  app.use(express.static(frontendPath));

  // Catch-all route to serve the frontend's index.html for client-side routing
  app.get(/(.*)/, (req, res) => {
    res.sendFile(path.join(frontendPath, "index.html"));
  });

  app.use((error, _request, response, _next) => {
    response.status(error.statusCode ?? 500).json({
      error: error.message ?? "Unexpected server error.",
      code: error.code ?? "SERVER_ERROR",
    });
  });

  return app;
}
