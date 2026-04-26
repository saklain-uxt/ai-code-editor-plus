import mongoose from "mongoose";
import { Activity } from "../models/Activity.js";
import { generateDashboardInsights } from "../services/geminiAnalysisService.js";

export async function getDashboardStats(request, response, next) {
  try {
    const userId = new mongoose.Types.ObjectId(request.userId);
    console.log(`[Dashboard] Fetching stats for user: ${userId}`);

    const totalActivityCount = await Activity.countDocuments({ userId });
    console.log(`[Dashboard] Total activity records for user: ${totalActivityCount}`);

    // 1. Basic Stats
    const totalRuns = await Activity.countDocuments({ userId, type: "run" });
    const errorRuns = await Activity.countDocuments({ userId, type: "run", status: "error" });
    const successRuns = totalRuns - errorRuns;
    console.log(`[Dashboard] Runs: total=${totalRuns}, errors=${errorRuns}, success=${successRuns}`);
    
    const analysisStats = await Activity.aggregate([
      { $match: { userId, type: "analyze" } },
      { $group: { _id: null, totalErrors: { $sum: "$errorCount" }, totalAnalyzes: { $sum: 1 } } }
    ]);
    
    const analysisErrors = analysisStats[0]?.totalErrors || 0;
    const totalErrors = analysisErrors + errorRuns;
    const successRate = totalRuns > 0 ? Math.round((successRuns / totalRuns) * 100) : 0;

    // 2. Language Distribution
    const languageStats = await Activity.aggregate([
      { $match: { userId } },
      { $group: { _id: "$language", count: { $sum: 1 } } },
      { $project: { name: "$_id", value: "$count", _id: 0 } }
    ]);
    console.log(`[Dashboard] Language stats:`, JSON.stringify(languageStats));

    // Ensure we have some data even if empty
    const formattedLanguageData = languageStats.length > 0 
      ? languageStats 
      : [{ name: "None", value: 1 }];

    // 3. Error Trends (Last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setUTCHours(0, 0, 0, 0);
    sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6); // Include today

    const trendsRaw = await Activity.aggregate([
      { 
        $match: { 
          userId, 
          timestamp: { $gte: sevenDaysAgo } 
        } 
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
          analysisErrors: { $sum: { $cond: [{ $eq: ["$type", "analyze"] }, "$errorCount", 0] } },
          runErrors: { $sum: { $cond: [{ $and: [{ $eq: ["$type", "run"] }, { $eq: ["$status", "error"] }] }, 1, 0] } }
        }
      },
      { $project: { name: "$_id", errors: { $add: ["$analysisErrors", "$runErrors"] }, _id: 0 } }
    ]);
    console.log(`[Dashboard] Raw trends:`, JSON.stringify(trendsRaw));

    // Fill in missing days for a smooth graph
    const trendMap = new Map(trendsRaw.map(t => [t.name, t.errors]));
    const trends = [];
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setUTCDate(d.getUTCDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const shortName = `${monthNames[d.getUTCMonth()]} ${d.getUTCDate()}`;
      
      trends.push({
        name: shortName,
        errors: trendMap.get(dateStr) || 0
      });
    }

    // 4. Recent Activity
    const recentActivity = await Activity.find({ userId })
      .sort({ timestamp: -1 })
      .limit(15)
      .lean();

    const recentActivityFormatted = recentActivity.map(a => ({
      id: a._id,
      title: a.type === "run" ? `Ran ${a.filename}` : `Analyzed ${a.filename}`,
      time: formatTimeAgo(a.timestamp),
      type: a.type,
      status: a.status
    }));

    // 5. Generate AI Insights via Gemini
    const aiInsights = await generateDashboardInsights({
      stats: {
        totalRuns,
        totalErrors,
        aiFixes: analysisStats[0]?.totalAnalyzes || 0,
        successRate: `${successRate}%`
      },
      languageData: formattedLanguageData,
      recentActivity: recentActivityFormatted
    });

    response.json({
      stats: {
        totalRuns,
        totalErrors,
        aiFixes: analysisStats[0]?.totalAnalyzes || 0,
        successRate: `${successRate}%`
      },
      languageData: formattedLanguageData,
      errorData: trends,
      recentActivity: recentActivityFormatted,
      aiInsights
    });
  } catch (error) {
    next(error);
  }
}

export async function getActivityDetails(request, response, next) {
  try {
    const { id } = request.params;
    const userId = new mongoose.Types.ObjectId(request.userId);

    const activity = await Activity.findOne({ _id: id, userId }).lean();

    if (!activity) {
      const error = new Error("Activity record not found.");
      error.statusCode = 404;
      error.code = "NOT_FOUND";
      throw error;
    }

    response.json(activity);
  } catch (error) {
    next(error);
  }
}

function formatTimeAgo(date) {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(date).toLocaleDateString();
}
