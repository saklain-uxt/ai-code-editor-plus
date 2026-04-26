import fs from "fs/promises";
import os from "os";
import path from "path";
import { runCommand } from "../utils/commandRunner.js";
import { getCompilerAvailability } from "./compilerDiagnosticsService.js";

export async function executeCode({ code, language, filename, timeoutMs = 5000 }) {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "ai-coder-run-"));
  const filePath = path.join(tempRoot, filename);

  try {
    await fs.writeFile(filePath, code, "utf8");

    if (language === "javascript") {
      const result = await runCommand("node", [filename], { cwd: tempRoot, timeoutMs });
      return { success: result.exitCode === 0, output: [result.stdout, result.stderr].filter(Boolean).join("\n") };
    }

    if (language === "typescript") {
      const result = await runCommand("node", ["--experimental-strip-types", filename], { cwd: tempRoot, timeoutMs });
      return { success: result.exitCode === 0, output: [result.stdout, result.stderr].filter(Boolean).join("\n") };
    }

    if (language === "python") {
      let command = "python";
      try {
        await runCommand("python", ["--version"], { timeoutMs: 2000 });
      } catch {
        command = "python3";
      }
      const result = await runCommand(command, [filename], { cwd: tempRoot, timeoutMs });
      return { success: result.exitCode === 0, output: [result.stdout, result.stderr].filter(Boolean).join("\n") };
    }

    if (language === "java") {
      const availability = await getCompilerAvailability();
      // We check for javac for diagnostics, but we use java for execution
      if (!availability.java?.available) {
        return { success: false, output: "Java runtime (java) is not available on this server." };
      }
      
      const result = await runCommand("java", [filename], { cwd: tempRoot, timeoutMs });
      return { success: result.exitCode === 0, output: [result.stdout, result.stderr].filter(Boolean).join("\n") };
    }

    if (language === "cpp" || language === "c") {
      const availability = await getCompilerAvailability();
      const compiler = language === "cpp" ? "g++" : "gcc";
      if (!availability[language]?.available) {
        return { success: false, output: `${compiler} is not available on this server.` };
      }

      const outName = os.platform() === "win32" ? "a.exe" : "a.out";
      const compileResult = await runCommand(compiler, [filename, "-o", outName], { cwd: tempRoot, timeoutMs });
      if (compileResult.exitCode !== 0) {
        return { success: false, output: "Compilation Error:\n" + [compileResult.stdout, compileResult.stderr].filter(Boolean).join("\n") };
      }

      const executablePath = path.join(tempRoot, outName);
      const runResult = await runCommand(executablePath, [], { cwd: tempRoot, timeoutMs });
      return { success: runResult.exitCode === 0, output: [runResult.stdout, runResult.stderr].filter(Boolean).join("\n") };
    }

    return { success: false, output: `Execution for language '${language}' is not supported yet.` };
  } catch (error) {
    return { success: false, output: `Execution failed: ${error.message}` };
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
}
