import express from "express";
import { getDashboardStats, getActivityDetails } from "../controllers/dashboardController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();

router.get("/stats", requireAuth, getDashboardStats);
router.get("/activity/:id", requireAuth, getActivityDetails);

export default router;
