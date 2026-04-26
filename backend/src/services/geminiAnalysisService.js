import { GoogleGenAI, Type } from "@google/genai";
import { config, supportedLanguages } from "../config.js";

const codeAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    mistakes: { type: Type.STRING },
    logicBreakdown: { type: Type.STRING },
    fixSummary: { type: Type.STRING },
    diagnostics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          severity: { type: Type.STRING, enum: ["error", "warning", "info"] },
          message: { type: Type.STRING },
          line: { type: Type.INTEGER },
          column: { type: Type.INTEGER },
          endLine: { type: Type.INTEGER },
          endColumn: { type: Type.INTEGER },
          source: { type: Type.STRING },
        },
        required: ["severity", "message", "line", "column", "endLine", "endColumn", "source"],
      },
    },
    fixedCode: { type: Type.STRING },
  },
  required: ["summary", "mistakes", "logicBreakdown", "fixSummary", "diagnostics", "fixedCode"],
};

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

export function isGeminiConfigured() {
  return Boolean(config.geminiApiKey && config.geminiApiKey !== "your_gemini_api_key_here");
}

export async function analyzeWithGemini({ code, language, filename, compilerDiagnostics }) {
  if (!isGeminiConfigured()) {
    return {
      aiEnabled: false,
      model: null,
      summary: compilerDiagnostics.length
        ? "Exact compiler diagnostics were collected, but AI fixes are disabled until a Gemini API key is configured."
        : "AI analysis is disabled until a Gemini API key is configured.",
      mistakes: "No AI analysis available.",
      logicBreakdown: "No AI analysis available.",
      fixSummary: "Add GEMINI_API_KEY to backend/.env to enable automatic fixes and richer code explanations.",
      diagnostics: [],
      fixedCode: code,
    };
  }

  const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });

  const compilerContext = compilerDiagnostics.length
    ? `Compiler diagnostics:\n${compilerDiagnostics
        .map(
          (diagnostic) =>
            `- [${diagnostic.severity}] line ${diagnostic.line}, column ${diagnostic.column}: ${diagnostic.message}`,
        )
        .join("\n")}`
    : "Compiler diagnostics: none or unavailable for this language on the current machine.";

  const systemInstruction = [
    "You are an expert code diagnostics assistant inside a browser IDE.",
    "Analyze only the single file provided by the user.",
    "If compiler diagnostics are provided, use them as the source of truth for exact errors.",
    "Return clear diagnostics with precise 1-based line and column ranges.",
    "Use severity error for strong code problems, warning for likely issues or risky patterns, and info for lightweight guidance.",
    "Do not invent hidden project files or runtime context unless the current file directly implies the issue.",
    "Preserve the user's intent when producing fixedCode.",
    "Prefer practical, minimal fixes over large rewrites.",
    "IMPORTANT: The 'summary' field MUST be formatted as a list of bullet points detailing the general overview.",
    "IMPORTANT: The 'mistakes' field MUST explain exactly what was wrong in the code in bullet points.",
    "IMPORTANT: The 'logicBreakdown' field MUST provide a step-by-step logic walkthrough of the code."
  ].join(" ");

  const prompt = `Language: ${supportedLanguages[language] ?? language}. Filename: ${filename}.\n${compilerContext}\n\nAnalyze this code for likely errors and produce a corrected version.\n\n\`\`\`${language}\n${code}\n\`\`\``;

  const response = await ai.models.generateContent({
    model: config.model,
    contents: prompt,
    config: {
      systemInstruction: systemInstruction,
      responseMimeType: "application/json",
      responseSchema: codeAnalysisSchema,
    },
  });

  const analysis = JSON.parse(response.text);

  if (!analysis) {
    const error = new Error("The Gemini response did not include a structured analysis payload.");
    error.statusCode = 502;
    error.code = "GEMINI_INVALID_RESPONSE";
    throw error;
  }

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
}

const dashboardInsightsSchema = {
  type: Type.OBJECT,
  properties: {
    mainInsight: { type: Type.STRING },
    points: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    }
  },
  required: ["mainInsight", "points"],
};

export async function generateDashboardInsights({ stats, languageData, recentActivity }) {
  if (!isGeminiConfigured()) {
    return {
      mainInsight: "AI Insights are disabled until a Gemini API key is configured.",
      points: ["Add GEMINI_API_KEY to enable personalized coding advice."]
    };
  }

  const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });

  const activityContext = recentActivity.length > 0
    ? `Recent Activity:\n${recentActivity.map(a => `- ${a.title} (${a.status})`).join("\n")}`
    : "No recent activity recorded.";

  const languagesContext = languageData.map(l => `${l.name}: ${l.value} uses`).join(", ");

  const systemInstruction = [
    "You are a coding mentor AI.",
    "Analyze the provided user statistics and activity history from their IDE.",
    "Provide one short, encouraging 'mainInsight' (max 2 sentences) about their progress.",
    "Provide 2-3 specific 'points' of advice or observations about their coding patterns, errors, or language usage.",
    "Be technical but supportive."
  ].join(" ");

  const prompt = `User Stats:\n- Total Runs: ${stats.totalRuns}\n- Total Errors: ${stats.totalErrors}\n- AI Analyses: ${stats.aiFixes}\n- Success Rate: ${stats.successRate}\n\nLanguage Usage: ${languagesContext}\n\n${activityContext}`;

  try {
    const response = await ai.models.generateContent({
      model: config.model,
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: dashboardInsightsSchema,
      },
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Gemini Insights Error:", error);
    return {
      mainInsight: "I'm still analyzing your patterns. Keep coding to get more detailed insights!",
      points: ["Keep practicing with different languages.", "Check your common error patterns in the trend graph."]
    };
  }
}
