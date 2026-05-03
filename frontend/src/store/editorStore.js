import { create } from "zustand";

const editorTemplates = {
  typescript: {
    filename: "workspace.ts",
    code: `type Diagnostic = {
  severity: "error" | "warning";
  message: string;
};

function buildPdfReport(items: Diagnostic[]) {
  return items.map((item) => \`[\${item.severity}] \${item.message}\`).join("\\n");
}

const issues: Diagnostic[] = [{ severity: "warning", message: "AI analysis activates after you start editing." }];

console.log(buildPdfReport(issues));
`,
  },
  javascript: {
    filename: "workspace.js",
    code: `function explainEditorState(source) {
  return \`Reviewing \${source.length} characters of code.\`;
}

const sourceCode = "console.log('AI editor ready');";

console.log(explainEditorState(sourceCode));
`,
  },
  java: {
    filename: "Main.java",
    code: `import java.util.List;

public class Main {
  public static void main(String[] args) {
    List<String> messages = List.of("AI code analysis is ready.");
    messages.forEach(System.out::println);
  }
}
`,
  },
  python: {
    filename: "workspace.py",
    code: `def analyze_workspace():
    state = "active"
    print(f"Fixora AI Editor state: {state}")
    
    issues = []
    if not issues:
        print("No immediate problems detected in the Python environment.")

if __name__ == "__main__":
    analyze_workspace()
`,
  },
  cpp: {
    filename: "workspace.cpp",
    code: `#include <iostream>
#include <vector>
#include <string>

int main() {
    std::vector<std::string> highlights = {"Live Diagnostics", "AI Fixes", "Execution"};
    
    std::cout << "Fixora C++ Studio Initialized." << std::endl;
    for (const auto& item : highlights) {
        std::cout << " - " << item << std::endl;
    }
    
    return 0;
}
`,
  },
  c: {
    filename: "workspace.c",
    code: `#include <stdio.h>

int main() {
    char* mode = "Live Analysis";
    printf("Fixora C Studio: %s active.\\n", mode);
    
    int errors = 0;
    if (errors == 0) {
        printf("Clean build detected in the C environment.\\n");
    }
    
    return 0;
}
`,
  },
};

const initialLanguage = "typescript";
const initialTemplate = editorTemplates[initialLanguage];
const filenameLanguagePairs = [
  [".tsx", "typescript"],
  [".ts", "typescript"],
  [".jsx", "javascript"],
  [".js", "javascript"],
  [".java", "java"],
  [".py", "python"],
  [".cpp", "cpp"],
  [".c", "c"],
];

function resolveLanguageFromFilename(filename = "") {
  const lowerFilename = filename.toLowerCase();
  const match = filenameLanguagePairs.find(([extension]) => lowerFilename.endsWith(extension));
  return match ? match[1] : null;
}

export const useEditorStore = create((set, get) => ({
  language: initialLanguage,
  theme: "vs-dark",
  filename: initialTemplate.filename,
  code: initialTemplate.code,
  nativeDiagnostics: [],
  aiDiagnostics: [],
  analysisStatus: "idle",
  analysisSummary: "Live AI analysis will appear here after your first edit.",
  analysisMistakes: "",
  logicBreakdown: "",
  rawCompilerOutput: "",
  fixSummary: "Suggested fixes will appear here when the model detects an issue.",
  suggestedFix: initialTemplate.code,
  actionMessage: "Waiting for the local analysis server to connect.",
  backendAvailable: false,
  aiConfigured: false,
  backendModel: null,
  compilerSupport: {},
  executionOutput: "",
  isExecuting: false,
  githubRepo: null, // { owner, repo }
  githubFiles: [], // array of file paths
  
  setGithubRepo: (repo) => set({ githubRepo: repo }),
  setGithubFiles: (files) => set({ githubFiles: files }),
  // NEW: Store code for each language separately
  languageFiles: {
    typescript: editorTemplates.typescript.code,
    javascript: editorTemplates.javascript.code,
    java: editorTemplates.java.code,
    python: editorTemplates.python.code,
    cpp: editorTemplates.cpp.code,
    c: editorTemplates.c.code,
  },
  
  setCode: (code) =>
    set((state) => ({
      code: code ?? "",
      // Update the current language's stored code
      languageFiles: {
        ...state.languageFiles,
        [state.language]: code ?? "",
      },
    })),
    
  setLanguage: (language) => {
    const template = editorTemplates[language] || editorTemplates["typescript"];
    const backendAvailable = get().backendAvailable;
    const aiConfigured = get().aiConfigured;

    // Retrieve previous code for this language or use template
    const storedCode = get().languageFiles[language] || template.code;

    set((state) => ({
      language,
      filename: template.filename,
      code: storedCode,
      nativeDiagnostics: [],
      aiDiagnostics: [],
      executionOutput: "",
      analysisStatus: backendAvailable ? (aiConfigured ? "idle" : "backend-only") : "configuration-needed",
      analysisSummary: "Live AI analysis will appear here after your first edit.",
      analysisMistakes: "",
      logicBreakdown: "",
      rawCompilerOutput: "",
      fixSummary: "Suggested fixes will appear here when the model detects an issue.",
      suggestedFix: storedCode,
      actionMessage: `Switched to ${template.filename}.`,
    }));
  },
  setTheme: (theme) =>
    set({
      theme,
    }),
  setNativeDiagnostics: (nativeDiagnostics) =>
    set({
      nativeDiagnostics,
    }),
  setAiAnalysis: ({ diagnostics, summary, mistakes, logicBreakdown, fixSummary, fixedCode, rawCompilerOutput }) =>
    set({
      aiDiagnostics: diagnostics,
      analysisSummary: summary,
      analysisMistakes: mistakes,
      logicBreakdown: logicBreakdown,
      rawCompilerOutput: rawCompilerOutput || "",
      fixSummary,
      suggestedFix: fixedCode,
      analysisStatus: "ready",
      actionMessage: diagnostics.length
        ? "Live AI analysis updated from the backend."
        : "No issues detected by the latest AI pass.",
    }),
  clearAiAnalysis: () =>
    set((state) => ({
      aiDiagnostics: [],
      analysisSummary: "Live AI analysis will appear here after your first edit.",
      fixSummary: "Suggested fixes will appear here when the model detects an issue.",
      suggestedFix: state.code,
    })),
  setAnalysisStatus: (analysisStatus) =>
    set({
      analysisStatus,
    }),
  setActionMessage: (actionMessage) =>
    set({
      actionMessage,
    }),
  setRuntimeStatus: ({ serverAvailable, aiConfigured, model, compilers }) =>
    set((state) => ({
      backendAvailable: serverAvailable,
      aiConfigured,
      backendModel: model ?? null,
      compilerSupport: compilers ?? {},
      analysisStatus: serverAvailable ? (aiConfigured ? "idle" : "backend-only") : state.analysisStatus,
      actionMessage: serverAvailable
        ? aiConfigured
          ? `Connected to ${model}. Live AI analysis is ready.`
          : "Backend connected. Exact compiler diagnostics can run where supported. Add OPENAI_API_KEY in backend/.env for AI fixes."
        : "Backend server is unavailable.",
    })),
  setAnalysisError: (message) =>
    set({
      analysisStatus: "error",
      actionMessage: message,
    }),
  loadWorkspaceFile: ({ code, filename, language, summary, fixSummary }) =>
    set((state) => {
      const resolvedLanguage = language || resolveLanguageFromFilename(filename) || state.language || initialLanguage;
      const normalizedCode = code ?? "";
      const nextFilename = filename || editorTemplates[resolvedLanguage]?.filename || state.filename;

      return {
        language: resolvedLanguage,
        filename: nextFilename,
        code: normalizedCode,
        languageFiles: {
          ...state.languageFiles,
          [resolvedLanguage]: normalizedCode,
        },
        nativeDiagnostics: [],
        aiDiagnostics: [],
        executionOutput: "",
        analysisStatus: state.backendAvailable ? (state.aiConfigured ? "ready" : "backend-only") : state.analysisStatus,
        analysisSummary: summary || "Loaded a fixed file from the architecture analyzer.",
        analysisMistakes: "",
        logicBreakdown: "",
        rawCompilerOutput: "",
        fixSummary: fixSummary || "Analyzer-provided fix is ready in the editor.",
        suggestedFix: normalizedCode,
        actionMessage: `Loaded ${nextFilename} from the architecture analyzer.`,
      };
    }),
  applySuggestedFix: () =>
    set((state) =>
      state.suggestedFix && state.suggestedFix !== state.code
        ? {
            code: state.suggestedFix,
            actionMessage: "Applied the latest AI-generated fix to the editor.",
          }
        : {
            actionMessage: "The current file already matches the latest AI suggestion.",
          },
    ),
  setExecutionOutput: (output) => set({ executionOutput: output }),
  setIsExecuting: (isExecuting) => set({ isExecuting }),
}));
