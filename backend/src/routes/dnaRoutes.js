import express from "express";
import * as dnaController from "../controllers/dnaController.js";

const router = express.Router();

router.post("/analyze-raw", dnaController.analyzeRawCode);
router.post("/analyze-repo", dnaController.analyzeGithubRepo);
router.post("/detect", dnaController.detectFramework);

export default router;
