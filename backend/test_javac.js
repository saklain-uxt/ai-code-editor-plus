import { runCommand } from "./src/utils/commandRunner.js";

async function test() {
  try {
    const result = await runCommand("javac", ["-version"], { timeoutMs: 4000 });
    console.log("Exit code:", result.exitCode);
    console.log("Stdout:", result.stdout);
    console.log("Stderr:", result.stderr);
  } catch (err) {
    console.error("Error:", err);
  }
}

test();
