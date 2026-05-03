import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  CheckSquare,
  Code2,
  FileCode,
  FileText,
  FolderTree,
  LayoutDashboard,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Zap,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import blueprintSchema from "../config/blueprint.json";
import {
  analyzeArchitectureCode,
  analyzeArchitectureRepo,
  detectArchitectureFramework,
} from "../lib/dnaApi";
import { loadGithubRepo } from "../lib/githubApi";
import { useEditorStore } from "../store/editorStore";

const frameworkOptions = [
  { id: "auto", label: "Auto detect" },
  { id: "react", label: "React" },
  { id: "express", label: "Express" },
  { id: "mern", label: "MERN" },
  { id: "spring-boot", label: "Spring Boot" },
];

const rawTargetOptions = [
  { id: "typescript", label: "TypeScript", language: "typescript", filename: "workspace.ts" },
  { id: "javascript", label: "JavaScript", language: "javascript", filename: "workspace.js" },
  { id: "react-jsx", label: "React JSX", language: "javascript", filename: "Component.jsx" },
  { id: "react-tsx", label: "React TSX", language: "typescript", filename: "Component.tsx" },
  { id: "java", label: "Java / Spring", language: "java", filename: "App.java" },
];

const defaultRuleText = JSON.stringify(blueprintSchema, null, 2);
const supportedRepoExtensions = [".js", ".jsx", ".ts", ".tsx", ".java"];

function getInitialMode(pathname) {
  return pathname === "/analyze-repo" ? "repo" : "raw";
}

function formatFrameworkName(framework) {
  if (!framework || framework === "unknown") {
    return "Unknown";
  }

  return framework
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function resolveEditorLanguage(filename = "", fallback = "typescript") {
  const lowerFilename = filename.toLowerCase();

  if (lowerFilename.endsWith(".tsx") || lowerFilename.endsWith(".ts")) {
    return "typescript";
  }

  if (lowerFilename.endsWith(".jsx") || lowerFilename.endsWith(".js")) {
    return "javascript";
  }

  if (lowerFilename.endsWith(".java")) {
    return "java";
  }

  if (lowerFilename.endsWith(".py")) {
    return "python";
  }

  if (lowerFilename.endsWith(".cpp")) {
    return "cpp";
  }

  if (lowerFilename.endsWith(".c")) {
    return "c";
  }

  return fallback;
}

function isSupportedRepoFile(path = "") {
  const lowerPath = path.toLowerCase();
  return supportedRepoExtensions.some((extension) => lowerPath.endsWith(extension));
}

function normalizeSchemaInput(parsedSchema) {
  if (Array.isArray(parsedSchema)) {
    return normalizeLegacyRules(parsedSchema);
  }

  if (parsedSchema && Array.isArray(parsedSchema.rules)) {
    return normalizeLegacyRules(parsedSchema.rules);
  }

  if (!parsedSchema || typeof parsedSchema !== "object") {
    throw new Error("Custom rules JSON must be an object or a legacy rules array.");
  }

  return {
    structure: parsedSchema.structure && typeof parsedSchema.structure === "object" ? parsedSchema.structure : {},
    rules: parsedSchema.rules && typeof parsedSchema.rules === "object" ? parsedSchema.rules : {},
  };
}

function normalizeLegacyRules(legacyRules) {
  const normalizedSchema = {
    structure: {},
    rules: {},
  };

  legacyRules.forEach((rule) => {
    if (!rule?.enabled) {
      return;
    }

    if (rule.type === "function_length" && Number.isFinite(rule.limit)) {
      normalizedSchema.rules.maxFunctionLines = rule.limit;
    }

    if (rule.name === "No direct DB calls from UI") {
      normalizedSchema.rules.noDirectDbInRoutes = true;
    }
  });

  return normalizedSchema;
}

function ResultBadge({ icon: Icon, label, value, accent }) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
      <div className="flex items-center gap-3">
        <div className={`rounded-2xl border border-white/10 p-3 ${accent}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">{label}</p>
          <p className="mt-1 font-['Space_Grotesk'] text-2xl font-bold text-white">{value}</p>
        </div>
      </div>
    </div>
  );
}

function clampScore(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getFunctionLength(fn) {
  return fn?.lineCount || fn?.lines || 0;
}

function shortenPath(path = "") {
  if (!path) {
    return "Unknown";
  }

  const segments = path.split("/");
  if (segments.length <= 2) {
    return path;
  }

  return `${segments[0]}/.../${segments[segments.length - 1]}`;
}

function buildHealthChartData(analysis, files, mode) {
  const totalViolations = analysis?.violations?.length ?? 0;
  const hardViolations = analysis?.violations?.filter((violation) => violation.severity === "hard").length ?? 0;
  const softViolations = Math.max(0, totalViolations - hardViolations);
  const totalFunctions = files.reduce((sum, file) => sum + (file.functions?.length ?? 0), 0);
  const totalClasses = files.reduce((sum, file) => sum + (file.classes?.length ?? 0), 0);
  const fileCount = Math.max(1, files.length);
  const maxFunctionsInFile = Math.max(0, ...files.map((file) => file.functions?.length ?? 0));
  const totalImports = files.reduce((sum, file) => sum + (file.imports?.length ?? 0), 0);
  const avgImports = totalImports / fileCount;
  const functionLengths = files.flatMap((file) =>
    (file.functions ?? []).map((fn) => getFunctionLength(fn)).filter(Boolean),
  );
  const avgFunctionLength =
    functionLengths.length > 0
      ? functionLengths.reduce((sum, value) => sum + value, 0) / functionLengths.length
      : 0;

  return [
    { metric: "Integrity", score: clampScore(analysis?.score ?? 0) },
    { metric: "Safety", score: clampScore(100 - hardViolations * 18 - softViolations * 7) },
    {
      metric: "Maintain",
      score: clampScore(100 - avgFunctionLength * 2.2 - Math.max(0, totalFunctions - fileCount * 3) * 4),
    },
    {
      metric: "Modular",
      score: clampScore(
        58 + Math.min(22, totalClasses * 5) + Math.min(16, fileCount * 4) - Math.min(26, maxFunctionsInFile * 4) - Math.min(16, avgImports * 2),
      ),
    },
    {
      metric: "Consistency",
      score: clampScore((analysis?.structuralCorrectness ? 82 : 58) - softViolations * 6 - hardViolations * 5 + (mode === "repo" && fileCount > 1 ? 8 : 0)),
    },
  ];
}

function buildFileHealthData(files) {
  return files.slice(0, 8).map((file) => {
    const functions = file.functions?.length ?? 0;
    const classes = file.classes?.length ?? 0;
    const imports = file.imports?.length ?? 0;
    const jsxElements = file.rawStructure?.jsxElements?.length ?? 0;
    const functionLengths = (file.functions ?? []).map((fn) => getFunctionLength(fn)).filter(Boolean);
    const avgFunctionLength =
      functionLengths.length > 0
        ? functionLengths.reduce((sum, value) => sum + value, 0) / functionLengths.length
        : 0;
    const complexityPenalty = functions * 8 + avgFunctionLength * 1.5 + Math.max(0, imports - 6) * 2;
    const modularityBonus = classes * 8 + (jsxElements > 0 ? 6 : 0);

    return {
      name: shortenPath(file.filename),
      score: clampScore(92 - complexityPenalty + modularityBonus),
      functions,
      classes,
      imports,
      avgFunctionLength: clampScore(avgFunctionLength),
    };
  });
}

function getHealthTone(score) {
  if (score >= 80) {
    return {
      label: "Healthy foundation",
      color: "#34d399",
      text: "The analyzer sees strong structure with manageable complexity.",
    };
  }

  if (score >= 60) {
    return {
      label: "Needs refinement",
      color: "#fbbf24",
      text: "The structure is workable, but a few hotspots are pulling the quality signal down.",
    };
  }

  return {
    label: "High attention area",
    color: "#f87171",
    text: "Violations or complexity spikes are making this codebase look structurally risky.",
  };
}

export default function AnalyzerPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const loadWorkspaceFile = useEditorStore((state) => state.loadWorkspaceFile);

  const [inputMode, setInputMode] = useState(() => getInitialMode(location.pathname));
  const [frameworkSelection, setFrameworkSelection] = useState("auto");
  const [detectedFramework, setDetectedFramework] = useState(null);
  const [isDetectingFramework, setIsDetectingFramework] = useState(false);
  const [rawTargetId, setRawTargetId] = useState("react-tsx");
  const [filename, setFilename] = useState("Component.tsx");
  const [rawCode, setRawCode] = useState(`import { useState } from "react";

export default function profile_card() {
  const [count, setCount] = useState(0);

  function handle_click() {
    console.log("clicked");
    setCount(count + 1);
  }

  return <button onClick={handle_click}>Clicked {count} times</button>;
}
`);
  const [repoUrl, setRepoUrl] = useState("");
  const [loadedRepo, setLoadedRepo] = useState(null);
  const [repoFiles, setRepoFiles] = useState([]);
  const [selectedRepoPaths, setSelectedRepoPaths] = useState([]);
  const [repoFilter, setRepoFilter] = useState("");
  const [isRepoLoading, setIsRepoLoading] = useState(false);
  const [ruleJson, setRuleJson] = useState(defaultRuleText);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [analyzeError, setAnalyzeError] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const activeRawTarget = useMemo(
    () => rawTargetOptions.find((option) => option.id === rawTargetId) ?? rawTargetOptions[0],
    [rawTargetId],
  );

  const effectiveFramework = frameworkSelection === "auto" ? detectedFramework : frameworkSelection;
  const analysis = analysisResult?.analysis;
  const analyzedFiles = analysisResult?.dnaFiles ?? (analysisResult?.dna ? [analysisResult.dna] : []);
  const primaryFile = analyzedFiles[0] ?? null;
  const fixedCode = analysisResult?.fixedCode ?? "";
  const originalComparableCode = inputMode === "repo" ? primaryFile?.rawCode : rawCode;
  const editorPayloadCode = (fixedCode && fixedCode.trim()) || (originalComparableCode && originalComparableCode.trim()) || "";
  const canOpenEditorFromAnalyzer = Boolean(editorPayloadCode);
  const hasMeaningfulFix =
    Boolean(fixedCode && fixedCode.trim()) &&
    (!originalComparableCode || fixedCode.trim() !== originalComparableCode.trim());
  const isCurrentRepoLoaded = Boolean(loadedRepo && loadedRepo.url === repoUrl.trim());
  const canAnalyzeRepoSelection = isCurrentRepoLoaded && selectedRepoPaths.length > 0;
  const visibleRepoFiles = useMemo(() => {
    const normalizedFilter = repoFilter.trim().toLowerCase();

    return repoFiles.filter((path) =>
      normalizedFilter ? path.toLowerCase().includes(normalizedFilter) : true,
    );
  }, [repoFiles, repoFilter]);
  const supportedVisibleRepoFiles = useMemo(
    () => visibleRepoFiles.filter((path) => isSupportedRepoFile(path)),
    [visibleRepoFiles],
  );
  const supportedRepoFiles = useMemo(
    () => repoFiles.filter((path) => isSupportedRepoFile(path)),
    [repoFiles],
  );
  const healthChartData = useMemo(
    () => buildHealthChartData(analysis, analyzedFiles, inputMode),
    [analysis, analyzedFiles, inputMode],
  );
  const fileHealthData = useMemo(() => buildFileHealthData(analyzedFiles), [analyzedFiles]);
  const healthTone = useMemo(() => getHealthTone(analysis?.score ?? 0), [analysis?.score]);

  useEffect(() => {
    setInputMode(getInitialMode(location.pathname));
  }, [location.pathname]);

  useEffect(() => {
    setFilename(activeRawTarget.filename);
  }, [activeRawTarget.filename]);

  useEffect(() => {
    setAnalysisResult(null);
    setAnalyzeError("");
  }, [inputMode]);

  useEffect(() => {
    if (loadedRepo && loadedRepo.url !== repoUrl.trim()) {
      setLoadedRepo(null);
      setRepoFiles([]);
      setSelectedRepoPaths([]);
      setRepoFilter("");
    }
  }, [loadedRepo, repoUrl]);

  useEffect(() => {
    if (frameworkSelection !== "auto") {
      setIsDetectingFramework(false);
      return undefined;
    }

    if (inputMode === "raw" && rawCode.trim().length < 24) {
      setDetectedFramework(null);
      setIsDetectingFramework(false);
      return undefined;
    }

    if (inputMode === "repo" && !repoUrl.includes("github.com")) {
      setDetectedFramework(null);
      setIsDetectingFramework(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsDetectingFramework(true);
      try {
        const response = await detectArchitectureFramework({
          code: inputMode === "raw" ? rawCode : undefined,
          url: inputMode === "repo" ? repoUrl : undefined,
          filename: inputMode === "raw" ? filename : undefined,
          signal: controller.signal,
        });

        setDetectedFramework(response.framework && response.framework !== "unknown" ? response.framework : null);
      } catch (error) {
        if (error.name !== "AbortError") {
          setDetectedFramework(null);
        }
      } finally {
        setIsDetectingFramework(false);
      }
    }, 700);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filename, frameworkSelection, inputMode, rawCode, repoUrl]);

  async function handleAnalyze(event) {
    event.preventDefault();
    setAnalyzeError("");
    setIsAnalyzing(true);

    try {
      const parsedSchema = normalizeSchemaInput(JSON.parse(ruleJson));
      const framework = frameworkSelection === "auto" ? undefined : frameworkSelection;

      if (inputMode === "repo" && !canAnalyzeRepoSelection) {
        throw new Error("Load a repository and select at least one supported file before analyzing.");
      }

      const response =
        inputMode === "raw"
          ? await analyzeArchitectureCode({
              code: rawCode,
              language: activeRawTarget.language,
              filename: filename.trim() || activeRawTarget.filename,
              schema: parsedSchema,
              framework,
            })
          : await analyzeArchitectureRepo({
              url: repoUrl.trim(),
              schema: parsedSchema,
              framework,
              paths: selectedRepoPaths,
            });

      setAnalysisResult(response);
    } catch (error) {
      setAnalyzeError(error.message || "Analyzer run failed.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleApplyFix() {
    if (!canOpenEditorFromAnalyzer) {
      return;
    }

    if (inputMode === "raw" && hasMeaningfulFix) {
      setRawCode(fixedCode);
    }

    const resolvedFilename = analysisResult?.dna?.filename || primaryFile?.filename || filename || activeRawTarget.filename;
    const resolvedLanguage = resolveEditorLanguage(resolvedFilename, activeRawTarget.language);

    loadWorkspaceFile({
      code: editorPayloadCode,
      filename: resolvedFilename,
      language: resolvedLanguage,
      summary: analysisResult?.summary,
      fixSummary:
        analysisResult?.aiInsights?.fixSummary ||
        (hasMeaningfulFix
          ? "Architecture analyzer generated a corrected version."
          : "Opened the analyzed file in the editor. No code changes were returned for this run."),
    });

    navigate("/editor");
  }

  async function handleLoadRepo() {
    setAnalyzeError("");
    setAnalysisResult(null);
    setIsRepoLoading(true);

    try {
      const response = await loadGithubRepo(repoUrl.trim());
      const nextFiles = Array.isArray(response.files) ? response.files : [];
      const nextSupportedFiles = nextFiles.filter((path) => isSupportedRepoFile(path));

      setLoadedRepo({ owner: response.owner, repo: response.repo, url: repoUrl.trim() });
      setRepoFiles(nextFiles);
      setRepoFilter("");
      setSelectedRepoPaths(nextSupportedFiles.slice(0, 8));
    } catch (error) {
      setAnalyzeError(error.message || "Could not load repository files.");
      setLoadedRepo(null);
      setRepoFiles([]);
      setSelectedRepoPaths([]);
    } finally {
      setIsRepoLoading(false);
    }
  }

  function toggleRepoPath(path) {
    if (!isSupportedRepoFile(path)) {
      return;
    }

    setSelectedRepoPaths((current) =>
      current.includes(path)
        ? current.filter((item) => item !== path)
        : [...current, path],
    );
  }

  function selectVisibleSupportedFiles() {
    setSelectedRepoPaths((current) => {
      const nextSelection = new Set(current);
      supportedVisibleRepoFiles.forEach((path) => nextSelection.add(path));
      return [...nextSelection];
    });
  }

  function clearRepoSelection() {
    setSelectedRepoPaths([]);
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#050b16] text-slate-100">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-12%] top-[-10%] h-[34rem] w-[34rem] rounded-full bg-cyan-500/12 blur-[120px]" />
        <div className="absolute bottom-[-12%] right-[-10%] h-[34rem] w-[34rem] rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.11),transparent_28%),linear-gradient(180deg,rgba(2,6,23,0.98),rgba(2,12,27,0.98))]" />
      </div>

      <div className="relative mx-auto max-w-[1600px] px-4 py-8 sm:px-6 lg:px-8">
        <header className="rounded-[2rem] border border-white/10 bg-slate-950/65 p-6 shadow-[0_25px_80px_rgba(2,6,23,0.45)] backdrop-blur-xl">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
            <div className="max-w-4xl">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/editor")}
                  className="flex items-center gap-2 rounded-2xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2.5 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/15"
                >
                  <Code2 className="h-4 w-4" />
                  Editor
                </button>
              </div>

              <div className="mt-6 flex items-start gap-4">
                <div className="rounded-[1.75rem] bg-gradient-to-br from-cyan-300 via-sky-300 to-emerald-300 p-[1px] shadow-[0_20px_50px_rgba(56,189,248,0.22)]">
                  <div className="rounded-[1.7rem] bg-slate-950/95 p-4">
                    <ShieldCheck className="h-9 w-9 text-cyan-200" />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.32em] text-cyan-200">Architecture Analyzer</p>
                  <h1 className="mt-3 font-['Space_Grotesk'] text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    One workspace for pasted code, repo scans, custom JSON rules, and AI fixes
                  </h1>
                  <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">
                    Pick a framework, paste source or a public GitHub repo, layer in rule JSON, then inspect violations,
                    structural drift, and the corrected output the backend model generates.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 xl:w-[28rem] xl:grid-cols-1">
              <ResultBadge
                icon={Sparkles}
                label="Target Framework"
                value={effectiveFramework ? formatFrameworkName(effectiveFramework) : "Pending"}
                accent="bg-cyan-400/10 text-cyan-200"
              />
              <ResultBadge
                icon={Bot}
                label="Analysis Mode"
                value={inputMode === "raw" ? "Pasted Code" : "GitHub Repo"}
                accent="bg-emerald-400/10 text-emerald-200"
              />
              <ResultBadge
                icon={Zap}
                label="Rule Merge"
                value="Framework + JSON"
                accent="bg-amber-400/10 text-amber-200"
              />
            </div>
          </div>
        </header>

        <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)]">
          <section className="rounded-[2rem] border border-white/10 bg-slate-950/65 p-6 shadow-[0_25px_80px_rgba(2,6,23,0.38)] backdrop-blur-xl">
            <form className="space-y-6" onSubmit={handleAnalyze}>
              <div className="grid gap-4 md:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setInputMode("raw")}
                  className={`rounded-[1.75rem] border p-5 text-left transition ${
                    inputMode === "raw"
                      ? "border-cyan-400/50 bg-cyan-400/10 shadow-[0_18px_40px_rgba(34,211,238,0.16)]"
                      : "border-white/10 bg-white/5 hover:bg-white/8"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl bg-slate-900/80 p-3">
                      <FileCode className="h-5 w-5 text-cyan-300" />
                    </div>
                    <div>
                      <p className="font-semibold text-white">Paste source code</p>
                      <p className="text-xs text-slate-400">Run one file against framework defaults plus your JSON rules.</p>
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("repo")}
                  className={`rounded-[1.75rem] border p-5 text-left transition ${
                    inputMode === "repo"
                      ? "border-emerald-400/45 bg-emerald-400/10 shadow-[0_18px_40px_rgba(16,185,129,0.14)]"
                      : "border-white/10 bg-white/5 hover:bg-white/8"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl bg-slate-900/80 p-3">
                      <FolderTree className="h-5 w-5 text-emerald-300" />
                    </div>
                    <div>
                      <p className="font-semibold text-white">Scan public repo</p>
                      <p className="text-xs text-slate-400">Inspect structure, naming drift, and architectural rule mismatches.</p>
                    </div>
                  </div>
                </button>
              </div>

              <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500">Framework Target</p>
                    <p className="mt-2 text-sm text-slate-300">Use auto-detect or pin the rule pack before analysis.</p>
                  </div>
                  {frameworkSelection === "auto" ? (
                    <div className="rounded-full border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs font-semibold text-slate-300">
                      {isDetectingFramework
                        ? "Detecting framework..."
                        : detectedFramework
                        ? `Detected: ${formatFrameworkName(detectedFramework)}`
                        : "Awaiting enough input to detect"}
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
                  {frameworkOptions.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setFrameworkSelection(option.id)}
                      className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                        frameworkSelection === option.id
                          ? "border-cyan-300/50 bg-cyan-300/12 text-cyan-100"
                          : "border-white/10 bg-slate-950/70 text-slate-300 hover:bg-slate-900"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {inputMode === "raw" ? (
                <div className="space-y-5 rounded-[1.75rem] border border-white/10 bg-white/5 p-5">
                  <div className="grid gap-4 lg:grid-cols-[minmax(0,0.58fr)_minmax(0,0.42fr)]">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500">Source Target</p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                        {rawTargetOptions.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setRawTargetId(option.id)}
                            className={`rounded-2xl border px-4 py-3 text-left transition ${
                              rawTargetId === option.id
                                ? "border-cyan-300/45 bg-cyan-300/12 text-white"
                                : "border-white/10 bg-slate-950/70 text-slate-300 hover:bg-slate-900"
                            }`}
                          >
                            <p className="text-sm font-semibold">{option.label}</p>
                            <p className="mt-1 text-xs text-slate-400">{option.filename}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500">
                        Filename sent to analyzer
                      </label>
                      <input
                        type="text"
                        value={filename}
                        onChange={(event) => setFilename(event.target.value)}
                        className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/60"
                      />
                      <p className="mt-3 text-xs leading-6 text-slate-400">
                        The backend parser uses the filename to decide whether to treat the input as Java, TSX, JSX, or
                        plain JS/TS.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500">
                      Paste source code
                    </label>
                    <textarea
                      value={rawCode}
                      onChange={(event) => setRawCode(event.target.value)}
                      className="mt-3 h-[24rem] w-full rounded-[1.5rem] border border-white/10 bg-[#020817] p-4 font-['JetBrains_Mono'] text-sm leading-6 text-cyan-50 outline-none transition focus:border-cyan-300/50"
                      placeholder="// Paste the code you want to validate"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-5 rounded-[1.75rem] border border-white/10 bg-white/5 p-5">
                  <label className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500">
                    Public GitHub repository URL
                  </label>
                  <div className="flex flex-col gap-3 lg:flex-row">
                    <input
                      type="text"
                      value={repoUrl}
                      onChange={(event) => setRepoUrl(event.target.value)}
                      className="w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-4 text-sm text-white outline-none transition focus:border-emerald-300/60"
                      placeholder="https://github.com/owner/repo"
                    />
                    <button
                      type="button"
                      onClick={handleLoadRepo}
                      disabled={isRepoLoading || !repoUrl.trim()}
                      className="rounded-2xl border border-emerald-300/25 bg-emerald-300/12 px-5 py-4 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-300/18 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isRepoLoading ? "Loading..." : "Load Repo"}
                    </button>
                  </div>
                  <p className="text-xs leading-6 text-slate-400">
                    Load the repository first, then choose the files you want analyzed. Supported file types for fixes:
                    JS, JSX, TS, TSX, and Java.
                  </p>

                  {loadedRepo ? (
                    <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/60 p-4">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                          <p className="text-sm font-semibold text-white">
                            {loadedRepo.owner}/{loadedRepo.repo}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {repoFiles.length} files loaded, {supportedRepoFiles.length} supported for analyzer fixes,{" "}
                            {selectedRepoPaths.length} selected
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={selectVisibleSupportedFiles}
                            disabled={!supportedVisibleRepoFiles.length}
                            className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-300 transition hover:bg-white/10 disabled:opacity-40"
                          >
                            Select Visible
                          </button>
                          <button
                            type="button"
                            onClick={clearRepoSelection}
                            disabled={!selectedRepoPaths.length}
                            className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-300 transition hover:bg-white/10 disabled:opacity-40"
                          >
                            Clear Selection
                          </button>
                        </div>
                      </div>

                      <div className="mt-4">
                        <label className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500">
                          Filter files
                        </label>
                        <div className="mt-2 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#020817] px-4 py-3">
                          <Search className="h-4 w-4 text-slate-500" />
                          <input
                            type="text"
                            value={repoFilter}
                            onChange={(event) => setRepoFilter(event.target.value)}
                            className="w-full bg-transparent text-sm text-white outline-none"
                            placeholder="Search by path or filename"
                          />
                        </div>
                      </div>

                      <div className="mt-4 max-h-[22rem] space-y-2 overflow-y-auto pr-1 custom-scrollbar">
                        {visibleRepoFiles.length ? (
                          visibleRepoFiles.map((path) => {
                            const supported = isSupportedRepoFile(path);
                            const selected = selectedRepoPaths.includes(path);

                            return (
                              <button
                                key={path}
                                type="button"
                                onClick={() => toggleRepoPath(path)}
                                disabled={!supported}
                                className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                                  selected
                                    ? "border-cyan-300/35 bg-cyan-300/10"
                                    : "border-white/8 bg-slate-950/65 hover:bg-white/5"
                                } ${!supported ? "cursor-not-allowed opacity-50" : ""}`}
                              >
                                {selected ? (
                                  <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200" />
                                ) : (
                                  <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-white">{path}</p>
                                  <p className="mt-1 text-xs text-slate-400">
                                    {supported ? "Selectable for analysis and fixes" : "Listed for context only"}
                                  </p>
                                </div>
                              </button>
                            );
                          })
                        ) : (
                          <div className="rounded-2xl border border-white/10 bg-slate-950/65 px-4 py-6 text-sm text-slate-400">
                            No files match the current filter.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500">Custom Rule JSON</p>
                    <p className="mt-2 text-sm text-slate-300">
                      This JSON merges into the backend framework rules. Legacy rule arrays are accepted and normalized.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRuleJson(defaultRuleText)}
                    className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300 transition hover:bg-slate-900"
                  >
                    Reset Sample
                  </button>
                </div>
                <textarea
                  value={ruleJson}
                  onChange={(event) => setRuleJson(event.target.value)}
                  className="mt-4 h-52 w-full rounded-[1.5rem] border border-white/10 bg-[#020817] p-4 font-['JetBrains_Mono'] text-sm leading-6 text-emerald-100 outline-none transition focus:border-emerald-300/50"
                />
              </div>

              {analyzeError ? (
                <div className="rounded-[1.5rem] border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
                  {analyzeError}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isAnalyzing || (inputMode === "raw" ? !rawCode.trim() : !canAnalyzeRepoSelection)}
                className="flex w-full items-center justify-center gap-3 rounded-[1.85rem] bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-300 px-5 py-4 text-sm font-bold text-slate-950 shadow-[0_24px_60px_rgba(56,189,248,0.24)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isAnalyzing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                {isAnalyzing ? "Running architecture analysis..." : inputMode === "repo" ? "Analyze selected files and generate fix" : "Analyze and generate fixes"}
              </button>
            </form>
          </section>

          <section className="rounded-[2rem] border border-white/10 bg-slate-950/65 p-6 shadow-[0_25px_80px_rgba(2,6,23,0.38)] backdrop-blur-xl">
            {analysisResult ? (
              <div className="space-y-6">
                <div className="rounded-[1.85rem] border border-white/10 bg-white/5 p-6">
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                    <div className="max-w-2xl">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-cyan-100">
                          {formatFrameworkName(analysisResult.framework || detectedFramework || "unknown")}
                        </span>
                        <span className="rounded-full border border-white/10 bg-slate-950/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-300">
                          {inputMode === "raw"
                            ? "Single file audit"
                            : `${analysisResult?.selectedPaths?.length || analyzedFiles.length} selected files inspected`}
                        </span>
                      </div>
                      <h2 className="mt-4 font-['Space_Grotesk'] text-3xl font-bold text-white">Analysis result</h2>
                      <p className="mt-4 text-sm leading-7 text-slate-300">{analysisResult.summary}</p>
                    </div>

                    <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/80 px-6 py-5 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500">Integrity Score</p>
                      <p className="mt-3 font-['Space_Grotesk'] text-5xl font-bold text-white">
                        {analysis?.score ?? "--"}
                        <span className="text-xl text-slate-500">/100</span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    <ResultBadge
                      icon={analysis?.structuralCorrectness ? CheckCircle2 : AlertCircle}
                      label="Architecture"
                      value={analysis?.structuralCorrectness ? "Aligned" : "Drifted"}
                      accent={
                        analysis?.structuralCorrectness
                          ? "bg-emerald-400/10 text-emerald-200"
                          : "bg-rose-400/10 text-rose-200"
                      }
                    />
                    <ResultBadge
                      icon={FileText}
                      label="Violations"
                      value={String(analysis?.violations?.length ?? 0)}
                      accent="bg-amber-400/10 text-amber-200"
                    />
                    <ResultBadge
                      icon={FolderTree}
                      label="Analyzed Files"
                      value={String(analysisResult?.selectedPaths?.length || analyzedFiles.length || 1)}
                      accent="bg-cyan-400/10 text-cyan-200"
                    />
                  </div>
                </div>

                <div className="grid gap-6 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
                  <div className="rounded-[1.85rem] border border-white/10 bg-white/5 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-lg font-semibold text-white">Code health graph</p>
                        <p className="mt-1 text-sm text-slate-400">
                          Derived from analyzer score, violation severity, function size, and structure distribution.
                        </p>
                      </div>
                      <div
                        className="rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.24em]"
                        style={{ backgroundColor: `${healthTone.color}22`, color: healthTone.color }}
                      >
                        {healthTone.label}
                      </div>
                    </div>

                    <div className="mt-5 h-[20rem] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={healthChartData} outerRadius="72%">
                          <PolarGrid stroke="#ffffff12" />
                          <PolarAngleAxis dataKey="metric" tick={{ fill: "#cbd5e1", fontSize: 12 }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0f172a",
                              borderRadius: "1rem",
                              border: "1px solid #ffffff10",
                              color: "#fff",
                            }}
                            formatter={(value) => [`${value}/100`, "Score"]}
                          />
                          <Radar
                            name="Health"
                            dataKey="score"
                            stroke="#22d3ee"
                            fill="#22d3ee"
                            fillOpacity={0.32}
                            strokeWidth={2}
                          />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>

                    <p className="mt-3 text-sm leading-7 text-slate-300">{healthTone.text}</p>
                  </div>

                  <div className="rounded-[1.85rem] border border-white/10 bg-white/5 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-lg font-semibold text-white">
                          {inputMode === "repo" ? "Selected file health" : "Current file structure profile"}
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                          A quick visual hotspot map based on function count, average function length, imports, and modular structure.
                        </p>
                      </div>
                      <div className="rounded-full border border-white/10 bg-slate-950/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-300">
                        Top {fileHealthData.length} files
                      </div>
                    </div>

                    <div className="mt-5 h-[20rem] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={fileHealthData} margin={{ top: 10, right: 10, left: -18, bottom: 12 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff10" />
                          <XAxis
                            dataKey="name"
                            tick={{ fill: "#94a3b8", fontSize: 10 }}
                            interval={0}
                            angle={fileHealthData.length > 4 ? -12 : 0}
                            textAnchor={fileHealthData.length > 4 ? "end" : "middle"}
                            height={52}
                          />
                          <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0f172a",
                              borderRadius: "1rem",
                              border: "1px solid #ffffff10",
                              color: "#fff",
                            }}
                            formatter={(value, name, payload) => {
                              if (name === "Health") {
                                return [`${value}/100`, name];
                              }

                              return [value, name];
                            }}
                            labelFormatter={(label, payload) => {
                              const file = payload?.[0]?.payload;
                              if (!file) {
                                return label;
                              }

                              return `${label} | fn ${file.functions} | cls ${file.classes} | imp ${file.imports}`;
                            }}
                          />
                          <Bar dataKey="score" name="Health" radius={[10, 10, 0, 0]}>
                            {fileHealthData.map((entry) => (
                              <Cell
                                key={entry.name}
                                fill={entry.score >= 80 ? "#34d399" : entry.score >= 60 ? "#fbbf24" : "#f87171"}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="grid gap-6 2xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
                  <div className="space-y-6">
                    <div className="rounded-[1.85rem] border border-white/10 bg-white/5 p-5">
                      <div className="flex items-center gap-3">
                        <div className="rounded-2xl bg-rose-400/10 p-3">
                          <AlertCircle className="h-5 w-5 text-rose-200" />
                        </div>
                        <div>
                          <p className="text-lg font-semibold text-white">Violations</p>
                          <p className="text-sm text-slate-400">Each rule breach returned by the backend validator and AI pass.</p>
                        </div>
                      </div>

                      <div className="mt-5 space-y-3">
                        {analysis?.violations?.length ? (
                          analysis.violations.map((violation, index) => (
                            <article
                              key={`${violation.rule}-${index}`}
                              className="rounded-[1.5rem] border border-white/10 bg-slate-950/70 p-4"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] ${
                                    violation.severity === "hard"
                                      ? "bg-rose-400/15 text-rose-200"
                                      : "bg-amber-400/15 text-amber-100"
                                  }`}
                                >
                                  {violation.severity || "rule"}
                                </span>
                                <span className="text-sm font-semibold text-white">{violation.rule}</span>
                              </div>
                              <p className="mt-3 text-sm leading-7 text-slate-300">{violation.detail}</p>
                              {violation.suggestion ? (
                                <p className="mt-3 rounded-2xl border border-emerald-400/10 bg-emerald-400/8 px-3 py-2 text-xs leading-6 text-emerald-100">
                                  {violation.suggestion}
                                </p>
                              ) : null}
                            </article>
                          ))
                        ) : (
                          <div className="rounded-[1.5rem] border border-emerald-400/15 bg-emerald-400/10 p-4 text-sm text-emerald-100">
                            No structural violations were reported for this run.
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-[1.85rem] border border-white/10 bg-white/5 p-5">
                      <div className="flex items-center gap-3">
                        <div className="rounded-2xl bg-cyan-400/10 p-3">
                          <FolderTree className="h-5 w-5 text-cyan-200" />
                        </div>
                        <div>
                          <p className="text-lg font-semibold text-white">Extracted structure</p>
                          <p className="text-sm text-slate-400">A quick look at the first parsed file or repo sample.</p>
                        </div>
                      </div>

                      <div className="mt-5 grid gap-4 lg:grid-cols-2">
                        <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/70 p-4">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-500">File</p>
                          <p className="mt-3 break-all text-sm font-semibold text-white">
                            {primaryFile?.filename || analysisResult?.dna?.filename || "n/a"}
                          </p>
                        </div>
                        <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/70 p-4">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-500">Functions</p>
                          <p className="mt-3 text-sm font-semibold text-white">
                            {primaryFile?.functions?.length ?? analysisResult?.dna?.functions?.length ?? 0}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 rounded-[1.5rem] border border-white/10 bg-slate-950/70 p-4">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-500">Imports</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {(primaryFile?.imports ?? analysisResult?.dna?.imports ?? []).slice(0, 10).map((item, index) => (
                            <span
                              key={`${item.source}-${index}`}
                              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300"
                            >
                              {item.source}
                            </span>
                          ))}
                          {!(primaryFile?.imports ?? analysisResult?.dna?.imports ?? []).length ? (
                            <span className="text-xs text-slate-500">No imports captured for this sample.</span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="rounded-[1.85rem] border border-white/10 bg-white/5 p-5">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                          <div className="flex items-center gap-3">
                            <div className="rounded-2xl bg-purple-400/10 p-3">
                              <Sparkles className="h-5 w-5 text-purple-200" />
                            </div>
                            <div>
                              <p className="text-lg font-semibold text-white">AI reasoning and fix output</p>
                              <p className="text-sm text-slate-400">The backend model summary, mistakes, breakdown, and corrected code.</p>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyFix}
                          disabled={!canOpenEditorFromAnalyzer}
                          className="rounded-2xl bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-300 px-4 py-3 text-sm font-bold text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {hasMeaningfulFix
                            ? inputMode === "repo"
                              ? "Fix in Editor"
                              : "Fix and Open Editor"
                            : "Open in Editor"}
                        </button>
                      </div>

                      <div className="mt-5 space-y-4">
                        {analysisResult.aiInsights?.mistakes ? (
                          <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/70 p-4">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-rose-200">Mistakes identified</p>
                            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-300">{analysisResult.aiInsights.mistakes}</p>
                          </div>
                        ) : null}

                        {analysisResult.aiInsights?.logicBreakdown ? (
                          <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/70 p-4">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-200">Logic breakdown</p>
                            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-300">
                              {analysisResult.aiInsights.logicBreakdown}
                            </p>
                          </div>
                        ) : null}

                        <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/70 p-4">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-200">Fix summary</p>
                          <p className="mt-3 text-sm leading-7 text-slate-300">
                            {analysisResult.aiInsights?.fixSummary || "No AI fix summary was returned for this run."}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[1.85rem] border border-white/10 bg-white/5 p-5">
                      <div className="flex items-center gap-3">
                        <div className="rounded-2xl bg-emerald-400/10 p-3">
                          <Code2 className="h-5 w-5 text-emerald-200" />
                        </div>
                        <div>
                          <p className="text-lg font-semibold text-white">Fixed code preview</p>
                            <p className="text-sm text-slate-400">
                              {hasMeaningfulFix
                                ? "Ready to push into the editor."
                                : canOpenEditorFromAnalyzer
                                ? "No changed fix was returned, but you can still open the analyzed file in the editor."
                                : "The backend did not return code that can be opened in the editor."}
                            </p>
                          </div>
                        </div>

                      <pre className="mt-5 max-h-[34rem] overflow-auto rounded-[1.5rem] border border-white/10 bg-[#020817] p-4 font-['JetBrains_Mono'] text-xs leading-6 text-slate-200">
                        <code>{fixedCode || "No fixed code returned yet."}</code>
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[48rem] flex-col items-center justify-center rounded-[1.85rem] border border-dashed border-white/10 bg-white/5 px-6 py-12 text-center">
                <div className="rounded-[2rem] border border-white/10 bg-slate-950/80 p-6">
                  <ShieldCheck className="h-12 w-12 text-cyan-200" />
                </div>
                <h2 className="mt-6 font-['Space_Grotesk'] text-2xl font-bold text-white">Analyzer ready</h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-400">
                  Paste code or point at a public GitHub repo, then run the combined analyzer to see structure checks,
                  framework detection, AI summaries, and fix output in one place.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
