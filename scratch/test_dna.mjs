import { DnaAnalyzerService } from "../backend/src/services/dnaAnalyzerService.js";

async function test() {
  const code = "public class App { @SpringBootApplication public static void main(String[] args) {} }";
  try {
    const dna = await DnaAnalyzerService.parseToDna(code, "App.java");
    console.log("DNA:", JSON.stringify(dna, null, 2));
    const framework = DnaAnalyzerService.detectFramework([dna], ["App.java"]);
    console.log("Framework:", framework);
  } catch (err) {
    console.error("Error:", err);
  }
}

test();
