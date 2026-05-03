import { analyzeWithGrok, isGrokConfigured, chatWithGrok } from "./grokAnalysisService.js";
import { collectCompilerDiagnostics, getCompilerAvailability } from "./compilerDiagnosticsService.js";
import { config } from "../config.js";

// ... (rest of the file)

function dedupeDiagnostics(diagnostics) {
  const seen = new Set();

  return diagnostics.filter((diagnostic) => {
    const key = [
      diagnostic.source,
      diagnostic.severity,
      diagnostic.line,
      diagnostic.column,
      diagnostic.endLine,
      diagnostic.endColumn,
      diagnostic.message,
    ].join("|");

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function summarizeCompilerSupport(availability) {
  return {
    java: availability.java ?? { available: false, command: "javac" },
    cpp: availability.cpp ?? { available: false, command: "g++" },
    c: availability.c ?? { available: false, command: "gcc" },
    python: availability.python ?? { available: false, command: "python" },
  };
}

export async function getEditorStatus() {
  const compilerAvailability = await getCompilerAvailability();

  return {
    serverAvailable: true,
    aiConfigured: isGrokConfigured(),
    model: isGrokConfigured() ? config.model : null,
    compilers: summarizeCompilerSupport(compilerAvailability),
  };
}

export async function analyzeEditorCode({ code, language, filename }) {
  const compilerResult = await collectCompilerDiagnostics({
    code,
    language,
    filename,
    timeoutMs: config.analysisTimeoutMs,
  });

  const aiResult = await analyzeWithGrok({
    code,
    language,
    filename,
    compilerDiagnostics: compilerResult.diagnostics,
  });

  const diagnostics = dedupeDiagnostics([...compilerResult.diagnostics, ...aiResult.diagnostics]);
  const exactCompilerDiagnostics = compilerResult.exact && compilerResult.diagnostics.length > 0;

  return {
    aiEnabled: aiResult.aiEnabled,
    model: aiResult.model,
    exactCompilerDiagnostics,
    compiler: compilerResult.compiler,
    rawCompilerOutput: compilerResult.rawOutput || null,
    summary: exactCompilerDiagnostics
      ? `Exact ${compilerResult.compiler} diagnostics are active for this file. ${aiResult.summary}`
      : aiResult.summary,
    mistakes: aiResult.mistakes,
    logicBreakdown: aiResult.logicBreakdown,
    fixSummary: aiResult.fixSummary,
    diagnostics,
    fixedCode: aiResult.fixedCode,
  };
}

export async function chat({ message, code, language, filename, history }) {
  return chatWithGrok({ message, code, language, filename, history });
}
