import axios from "axios";
import { config, supportedLanguages } from "../config.js";

const XAI_API_URL = "https://api.x.ai/v1/chat/completions";

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeDiagnostics(diagnostics, code) {
  if (!diagnostics || !Array.isArray(diagnostics)) return [];
  const lines = code.split(/\r?\n/);
  const totalLines = Math.max(lines.length, 1);

  return diagnostics.map((diagnostic) => {
    const startLine = clamp(diagnostic.line || 1, 1, totalLines);
    const endLine = clamp(diagnostic.endLine || startLine, startLine, totalLines);
    const startLineLength = (lines[startLine - 1] ?? "").length + 1;
    const endLineLength = (lines[endLine - 1] ?? "").length + 1;
    const startColumn = clamp(diagnostic.column || 1, 1, startLineLength);
    const endColumn = clamp(diagnostic.endColumn || startColumn, startColumn, endLineLength);

    return {
      ...diagnostic,
      line: startLine,
      column: startColumn,
      endLine,
      endColumn,
    };
  });
}

export function isGrokConfigured() {
  return Boolean(config.xaiApiKey && config.xaiApiKey !== "your_xai_api_key_here");
}

function formatXaiError(error, fallbackMessage) {
  const responseData = error?.response?.data;
  const responseMessage =
    responseData?.error?.message ||
    responseData?.error ||
    responseData?.message ||
    responseData?.detail ||
    "";

  if (error?.response?.status === 401) {
    return "The AI service rejected the configured XAI API key.";
  }

  if (error?.response?.status === 429) {
    return "The AI service rate limit or quota was reached. Please try again shortly.";
  }

  if (error?.response?.status === 400) {
    return responseMessage
      ? `The AI service rejected this request: ${responseMessage}`
      : "The AI service rejected this request. Check the selected model and request payload.";
  }

  if (error?.code === "ECONNABORTED") {
    return "The AI service took too long to respond.";
  }

  if (error?.request && !error?.response) {
    return "The backend could not reach the AI service. Check network access from the backend server.";
  }

  if (responseMessage) {
    return `${fallbackMessage} ${responseMessage}`.trim();
  }

  return fallbackMessage;
}

async function callGrok(systemInstruction, prompt, jsonMode = false) {
  const headers = {
    "Authorization": `Bearer ${config.xaiApiKey}`,
    "Content-Type": "application/json"
  };

  const body = {
    model: config.model,
    messages: [
      { role: "system", content: systemInstruction },
      { role: "user", content: prompt }
    ],
    response_format: jsonMode ? { type: "json_object" } : undefined,
    temperature: 0.1
  };

  const response = await axios.post(XAI_API_URL, body, { headers });
  const content = response.data.choices[0].message.content;
  
  if (jsonMode) {
    try {
      return JSON.parse(content);
    } catch (e) {
      console.error("Failed to parse Grok JSON response:", content);
      throw new Error("Invalid JSON response from Grok");
    }
  }
  
  return content;
}

export async function analyzeWithGrok({ code, language, filename, compilerDiagnostics }) {
  if (!isGrokConfigured()) {
    return {
      aiEnabled: false,
      model: null,
      summary: compilerDiagnostics.length
        ? "Exact compiler diagnostics were collected, but AI fixes are disabled until a Grok API key is configured."
        : "AI analysis is disabled until a Grok API key is configured.",
      mistakes: "No AI analysis available.",
      logicBreakdown: "No AI analysis available.",
      fixSummary: "Add XAI_API_KEY to backend/.env to enable automatic fixes and richer code explanations.",
      diagnostics: [],
      fixedCode: code,
    };
  }

  const compilerContext = compilerDiagnostics.length
    ? `Compiler diagnostics:\n${compilerDiagnostics
        .map(
          (diagnostic) =>
            `- [${diagnostic.severity}] line ${diagnostic.line}, column ${diagnostic.column}: ${diagnostic.message}`,
        )
        .join("\n")}`
    : "Compiler diagnostics: none or unavailable for this language on the current machine.";

  const systemInstruction = `You are an expert code diagnostics assistant inside a browser IDE.
Analyze only the single file provided by the user.
If architectural violations or compiler diagnostics are provided, use them as the primary focus for fixes.
You are specifically looking for **Architectural Drift**:
- **Layer Violation**: Direct database calls or heavy logic in UI/Routes.
- **Complexity**: Functions exceeding 20-30 lines.
- **Consistency**: Mixing 'type' and 'interface', or inconsistent naming conventions (camelCase vs snake_case).
- **Modern Standards**: Using class components instead of functional hooks in React.

Return clear diagnostics with precise 1-based line and column ranges.
Use severity error for hard architectural violations and warning for soft drift.
Preserve the user's intent when producing fixedCode.
Prefer practical, minimal fixes over large rewrites.

IMPORTANT: You MUST return a JSON object with the following structure:
{
  "summary": "Bullet points detailing the general overview",
  "mistakes": "Bullet points explaining exactly what was wrong",
  "logicBreakdown": "Step-by-step logic walkthrough of the code",
  "fixSummary": "Brief summary of the changes made",
  "diagnostics": [
    {
      "severity": "error" | "warning" | "info",
      "message": "Description of the issue",
      "line": number,
      "column": number,
      "endLine": number,
      "endColumn": number,
      "source": "Grok"
    }
  ],
  "fixedCode": "The complete corrected code"
}`;

  const prompt = `Language: ${supportedLanguages[language] ?? language}. Filename: ${filename}.\n${compilerContext}\n\nAnalyze this code for likely errors and produce a corrected version.\n\n\`\`\`${language}\n${code}\n\`\`\``;

  try {
    const analysis = await callGrok(systemInstruction, prompt, true);

    return {
      aiEnabled: true,
      model: config.model,
      summary: analysis.summary,
      mistakes: analysis.mistakes,
      logicBreakdown: analysis.logicBreakdown,
      fixSummary: analysis.fixSummary,
      diagnostics: normalizeDiagnostics(analysis.diagnostics, code),
      fixedCode: analysis.fixedCode?.trim() ? analysis.fixedCode : code,
    };
  } catch (error) {
    console.error("Grok Analysis Error:", error.response?.data || error.message);
    throw error;
  }
}

export async function generateDashboardInsights({ stats, languageData, recentActivity }) {
  if (!isGrokConfigured()) {
    return {
      mainInsight: "AI Insights are disabled until a Grok API key is configured.",
      points: ["Add XAI_API_KEY to enable personalized coding advice."]
    };
  }

  const activityContext = recentActivity.length > 0
    ? `Recent Activity:\n${recentActivity.map(a => `- ${a.title} (${a.status})`).join("\n")}`
    : "No recent activity recorded.";

  const languagesContext = languageData.map(l => `${l.name}: ${l.value} uses`).join(", ");

  const systemInstruction = `You are a coding mentor AI.
Analyze the provided user statistics and activity history from their IDE.
Provide one short, encouraging 'mainInsight' (max 2 sentences) about their progress.
Provide 2-3 specific 'points' of advice or observations about their coding patterns, errors, or language usage.
Be technical but supportive.

IMPORTANT: You MUST return a JSON object with the following structure:
{
  "mainInsight": "string",
  "points": ["string", "string"]
}`;

  const prompt = `User Stats:
- Total Runs: ${stats.totalRuns}
- Total Errors: ${stats.totalErrors}
- AI Analyses: ${stats.aiFixes}
- Success Rate: ${stats.successRate}

Language Usage: ${languagesContext}

${activityContext}`;

  try {
    return await callGrok(systemInstruction, prompt, true);
  } catch (error) {
    console.error("Grok Insights Error:", error.response?.data || error.message);
    return {
      mainInsight: "I'm still analyzing your patterns. Keep coding to get more detailed insights!",
      points: ["Keep practicing with different languages.", "Check your common error patterns in the trend graph."]
    };
  }
}

export async function chatWithGrok({ message, code, language, filename, history }) {
  if (!isGrokConfigured()) {
    return {
      status: "unavailable",
      text: "AI Chat is disabled until a Grok API key is configured.",
    };
  }

  const systemInstruction = `You are a helpful AI coding assistant inside a browser IDE.
The user might provide code for context.
Answer questions concisely and clearly.
If relevant, provide code snippets or explanations.`;

  const context = code ? `\n\nContext Code (${filename}, ${language}):\n\`\`\`${language}\n${code}\n\`\`\`` : "";
  const fullPrompt = `${message}${context}`;

  const headers = {
    "Authorization": `Bearer ${config.xaiApiKey}`,
    "Content-Type": "application/json"
  };

  const messages = [
    { role: "system", content: systemInstruction },
    ...(history || []).map(h => ({
      role: h.role === "user" ? "user" : "assistant",
      content: h.content
    })),
    { role: "user", content: fullPrompt }
  ];

  try {
    const response = await axios.post(XAI_API_URL, {
      model: config.model,
      messages,
      temperature: 0.7
    }, { headers });

    return {
      status: "ok",
      text: response.data.choices[0].message.content,
    };
  } catch (error) {
    console.error("Grok Chat Error:", error.response?.data || error.message);
    return {
      status: "error",
      text: formatXaiError(error, "The AI assistant could not process this request."),
    };
  }
}
