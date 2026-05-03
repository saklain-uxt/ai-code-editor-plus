import express from "express";
import { analyze, getStatus, runCode, chat } from "../controllers/editorController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();

// All editor routes require a valid JWT
router.get("/status", requireAuth, getStatus);
router.post("/analyze", requireAuth, analyze);
router.post("/run", requireAuth, runCode);
router.post("/chat", requireAuth, chat);

export default router;
