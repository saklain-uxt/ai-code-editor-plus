import dotenv from "dotenv";
import { fileURLToPath } from "url";
import path from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Always load from backend root regardless of working directory
dotenv.config({ path: path.join(__dirname, "../.env") });


export const config = {
  port: Number(process.env.PORT ?? process.env.API_PORT ?? 8787),
  model: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
  analysisTimeoutMs: Number(process.env.ANALYSIS_TIMEOUT_MS ?? 12000),
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  mongoUri: process.env.MONGO_URI ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "change_this_secret_in_production",
};

export const supportedLanguages = {
  typescript: "TypeScript",
  javascript: "JavaScript",
  java: "Java",
  python: "Python",
  cpp: "C++",
  c: "C",
};
