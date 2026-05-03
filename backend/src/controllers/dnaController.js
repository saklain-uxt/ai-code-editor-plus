import { DnaAnalyzerService } from "../services/dnaAnalyzerService.js";
import * as githubService from "../services/githubService.js";
import { analyzeWithGrok } from "../services/grokAnalysisService.js";

function buildAiDiagnostics(analysis) {
  return analysis.violations.map((violation) => ({
    severity: violation.severity === "hard" ? "error" : "warning",
    message: `Architectural Violation: ${violation.rule}. ${violation.detail}`,
    line: violation.lines?.[0] || 1,
    column: 1,
    source: "Architect",
  }));
}

function buildAiFallback({ code, framework, analysis, errorMessage = "" }) {
  const failed = Boolean(errorMessage);

  return {
    aiEnabled: false,
    model: null,
    summary: generateSummary(analysis, framework),
    mistakes: failed
      ? `AI reasoning could not be generated for this run because the model request failed: ${errorMessage}`
      : "AI reasoning is unavailable because XAI_API_KEY is not configured on the backend.",
    logicBreakdown: failed
      ? "Structural analysis still completed, but the AI breakdown step did not return a result."
      : "Add XAI_API_KEY in backend/.env to enable reasoning, fix summaries, and corrected code generation.",
    fixSummary: failed
      ? "No AI-generated fix was returned because the model request failed. The original analyzed code is shown in the preview."
      : "AI auto-fix is currently disabled. The preview is showing the original analyzed code so you can still open it in the editor.",
    diagnostics: [],
    fixedCode: code || "",
  };
}

function mergeAiDiagnosticsIntoAnalysis(analysis, aiResult) {
  if (!aiResult?.diagnostics?.length) {
    return;
  }

  aiResult.diagnostics.forEach((diagnostic) => {
    const isDuplicate = analysis.violations.some(
      (violation) =>
        violation.rule.includes(diagnostic.message) || diagnostic.message.includes(violation.rule),
    );

    if (isDuplicate) {
      return;
    }

    analysis.violations.push({
      rule: diagnostic.message,
      severity: diagnostic.severity === "error" ? "hard" : "soft",
      detail: diagnostic.message,
      suggestion: "AI suggested fix available.",
      lines: [diagnostic.line],
    });

    analysis.score = Math.max(0, analysis.score - (diagnostic.severity === "error" ? 10 : 5));
  });
}

function mapAiResponse(aiResult) {
  return {
    aiStatus: {
      enabled: Boolean(aiResult?.aiEnabled),
      model: aiResult?.model ?? null,
    },
    aiInsights: aiResult
      ? {
          mistakes: aiResult.mistakes,
          logicBreakdown: aiResult.logicBreakdown,
          fixSummary: aiResult.fixSummary,
        }
      : null,
  };
}

export async function analyzeRawCode(req, res, next) {
  try {
    const { code, language, schema, filename, framework: selectedFramework } = req.body;
    console.log(`[DNA] Analyzing raw code. Framework: ${selectedFramework || 'auto'}`);
    if (!code) {
      return res.status(400).json({ error: "Code is required." });
    }

    const dna = await DnaAnalyzerService.parseToDna(code, filename || (language === "java" ? "App.java" : "index.js"));
    
    // Framework detection or selection
    const detectedFramework = DnaAnalyzerService.detectFramework([dna], [dna.filename]);
    const framework = selectedFramework || detectedFramework;
    
    // Merge schemas
    const frameworkSchema = DnaAnalyzerService.getFrameworkSchema(framework);
    const mergedSchema = {
      structure: { ...frameworkSchema.structure, ...schema?.structure },
      rules: { ...frameworkSchema.rules, ...schema?.rules }
    };

    const analysis = DnaAnalyzerService.validateDna([dna], mergedSchema);

    // 7. Enhance with AI or return an explicit fallback message
    let aiResult = null;
    try {
      aiResult = await analyzeWithGrok({
        code,
        language: dna.language || language || "javascript",
        filename: dna.filename,
        compilerDiagnostics: buildAiDiagnostics(analysis),
      });

      mergeAiDiagnosticsIntoAnalysis(analysis, aiResult);
    } catch (error) {
      console.error("[DNA] AI Analysis failed:", error.message);
      aiResult = buildAiFallback({
        code,
        framework,
        analysis,
        errorMessage: error.message,
      });
    }

    const { aiStatus, aiInsights } = mapAiResponse(aiResult);

    res.json({
      dna,
      framework,
      analysis,
      summary: aiResult?.summary || generateSummary(analysis, framework),
      aiStatus,
      aiInsights,
      fixedCode: aiResult?.fixedCode || code,
    });
  } catch (error) {
    next(error);
  }
}

export async function detectFramework(req, res, next) {
  try {
    const { code, url, filename } = req.body;
    let framework = "unknown";

    if (code) {
      const inferredFilename = filename || "temp.js";
      const dna = await DnaAnalyzerService.parseToDna(code, inferredFilename);
      framework = DnaAnalyzerService.detectFramework([dna], [inferredFilename]);
    } else if (url) {
      const match = url.match(/github\.com\/([^/]+)\/([^/]+)/);
      if (match) {
        const [, owner, repo] = match;
        const cleanRepoName = repo.replace(/\.git$/, "");
        const repoFiles = await githubService.getRepoStructure(owner, cleanRepoName);
        const allPaths = repoFiles.map(f => f.path);
        
        // Sample a few files for detection
        const sampleFiles = allPaths.filter(p => /\.(js|jsx|ts|tsx|java)$/.test(p)).slice(0, 5);
        const dnaFiles = await Promise.all(
          sampleFiles.map(async (p) => {
            const content = await githubService.getFileContent(owner, cleanRepoName, p);
            return DnaAnalyzerService.parseToDna(content, p);
          })
        );
        framework = DnaAnalyzerService.detectFramework(dnaFiles, allPaths);
      }
    }

    res.json({ framework });
  } catch (error) {
    res.json({ framework: "unknown", error: error.message });
  }
}

export async function analyzeGithubRepo(req, res, next) {
  try {
    const { url, schema, framework: selectedFramework, paths } = req.body;
    console.log(`[DNA] Analyzing repo: ${url}. Framework: ${selectedFramework || 'auto'}`);
    if (!url) {
      return res.status(400).json({ error: "GitHub URL is required." });
    }

    const match = url.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!match) {
      return res.status(400).json({ error: "Invalid GitHub URL format." });
    }

    const [, owner, repoName] = match;
    const cleanRepoName = repoName.replace(/\.git$/, "");

    // 1. Get file structure
    const repoFiles = await githubService.getRepoStructure(owner, cleanRepoName);
    
    const supportedPaths = repoFiles
      .filter(f =>
        f.path.endsWith(".js") ||
        f.path.endsWith(".jsx") ||
        f.path.endsWith(".ts") ||
        f.path.endsWith(".tsx") ||
        f.path.endsWith(".java")
      )
      .map(f => f.path);

    let selectedPaths = [];

    if (Array.isArray(paths) && paths.length > 0) {
      const supportedPathSet = new Set(supportedPaths);
      selectedPaths = [...new Set(paths)]
        .filter(path => typeof path === "string" && supportedPathSet.has(path))
        .slice(0, 30);

      if (selectedPaths.length === 0) {
        return res.status(400).json({
          error: "Select at least one supported JS, TS, TSX, JSX, or Java file to analyze.",
        });
      }
    } else {
      selectedPaths = supportedPaths.slice(0, 30);
    }

    // 3. Fetch and parse each file (parallel with limit)
    const dnaFiles = await Promise.all(
      selectedPaths.map(async (path) => {
        const content = await githubService.getFileContent(owner, cleanRepoName, path);
        return DnaAnalyzerService.parseToDna(content, path);
      })
    );

    // 4. Framework Detection
    const allPaths = repoFiles.map(f => f.path);
    const detectedFramework = DnaAnalyzerService.detectFramework(dnaFiles, allPaths);
    const framework = selectedFramework || detectedFramework;

    // 5. Merge schemas
    const frameworkSchema = DnaAnalyzerService.getFrameworkSchema(framework);
    const mergedSchema = {
      structure: { ...frameworkSchema.structure, ...schema?.structure },
      rules: { ...frameworkSchema.rules, ...schema?.rules }
    };

    // 6. Validate against schema
    const analysis = DnaAnalyzerService.validateDna(dnaFiles, mergedSchema, allPaths);

    // 7. Enhance with AI (analyze the first selected file) or return an explicit fallback
    let aiResult = null;
    const primaryFile = dnaFiles.find((file) => file?.rawCode?.trim()) || dnaFiles[0] || null;

    if (primaryFile) {
      try {
        aiResult = await analyzeWithGrok({
          code: primaryFile.rawCode || "", // We might need to store rawCode during parsing or fetch it again
          language: primaryFile.language,
          filename: primaryFile.filename,
          compilerDiagnostics: buildAiDiagnostics(analysis),
        });

        mergeAiDiagnosticsIntoAnalysis(analysis, aiResult);
      } catch (err) {
        console.error("[DNA] Repo AI Analysis failed:", err.message);
        aiResult = buildAiFallback({
          code: primaryFile.rawCode || "",
          framework,
          analysis,
          errorMessage: err.message,
        });
      }
    }

    const { aiStatus, aiInsights } = mapAiResponse(aiResult);

    res.json({
      repo: { owner, name: cleanRepoName },
      framework,
      selectedPaths,
      dnaFiles,
      analysis,
      summary: aiResult?.summary || generateSummary(analysis, framework),
      aiStatus,
      aiInsights,
      fixedCode: aiResult?.fixedCode || primaryFile?.rawCode || null,
    });
  } catch (error) {
    next(error);
  }
}

function generateSummary(analysis, framework) {
  const { score, violations, structuralCorrectness } = analysis;
  let summary = `Framework: ${framework.toUpperCase()}. Score: ${score}/100. `;
  
  if (structuralCorrectness) {
    summary += "Architecture is sound. ";
  } else {
    summary += "Critical architectural drift detected. ";
  }

  if (violations.length > 0) {
    summary += `Identified ${violations.length} violations against ${framework} best practices.`;
  } else {
    summary += "No architectural violations found.";
  }

  return summary;
}
