import express from "express";
import { getDashboardStats, getActivityDetails, getLeaderboard } from "../controllers/dashboardController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();

router.get("/stats", requireAuth, getDashboardStats);
router.get("/activity/:id", requireAuth, getActivityDetails);
router.get("/leaderboard", requireAuth, getLeaderboard);

export default router;
