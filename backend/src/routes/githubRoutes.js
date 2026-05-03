import express from "express";
import { loadRepo, getFile } from "../controllers/githubController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();

router.post("/load", requireAuth, loadRepo);
router.get("/file", requireAuth, getFile);

export default router;
