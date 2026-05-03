import { supportedLanguages } from "../config.js";
import { analyzeEditorCode, getEditorStatus, chat as chatService } from "../services/analysisService.js";
import { executeCode } from "../services/codeExecutionService.js";
import { Activity } from "../models/Activity.js";

export async function chat(request, response, next) {
  try {
    const { message, code, language, filename, history } = request.body ?? {};

    if (typeof message !== "string" || !message.trim()) {
      const error = new Error("A non-empty message is required.");
      error.statusCode = 400;
      error.code = "INVALID_MESSAGE";
      throw error;
    }

    const result = await chatService({ message, code, language, filename, history });

    response.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getStatus(_request, response, next) {
  try {
    const status = await getEditorStatus();

    response.json({
      ...status,
      languages: Object.keys(supportedLanguages),
    });
  } catch (error) {
    next(error);
  }
}

export async function analyze(request, response, next) {
  try {
    const { code, language, filename } = request.body ?? {};

    if (typeof code !== "string" || !code.trim()) {
      const error = new Error("A non-empty code string is required.");
      error.statusCode = 400;
      error.code = "INVALID_CODE";
      throw error;
    }

    if (typeof language !== "string" || !(language in supportedLanguages)) {
      const error = new Error("Unsupported language requested.");
      error.statusCode = 400;
      error.code = "UNSUPPORTED_LANGUAGE";
      throw error;
    }

    if (typeof filename !== "string" || !filename.trim()) {
      const error = new Error("A filename is required.");
      error.statusCode = 400;
      error.code = "INVALID_FILENAME";
      throw error;
    }

    const analysis = await analyzeEditorCode({ code, language, filename });

    // Log activity
    await Activity.create({
      userId: request.userId,
      type: "analyze",
      language,
      status: "success",
      filename,
      originalCode: code,
      fixedCode: analysis.fixedCode,
      summary: analysis.summary,
      mistakes: analysis.mistakes,
      logicBreakdown: analysis.logicBreakdown,
      errorCount: analysis.diagnostics?.length || 0,
    }).catch(err => console.error("Failed to log analysis activity:", err));

    response.json(analysis);
  } catch (error) {
    next(error);
  }
}

export async function runCode(request, response, next) {
  try {
    const { code, language, filename } = request.body ?? {};

    if (typeof code !== "string" || !code.trim()) {
      const error = new Error("A non-empty code string is required.");
      error.statusCode = 400;
      error.code = "INVALID_CODE";
      throw error;
    }

    if (typeof language !== "string" || !(language in supportedLanguages)) {
      const error = new Error("Unsupported language requested.");
      error.statusCode = 400;
      error.code = "UNSUPPORTED_LANGUAGE";
      throw error;
    }

    if (typeof filename !== "string" || !filename.trim()) {
      const error = new Error("A filename is required.");
      error.statusCode = 400;
      error.code = "INVALID_FILENAME";
      throw error;
    }

    const result = await executeCode({ code, language, filename });

    // Log activity
    await Activity.create({
      userId: request.userId,
      type: "run",
      language,
      status: result.success ? "success" : "error",
      filename,
      originalCode: code,
    }).catch(err => console.error("Failed to log run activity:", err));

    response.json(result);
  } catch (error) {
    next(error);
  }
}

