import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, ".env") });

const activitySchema = new mongoose.Schema({
    userId: mongoose.Schema.Types.ObjectId,
    type: String,
    language: String,
    status: String,
    errorCount: Number,
    timestamp: Date
});

const Activity = mongoose.model("Activity", activitySchema);

async function debug() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB");

    const userId = new mongoose.Types.ObjectId("69ee3e09f701c32382bfd408");
    const count = await Activity.countDocuments({ userId });
    console.log(`Total records for user: ${count}`);

    const records = await Activity.find({ userId }).sort({ timestamp: -1 }).limit(10);
    console.log("Recent records:");
    console.log(JSON.stringify(records, null, 2));

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const trendsRaw = await Activity.aggregate([
      { $match: { userId, timestamp: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
          analysisErrors: { $sum: { $cond: [{ $eq: ["$type", "analyze"] }, "$errorCount", 0] } },
          runErrors: { $sum: { $cond: [{ $and: [{ $eq: ["$type", "run"] }, { $eq: ["$status", "error"] }] }, 1, 0] } }
        }
      }
    ]);
    console.log("Trends Raw result:");
    console.log(JSON.stringify(trendsRaw, null, 2));

    await mongoose.disconnect();
}

debug().catch(console.error);
