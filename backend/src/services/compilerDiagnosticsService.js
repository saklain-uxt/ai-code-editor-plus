import fs from "fs/promises";
import os from "os";
import path from "path";
import { runCommand } from "../utils/commandRunner.js";

const compilerConfig = {
  java: {
    command: "javac",
    versionArgs: ["-version"],
    compileArgs: (filename) => [filename],
    parseDiagnostics: parseJavacDiagnostics,
  },
  cpp: {
    command: "g++",
    versionArgs: ["--version"],
    compileArgs: (filename) => ["-fsyntax-only", filename],
    parseDiagnostics: parseGccDiagnostics,
  },
  c: {
    command: "gcc",
    versionArgs: ["--version"],
    compileArgs: (filename) => ["-fsyntax-only", filename],
    parseDiagnostics: parseGccDiagnostics,
  },
  python: {
    command: "python", // Will try python or python3
    versionArgs: ["--version"],
    compileArgs: (filename) => ["-m", "py_compile", filename],
    parseDiagnostics: parsePythonDiagnostics,
  },
};

let availabilityCache = null;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeRange(codeLines, line, column, endLine, endColumn) {
  const safeLine = clamp(line, 1, Math.max(codeLines.length, 1));
  const safeEndLine = clamp(endLine, safeLine, Math.max(codeLines.length, 1));
  const safeColumn = clamp(column, 1, (codeLines[safeLine - 1] ?? "").length + 1);
  const safeEndColumn = clamp(endColumn, safeColumn, (codeLines[safeEndLine - 1] ?? "").length + 1);

  return {
    line: safeLine,
    column: safeColumn,
    endLine: safeEndLine,
    endColumn: safeEndColumn,
  };
}

function parseJavacDiagnostics(output, codeLines) {
  const diagnostics = [];
  const lines = output.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const match = line.match(/:(\d+): (error|warning): (.+)$/);

    if (!match) {
      continue;
    }

    const lineNumber = Number(match[1]);
    const severity = match[2] === "warning" ? "warning" : "error";
    const message = match[3].trim();
    const caretLine = lines[index + 2] ?? "";
    const caretIndex = caretLine.indexOf("^");
    const startColumn = caretIndex >= 0 ? caretIndex + 1 : 1;
    const range = normalizeRange(codeLines, lineNumber, startColumn, lineNumber, startColumn + 1);

    diagnostics.push({
      severity,
      message,
      source: "javac",
      ...range,
    });
  }

  return diagnostics;
}

function parseGccDiagnostics(output, codeLines) {
  const diagnostics = [];
  const lines = output.split(/\r?\n/);

  for (const line of lines) {
    const match = line.match(/:(\d+):(\d+): (error|warning|note): (.+)$/);

    if (!match) {
      continue;
    }

    const lineNumber = Number(match[1]);
    const columnNumber = Number(match[2]);
    const severity = match[3] === "warning" ? "warning" : match[3] === "note" ? "info" : "error";
    const range = normalizeRange(codeLines, lineNumber, columnNumber, lineNumber, columnNumber + 1);

    diagnostics.push({
      severity,
      message: match[4].trim(),
      source: "compiler",
      ...range,
    });
  }

  return diagnostics;
}

function parsePythonDiagnostics(output, codeLines) {
  const diagnostics = [];
  const lines = output.split(/\r?\n/);
  
  // Python py_compile output usually looks like:
  //   File "filename.py", line 1
  //     syntax error here
  //            ^
  // SyntaxError: invalid syntax
  
  const fileLineMatch = output.match(/File ".*", line (\d+)/);
  const errorMatch = output.match(/(SyntaxError|IndentationError|TabError): (.+)$/m);
  
  if (fileLineMatch && errorMatch) {
    const lineNumber = Number(fileLineMatch[1]);
    const message = errorMatch[2].trim();
    
    // Try to find caret for column
    let columnNumber = 1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('^')) {
        columnNumber = lines[i].indexOf('^') + 1;
        break;
      }
    }

    const range = normalizeRange(codeLines, lineNumber, columnNumber, lineNumber, columnNumber + 1);
    
    diagnostics.push({
      severity: "error",
      message: `${errorMatch[1]}: ${message}`,
      source: "python",
      ...range,
    });
  }

  return diagnostics;
}

async function detectCompilerAvailability() {
  const availability = {};

  for (const [language, compiler] of Object.entries(compilerConfig)) {
    try {
      let command = compiler.command;
      
      // Special case for Python: try both python and python3
      if (language === 'python') {
        try {
          await runCommand("python", ["--version"], { timeoutMs: 2000 });
          command = "python";
        } catch {
          await runCommand("python3", ["--version"], { timeoutMs: 2000 });
          command = "python3";
        }
      } else {
        await runCommand(command, compiler.versionArgs, {
          timeoutMs: 4000,
        });
      }

      availability[language] = {
        available: true,
        command: compiler.command,
      };
    } catch {
      availability[language] = {
        available: false,
        command: compiler.command,
      };
    }
  }

  return availability;
}

export async function getCompilerAvailability() {
  if (!availabilityCache) {
    availabilityCache = detectCompilerAvailability();
  }

  return availabilityCache;
}

export async function collectCompilerDiagnostics({ code, language, filename, timeoutMs }) {
  const availability = await getCompilerAvailability();
  const compiler = compilerConfig[language];
  const compilerState = availability[language];

  if (!compiler || !compilerState?.available) {
    return {
      exact: false,
      compiler: compilerState?.command ?? null,
      diagnostics: [],
    };
  }

  const codeLines = code.split(/\r?\n/);
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "ai-coder-editor-"));
  const filePath = path.join(tempRoot, filename);

  try {
    await fs.writeFile(filePath, code, "utf8");

    const result = await runCommand(compiler.command, compiler.compileArgs(filename), {
      cwd: tempRoot,
      timeoutMs,
    });

    const compilerOutput = [result.stdout, result.stderr].filter(Boolean).join("\n");

    return {
      exact: true,
      compiler: compiler.command,
      diagnostics: compiler.parseDiagnostics(compilerOutput, codeLines),
      rawOutput: compilerOutput,
    };
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
}
