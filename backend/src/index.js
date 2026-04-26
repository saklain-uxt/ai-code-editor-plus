import dotenv from "dotenv";
import { createApp } from "./app.js";
import { config } from "./config.js";

dotenv.config();

const app = createApp();

app.listen(config.port, () => {
  console.log(`Backend server is running on http://localhost:${config.port}`);
});
