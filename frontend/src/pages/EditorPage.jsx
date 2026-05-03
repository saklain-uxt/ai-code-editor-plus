import Editor from "@monaco-editor/react";
import { startTransition, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LayoutDashboard, Upload, FilePlus, AlertCircle, CheckCircle2, MessageSquare, Send, Bot, X, Code2, ChevronRight, FileText } from "lucide-react";
import { analyzeCode, fetchEditorStatus, runEditorCode, chatWithAI } from "../lib/editorApi";
import { loadGithubRepo, getGithubFile } from "../lib/githubApi";
import { useAuthStore } from "../store/authStore";
import { useEditorStore } from "../store/editorStore";

const languageOptions = [
  { value: "typescript", label: "TypeScript" },
  { value: "javascript", label: "JavaScript" },
  { value: "java", label: "Java" },
  { value: "python", label: "Python" },
  { value: "cpp", label: "C++" },
  { value: "c", label: "C" },
];

const themeOptions = [
  { value: "vs-dark", label: "Midnight" },
  { value: "light", label: "Canvas" },
  { value: "hc-black", label: "High Contrast" },
];

const severityMap = {
  8: {
    label: "Error",
    badge: "border-rose-400/20 bg-rose-400/10 text-rose-100",
    dot: "bg-rose-300",
  },
  4: {
    label: "Warning",
    badge: "border-amber-400/20 bg-amber-400/10 text-amber-100",
    dot: "bg-amber-300",
  },
  2: {
    label: "Info",
    badge: "border-sky-400/20 bg-sky-400/10 text-sky-100",
    dot: "bg-sky-300",
  },
  1: {
    label: "Hint",
    badge: "border-violet-400/20 bg-violet-400/10 text-violet-100",
    dot: "bg-violet-300",
  },
};

function WorkspaceStat({ label, value, accent }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-slate-950/55 p-4 shadow-inner shadow-slate-950/35">
      <p className={`font-['Space_Grotesk'] text-3xl font-bold ${accent}`}>{value}</p>
      <p className="mt-2 text-sm text-slate-400">{label}</p>
    </div>
  );
}

function PanelLabel({ children }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">{children}</p>;
}

function normalizeNativeDiagnostics(markers) {
  return markers.map((marker) => ({
    startLineNumber: marker.startLineNumber,
    startColumn: marker.startColumn,
    endLineNumber: marker.endLineNumber,
    endColumn: marker.endColumn,
    message: marker.message,
    severity: marker.severity,
    source: "Fixora",
  }));
}

function mapAiSeverity(severity) {
  if (severity === "error") {
    return 8;
  }

  if (severity === "warning") {
    return 4;
  }

  return 2;
}

function normalizeAiDiagnostics(diagnostics) {
  return diagnostics.map((diagnostic) => ({
    startLineNumber: diagnostic.line,
    startColumn: diagnostic.column,
    endLineNumber: diagnostic.endLine,
    endColumn: diagnostic.endColumn,
    message: diagnostic.message,
    severity: mapAiSeverity(diagnostic.severity),
    source: diagnostic.source || "OpenAI",
  }));
}

function previewCodeBlock(code, lineLimit = 10) {
  return code.split("\n").slice(0, lineLimit).join("\n");
}

export default function EditorPage() {
  const {
    code,
    language,
    theme,
    filename,
    nativeDiagnostics,
    aiDiagnostics,
    analysisStatus,
    analysisSummary,
    analysisMistakes,
    logicBreakdown,
    rawCompilerOutput,
    fixSummary,
    suggestedFix,
    actionMessage,
    backendAvailable,
    aiConfigured,
    backendModel,
    compilerSupport,
    setCode,
    setLanguage,
    setTheme,
    setNativeDiagnostics,
    setAiAnalysis,
    clearAiAnalysis,
    setAnalysisStatus,
    setActionMessage,
    setRuntimeStatus,
    setAnalysisError,
    applySuggestedFix,
    executionOutput,
    isExecuting,
    setExecutionOutput,
    setIsExecuting,
  } = useEditorStore();

  const fileInputRef = useRef(null);

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target.result;
      startTransition(() => {
        setCode(content);
        setActionMessage(`Imported code from ${file.name}`);
      });
    };
    reader.readAsText(file);
  };

  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const requestIdRef = useRef(0);
  const [isGeneratingFix, setIsGeneratingFix] = useState(false);
  const [showMobileWarning, setShowMobileWarning] = useState(false);

  const [githubUrl, setGithubUrl] = useState("");
  const [isRepoLoading, setIsRepoLoading] = useState(false);
  
  const { 
    githubRepo, 
    githubFiles, 
    setGithubRepo, 
    setGithubFiles 
  } = useEditorStore();

  const handleLoadRepo = async (e) => {
    e.preventDefault();
    if (!githubUrl.trim() || isRepoLoading) return;

    setIsRepoLoading(true);
    setActionMessage("Fetching repository structure from GitHub...");
    try {
      const data = await loadGithubRepo(githubUrl);
      setGithubRepo({ owner: data.owner, repo: data.repo });
      setGithubFiles(data.files);
      setActionMessage(`Successfully loaded ${data.files.length} files from ${data.owner}/${data.repo}.`);
    } catch (error) {
      setActionMessage(`GitHub Error: ${error.message}`);
    } finally {
      setIsRepoLoading(false);
    }
  };

  const handleFileSelect = async (path) => {
    if (!githubRepo) return;
    
    setActionMessage(`Loading ${path}...`);
    try {
      const { content } = await getGithubFile({
        owner: githubRepo.owner,
        repo: githubRepo.repo,
        path
      });
      
      // Determine language from extension
      const ext = path.split(".").pop().toLowerCase();
      const langMap = {
        js: "javascript",
        ts: "typescript",
        java: "java",
        py: "python",
        cpp: "cpp",
        c: "c",
      };
      
      if (langMap[ext]) {
        setLanguage(langMap[ext]);
      }
      
      // We need to set the code and update the store
      // But we also need to change the filename
      useEditorStore.setState({ filename: path.split("/").pop() });
      setCode(content);
      setActionMessage(`Successfully loaded ${path}.`);
    } catch (error) {
      setActionMessage(`Error loading file: ${error.message}`);
    }
  };

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [isSendingChat, setIsSendingChat] = useState(false);
  const chatEndRef = useRef(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || isSendingChat) return;

    const userMessage = { role: "user", content: chatInput };
    setChatMessages((prev) => [...prev, userMessage]);
    setChatInput("");
    setIsSendingChat(true);

    try {
      const response = await chatWithAI({
        message: chatInput,
        code,
        language,
        filename,
        history: chatMessages,
      });

      const aiMessage = {
        role: response.status === "error" || response.status === "unavailable" ? "error" : "ai",
        content: response.text,
      };
      setChatMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      const errorMessage = { role: "error", content: error.message || "Failed to send message." };
      setChatMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsSendingChat(false);
    }
  };

  useEffect(() => {
    // Show warning only once per session if on mobile
    const hasSeenWarning = sessionStorage.getItem("hasSeenMobileWarning");
    if (window.innerWidth < 1024 && !hasSeenWarning) {
      setShowMobileWarning(true);
    }
  }, []);

  const closeMobileWarning = () => {
    setShowMobileWarning(false);
    sessionStorage.setItem("hasSeenMobileWarning", "true");
  };

  function handleLogout() {
    logout();
    navigate("/login");
  }

  useEffect(() => {
    const controller = new AbortController();

    fetchEditorStatus(controller.signal)
      .then((status) => {
        startTransition(() => {
          setRuntimeStatus(status);
        });
      })
      .catch((error) => {
        if (error.name === "AbortError") {
          return;
        }

        startTransition(() => {
          setAnalysisError("Could not reach the backend analysis server. Start it from the backend folder with npm run dev.");
        });
      });

    return () => {
      controller.abort();
    };
  }, [setAnalysisError, setRuntimeStatus]);

  const diagnostics = useMemo(
    () =>
      [...nativeDiagnostics, ...aiDiagnostics].sort((left, right) => {
        if (left.severity !== right.severity) {
          return right.severity - left.severity;
        }

        if (left.startLineNumber !== right.startLineNumber) {
          return left.startLineNumber - right.startLineNumber;
        }

        return left.startColumn - right.startColumn;
      }),
    [aiDiagnostics, nativeDiagnostics],
  );

  const errorCount = diagnostics.filter((marker) => marker.severity === 8).length;
  const warningCount = diagnostics.filter((marker) => marker.severity === 4).length;
  const infoCount = diagnostics.length - errorCount - warningCount;
  const hasSuggestedFix = suggestedFix.trim() && suggestedFix.trim() !== code.trim();
  const previewLines = previewCodeBlock(code);
  const fixPreview = previewCodeBlock(suggestedFix);

  useEffect(() => {
    const monaco = monacoRef.current;
    const editor = editorRef.current;
    const model = editor?.getModel();

    if (!monaco || !model) {
      return;
    }

    monaco.editor.setModelMarkers(
      model,
      "openai",
      aiDiagnostics.map(({ source, ...marker }) => marker),
    );
  }, [aiDiagnostics, filename, language]);

  useEffect(() => {
    if (!backendAvailable) {
      return undefined;
    }

    if (!code.trim()) {
      startTransition(() => {
        clearAiAnalysis();
        setAnalysisStatus("idle");
        setActionMessage("Type code and click 'Generate Fix' to start AI analysis.");
      });
      return undefined;
    }
  }, [
    backendAvailable,
    clearAiAnalysis,
    code,
    setActionMessage,
    setAnalysisStatus,
  ]);

  function handleEditorMount(editor, monaco) {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editor.focus();
  }

  async function handleGenerateClick() {
    console.log("handleGenerateClick called", { backendAvailable, aiConfigured, analysisStatus });
    if (!backendAvailable) {
      setAnalysisStatus("configuration-needed");
      setActionMessage("Start the backend server first so the editor can analyze code.");
      return;
    }

    if (!aiConfigured) {
      setAnalysisStatus("configuration-needed");
      setActionMessage("OPENAI_API_KEY is missing. Add it in backend/.env to enable real AI fixes.");
      return;
    }

    const requestId = ++requestIdRef.current;

    startTransition(() => {
      setAnalysisStatus("analyzing");
      setActionMessage("Generating and applying a corrected version...");
      setIsGeneratingFix(true);
    });

    const spinnerPromise = new Promise((resolve) => setTimeout(resolve, 2500));

    try {
      const [result] = await Promise.all([
        analyzeCode({
          code,
          language,
          filename,
        }),
        spinnerPromise
      ]);

      if (requestId !== requestIdRef.current) {
        setIsGeneratingFix(false);
        return;
      }

      startTransition(() => {
        setAiAnalysis({
          diagnostics: normalizeAiDiagnostics(result.diagnostics),
          summary: result.summary,
          fixSummary: result.fixSummary,
          fixedCode: result.fixedCode,
        });

        if (result.fixedCode.trim() !== code.trim()) {
          setCode(result.fixedCode);
          setActionMessage("Applied the latest AI-generated fix to the editor.");
        } else {
          setActionMessage("No changes were needed. The current file already matches the latest AI fix.");
        }
        setIsGeneratingFix(false);
      });
    } catch (error) {
      await spinnerPromise;
      startTransition(() => {
        if (error.code === "OPENAI_NOT_CONFIGURED") {
          setRuntimeStatus({
            serverAvailable: true,
            aiConfigured: false,
            model: null,
            compilers: compilerSupport,
          });
        }

        setAnalysisError(error.message ?? "Could not generate a fix.");
        setIsGeneratingFix(false);
      });
    }
  }

  async function handleRunClick() {
    console.log("handleRunClick called", { backendAvailable });
    if (!backendAvailable) {
      setAnalysisStatus("configuration-needed");
      setActionMessage("Start the backend server first so the editor can run code.");
      return;
    }

    startTransition(() => {
      setIsExecuting(true);
      setExecutionOutput("Running code...");
      setActionMessage("Executing code on the backend server...");
    });

    try {
      const result = await runEditorCode({
        code,
        language,
        filename,
      });

      startTransition(() => {
        setIsExecuting(false);
        setExecutionOutput(result.output || (result.success ? "Program finished with no output." : "Execution failed."));
        setActionMessage(result.success ? "Execution completed successfully." : "Execution finished with errors.");
      });
    } catch (error) {
      startTransition(() => {
        setIsExecuting(false);
        setExecutionOutput(error.message ?? "Could not run the code.");
        setActionMessage("Failed to connect to the execution server.");
      });
    }
  }


  return (
    <>
    <main className="flex h-screen flex-col overflow-hidden bg-[#050b16] text-slate-200 selection:bg-cyan-500/30">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-10%] top-[-10%] h-80 w-80 rounded-full bg-cyan-400/15 blur-3xl sm:h-[28rem] sm:w-[28rem]" />
        <div className="absolute bottom-[-16%] right-[-8%] h-80 w-80 rounded-full bg-emerald-400/12 blur-3xl sm:h-[30rem] sm:w-[30rem]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.12),transparent_24%),linear-gradient(160deg,rgba(2,6,23,0.98),rgba(3,12,25,0.96))]" />
        <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.06)_1px,transparent_1px)] [background-size:96px_96px]" />
      </div>

      <header className="sticky top-0 z-50 border-b border-white/5 bg-slate-950/50 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-4 sm:px-6 xl:flex-row xl:items-center xl:justify-between lg:px-8">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-start gap-4">
              <img src="/logo.png" alt="AI Code Editor Plus" className="h-14 w-14 rounded-3xl shadow-lg shadow-cyan-950/30" />
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-200">Workspace / Editor</p>
                <h1 className="mt-2 font-['Space_Grotesk'] text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Fixora-powered code studio
                </h1>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300 sm:text-base">
                  Desktop-first editor UI for live diagnostics, AI-generated fixes, and downloadable code reports.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </button>
              <button
                type="button"
                onClick={handleGenerateClick}
                className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-300 px-4 py-3 text-sm font-bold text-slate-950 shadow-[0_20px_45px_rgba(56,189,248,0.25)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isGeneratingFix || analysisStatus === "analyzing" || !aiConfigured}
              >
                {isGeneratingFix && (
                  <svg className="h-4 w-4 animate-spin text-slate-950" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                <span>Generate fix</span>
              </button>
              <button
                type="button"
                onClick={handleRunClick}
                className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-300/15 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isExecuting}
              >
                {isExecuting ? "Running..." : "Run code"}
              </button>

              <button
                type="button"
                onClick={() => {
                  const element = document.getElementById("github-section");
                  if (element) {
                    element.scrollIntoView({ behavior: "smooth" });
                    element.classList.add("ring-2", "ring-cyan-400", "ring-offset-4", "ring-offset-slate-950");
                    setTimeout(() => element.classList.remove("ring-2", "ring-cyan-400", "ring-offset-4", "ring-offset-slate-950"), 2000);
                  } else {
                    setActionMessage("The GitHub section is in the sidebar on the left.");
                  }
                }}
                className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
              >
                <Code2 className="h-4 w-4 text-cyan-400" />
                Import Repo
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm font-semibold text-rose-200 transition hover:bg-rose-400/15"
              >
                Log out
              </button>

            </div>
          </div>
        </div>
      </header>



        <div className={`mt-4 flex-1 gap-4 grid grid-cols-1 overflow-y-auto px-4 pb-4 lg:grid lg:overflow-hidden lg:px-6 lg:pb-6 transition-all duration-500 ease-in-out ${isChatOpen ? 'lg:grid-cols-[280px_minmax(0,1fr)_320px_350px]' : 'lg:grid-cols-[280px_minmax(0,1fr)_360px]'}`}>
          <aside className="rounded-[2rem] border border-white/10 bg-slate-950/70 p-5 shadow-[0_25px_70px_rgba(2,6,23,0.4)] backdrop-blur-xl lg:overflow-y-auto custom-scrollbar">
            <PanelLabel>Workspace controls</PanelLabel>

            <div className="mt-5 rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
              <p className="text-sm font-semibold text-white">Primary file</p>
              <div className="mt-4 rounded-2xl border border-cyan-300/15 bg-cyan-300/8 p-4">
                <p className="font-['Space_Grotesk'] text-base font-semibold text-white">{filename}</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Change the language to switch Fixora modes. Full execution and AI support is available for JavaScript, TypeScript, Java, Python, C, and C++.
                </p>
                {compilerSupport?.[language] && !compilerSupport[language].available && (
                  <div className="mt-3 rounded-xl bg-rose-500/10 border border-rose-500/20 p-3 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
                    <p className="text-[11px] font-bold text-rose-300 uppercase tracking-wider leading-tight">
                      {compilerSupport[language].command} not found. Execution for this language will be disabled.
                    </p>
                  </div>
                )}
                {compilerSupport?.[language] && compilerSupport[language].available && (
                  <div className="mt-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <p className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider leading-tight">
                      {compilerSupport[language].command} is available. Execution active.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 space-y-5 rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
              <div>
                <label className="text-sm font-semibold text-slate-200" htmlFor="language-select">
                  Language
                </label>
                <select
                  id="language-select"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/70"
                >
                  {languageOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-200" htmlFor="theme-select">
                  Theme
                </label>
                <select
                  id="theme-select"
                  value={theme}
                  onChange={(event) => setTheme(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/70"
                >
                  {themeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-3 rounded-[1.75rem] border border-cyan-500/20 bg-cyan-500/10 px-5 py-4 text-base font-bold text-cyan-100 transition hover:bg-cyan-500/20 active:scale-95 shadow-lg shadow-cyan-500/5"
              >
                <Upload className="h-5 w-5" />
                Import code from file
              </button>
            </div>

            <div id="github-section" className="mt-5 rounded-[1.75rem] border border-white/10 bg-white/5 p-4 transition-all duration-500">
              <div className="flex items-center gap-2 text-sm font-semibold text-white mb-4">
                <Code2 className="h-4 w-4 text-cyan-400" />
                <span>GitHub Repository</span>
              </div>
              
              <form onSubmit={handleLoadRepo} className="space-y-3">
                <input
                  type="text"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-xs text-white outline-none transition focus:border-cyan-300/70"
                />
                <button
                  type="submit"
                  disabled={isRepoLoading || !githubUrl.trim()}
                  className="w-full rounded-2xl bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/15 disabled:opacity-50"
                >
                  {isRepoLoading ? "Loading Repo..." : "Load Repository"}
                </button>
              </form>

              {githubFiles.length > 0 && (
                <div className="mt-6 border-t border-white/5 pt-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-3">File Explorer ({githubRepo?.repo})</p>
                  <div className="max-h-[300px] overflow-y-auto custom-scrollbar space-y-1 pr-1">
                    {githubFiles.map((path) => (
                      <button
                        key={path}
                        onClick={() => handleFileSelect(path)}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-slate-300 transition hover:bg-white/5 hover:text-white group"
                      >
                        <FileText className="h-3.5 w-3.5 text-slate-500 group-hover:text-cyan-400" />
                        <span className="truncate flex-1">{path}</span>
                        <ChevronRight className="h-3 w-3 text-slate-600 opacity-0 group-hover:opacity-100" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 grid gap-4">
              <WorkspaceStat label="Problems in file" value={String(diagnostics.length)} accent="text-cyan-300" />
              <WorkspaceStat label="Errors" value={String(errorCount)} accent="text-rose-300" />
              <WorkspaceStat label="Warnings" value={String(warningCount)} accent="text-amber-300" />
            </div>

          </aside>

          <section className="flex flex-col rounded-[2rem] border border-white/10 bg-slate-950/75 p-4 shadow-[0_25px_70px_rgba(2,6,23,0.42)] backdrop-blur-xl lg:overflow-y-auto custom-scrollbar">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] border border-white/10 bg-white/5 px-4 py-3">
              <div>
                <p className="font-['Space_Grotesk'] text-lg font-semibold text-white">{filename}</p>
                <p className="text-sm text-slate-400">
                  Fixora handles editing. Native Fixora markers and backend diagnostics are merged in the problems panel.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActionMessage("AI analysis is manual. Click 'Generate Fix' to refresh diagnostics and get suggestions.")}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:bg-white/10"
                >
                  Live mode
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (editorRef.current) {
                      editorRef.current.getAction("editor.action.formatDocument")?.run();
                    }
                    setActionMessage("Format action triggered inside Fixora.");
                  }}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:bg-white/10"
                >
                  Format
                </button>
              </div>
            </div>

            <div className="mt-4 rounded-[1.75rem] border border-white/10 bg-[#020817]">
              <Editor
                height="600px"
                language={language}
                theme={theme}
                value={code}
                path={`file:///workspace/${filename}`}
                onMount={handleEditorMount}
                onChange={setCode}
                onValidate={(markers) => {
                  setNativeDiagnostics(normalizeNativeDiagnostics(markers));
                }}
                options={{
                  automaticLayout: true,
                  fontSize: 15,
                  fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                  minimap: { enabled: false },
                  padding: { top: 18 },
                  roundedSelection: true,
                  scrollBeyondLastLine: true,
                  smoothScrolling: true,
                  tabSize: 2,
                  wordWrap: "on",
                  scrollbar: {
                    vertical: "visible",
                    horizontal: "visible",
                    verticalScrollbarSize: 10,
                    horizontalScrollbarSize: 10,
                  },
                }}
              />
            </div>

            <div className="mt-4 rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
              <PanelLabel>Execution Output</PanelLabel>
              <pre className="mt-3 overflow-x-auto rounded-2xl bg-[#020817] p-4 text-sm leading-6 text-slate-300 min-h-[100px] font-['JetBrains_Mono']">
                <code>{executionOutput || "Run your code to see the output here."}</code>
              </pre>
            </div>

            <div className="mt-4 rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
              <PanelLabel>AI summary & analysis</PanelLabel>
              {analysisStatus === "error" ? (
                <p className="mt-3 text-sm leading-6 text-rose-400">{actionMessage}</p>
              ) : (
                <div className="mt-3 space-y-6">
                  <div>
                    <h4 className="text-xs font-bold text-cyan-300 uppercase tracking-widest mb-2">Overview</h4>
                    <p className="text-sm leading-relaxed text-slate-300">{analysisSummary}</p>
                  </div>

                  {analysisMistakes && (
                    <div>
                      <h4 className="text-xs font-bold text-rose-300 uppercase tracking-widest mb-2">Mistakes Identified</h4>
                      <p className="text-sm leading-relaxed text-slate-300 whitespace-pre-wrap">{analysisMistakes}</p>
                    </div>
                  )}

                  {logicBreakdown && (
                    <div>
                      <h4 className="text-xs font-bold text-emerald-300 uppercase tracking-widest mb-2">Logic Breakdown (Step-by-Step)</h4>
                      <p className="text-sm leading-relaxed text-slate-300 whitespace-pre-wrap">{logicBreakdown}</p>
                    </div>
                  )}

                  <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Fix Summary</h4>
                    <p className="text-sm leading-6 text-slate-400">{fixSummary}</p>
                  </div>
                </div>
              )}
            </div>
          </section>

          <aside className="rounded-[2rem] border border-white/10 bg-slate-950/70 p-5 shadow-[0_25px_70px_rgba(2,6,23,0.4)] backdrop-blur-xl lg:overflow-y-auto custom-scrollbar">
            <div className="flex items-start justify-between gap-3">
              <div>
                <PanelLabel>Live diagnostics</PanelLabel>
                <h2 className="mt-3 font-['Space_Grotesk'] text-2xl font-bold text-white">Problems and fixes</h2>
              </div>
              <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-sm font-semibold text-cyan-100">
                {diagnostics.length} total
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              <WorkspaceStat label="Errors" value={String(errorCount)} accent="text-rose-300" />
              <WorkspaceStat label="Warnings" value={String(warningCount)} accent="text-amber-300" />
              <WorkspaceStat label="Other" value={String(infoCount)} accent="text-sky-300" />
            </div>

            <div className="mt-5 rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-['Space_Grotesk'] text-lg font-semibold text-white">AI fix preview</p>
                {hasSuggestedFix ? (
                  <button
                    type="button"
                    onClick={applySuggestedFix}
                    className="rounded-xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-100 transition hover:bg-emerald-300/15"
                  >
                    Apply preview
                  </button>
                ) : null}
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{fixSummary}</p>
              <pre className="mt-4 overflow-x-auto rounded-2xl bg-[#020817] p-4 text-xs leading-6 text-slate-300">
                <code>{fixPreview}</code>
              </pre>

              {rawCompilerOutput && (
                <div className="mt-4">
                  <p className="text-xs font-bold text-rose-400 uppercase tracking-widest mb-2">Raw Compiler Feedback</p>
                  <pre className="overflow-x-auto rounded-xl bg-rose-950/20 border border-rose-500/20 p-3 text-[10px] leading-relaxed text-rose-200 font-['JetBrains_Mono']">
                    <code>{rawCompilerOutput}</code>
                  </pre>
                </div>
              )}
            </div>

            <div className="mt-5 space-y-3">
              {diagnostics.length === 0 ? (
                <div className="rounded-[1.75rem] border border-emerald-300/15 bg-emerald-300/8 p-4">
                  <p className="font-semibold text-emerald-100">No live problems detected.</p>
                  <p className="mt-2 text-sm leading-6 text-emerald-50/80">
                    This panel will fill with Fixora markers or backend diagnostics as soon as issues are found.
                  </p>
                </div>
              ) : (
                diagnostics.map((marker, index) => {
                  const severity = severityMap[marker.severity] ?? severityMap[2];

                  return (
                    <article
                      key={`${marker.startLineNumber}-${marker.startColumn}-${index}`}
                      className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4 transition hover:bg-white/7"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className={`h-2.5 w-2.5 rounded-full ${severity.dot}`} />
                          <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${severity.badge}`}>
                            {severity.label}
                          </span>
                        </div>
                        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                          Ln {marker.startLineNumber}
                        </span>
                      </div>
                      <p className="mt-3 text-sm leading-6 text-slate-200">{marker.message}</p>
                      <p className="mt-3 text-xs uppercase tracking-[0.22em] text-slate-500">
                        {marker.source} | Column {marker.startColumn} to {marker.endColumn}
                      </p>
                    </article>
                  );
                })
              )}
            </div>
          </aside>

          {isChatOpen && (
            <aside className="flex flex-col rounded-[2rem] border border-white/10 bg-slate-950/70 shadow-[0_25px_70px_rgba(2,6,23,0.4)] backdrop-blur-xl animate-in slide-in-from-right duration-500 overflow-hidden lg:overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between border-b border-white/5 p-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-cyan-500/10 p-2">
                    <Bot className="h-5 w-5 text-cyan-400" />
                  </div>
                  <h2 className="font-['Space_Grotesk'] text-xl font-bold text-white">AI Assistant</h2>
                </div>
                <button
                  onClick={() => setIsChatOpen(false)}
                  className="rounded-xl p-2 text-slate-400 transition hover:bg-white/5 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
                {chatMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <div className="mb-4 rounded-3xl bg-slate-900/50 p-6 border border-white/5">
                      <MessageSquare className="h-10 w-10 text-slate-500" />
                    </div>
                    <p className="text-sm font-medium text-slate-300 px-6 leading-relaxed">
                      Ask me anything about your code! I can explain logic, find bugs, or suggest optimizations.
                    </p>
                  </div>
                ) : (
                  chatMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-lg ${
                          msg.role === "user"
                            ? "bg-cyan-500 text-slate-950 font-medium"
                            : msg.role === "error"
                            ? "bg-rose-500/10 border border-rose-500/20 text-rose-300"
                            : "bg-white/5 border border-white/10 text-slate-200"
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))
                )}
                {isSendingChat && (
                  <div className="flex justify-start">
                    <div className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-4 py-3">
                      <div className="flex gap-1">
                        <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-400" />
                        <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:0.2s]" />
                        <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:0.4s]" />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleChatSubmit} className="border-t border-white/5 p-4 bg-slate-900/30">
                <div className="relative">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask a question..."
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3.5 pr-12 text-sm text-white outline-none transition focus:border-cyan-300/70"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || isSendingChat}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-cyan-500 p-2 text-slate-950 transition hover:scale-105 active:scale-95 disabled:opacity-50 disabled:grayscale"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </aside>
          )}
        </div>

    </main>

    {/* Floating AI Logo Button */}
    <button
      onClick={() => setIsChatOpen(!isChatOpen)}
      className={`fixed bottom-8 right-8 z-[100] flex items-center gap-3 rounded-full bg-slate-950/80 p-2 pr-6 border border-cyan-400/30 shadow-[0_20px_50px_rgba(34,211,238,0.3)] backdrop-blur-xl transition-all duration-300 hover:scale-105 active:scale-95 ${isChatOpen ? 'scale-0 opacity-0' : 'scale-100 opacity-100'}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-tr from-cyan-400 via-sky-400 to-emerald-400 p-0.5">
        <div className="flex h-full w-full items-center justify-center rounded-full bg-slate-950 overflow-hidden">
          <img src="/logo.png" alt="AI" className="h-8 w-8 object-contain" />
        </div>
      </div>
      <span className="font-['Space_Grotesk'] text-sm font-bold tracking-wider text-cyan-200">ASK AI Assistant</span>
    </button>

      {/* Mobile Warning Modal */}
      {showMobileWarning && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/80 p-6 backdrop-blur-md animate-in fade-in duration-300">
          <div className="relative w-full max-w-md overflow-hidden rounded-[2.5rem] border border-white/10 bg-slate-900 p-8 shadow-2xl animate-in zoom-in-95 duration-300">
            {/* Background Glow */}
            <div className="absolute -top-24 -left-24 h-48 w-48 rounded-full bg-cyan-500/20 blur-3xl" />
            <div className="absolute -bottom-24 -right-24 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl" />
            
            <div className="relative flex flex-col items-center text-center">
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-cyan-500/10 border border-cyan-500/20 shadow-inner">
                <AlertCircle className="h-10 w-10 text-cyan-400" />
              </div>
              
              <h2 className="mb-3 font-['Space_Grotesk'] text-2xl font-bold text-white">Desktop Recommended</h2>
              <p className="mb-8 text-base leading-relaxed text-slate-300">
                Fixora's advanced code studio is optimized for large screens. While you can view diagnostics here, for the best coding experience and full AI features, please use a desktop browser.
              </p>
              
              <button
                onClick={closeMobileWarning}
                className="w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-500 py-4 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:brightness-110 active:scale-[0.98]"
              >
                Got it, let's proceed
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
