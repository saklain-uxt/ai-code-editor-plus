import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

async function run() {
  try {
    const headers = {
      "Authorization": `Bearer ${process.env.XAI_API_KEY}`,
      "Content-Type": "application/json"
    };

    const response = await axios.post("https://api.x.ai/v1/chat/completions", {
      model: process.env.XAI_MODEL || "grok-2-latest",
      messages: [{ role: "user", content: "Hello world" }],
    }, { headers });

    console.log(response.data.choices[0].message.content);
  } catch (error) {
    console.error("Error calling Grok API:");
    console.error(error.response?.data || error.message);
  }
}

run();
