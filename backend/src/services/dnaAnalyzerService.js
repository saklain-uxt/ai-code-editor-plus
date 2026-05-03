import { parse } from "@babel/parser";
import _traverse from "@babel/traverse";
const traverse = _traverse.default;
import * as t from "@babel/types";
import { parse as parseJava } from "java-parser";

export class DnaAnalyzerService {
  /**
   * Parse code into a structured DNA JSON representation.
   */
  static async parseToDna(code, filename = "index.js") {
    if (filename.endsWith(".java")) {
      return this.parseJavaToDna(code, filename);
    }
    return this.parseJsToDna(code, filename);
  }

  static async parseJsToDna(code, filename) {
    try {
      const ast = parse(code, {
        sourceType: "module",
        plugins: ["jsx", "typescript", "decorators-legacy"],
      });

      const dna = {
        filename,
        language: "javascript",
        rawCode: code,
        imports: [],
        classes: [],
        functions: [],
        rawStructure: {
          exports: [],
          jsxElements: [],
        },
      };

      traverse(ast, {
        ImportDeclaration(path) {
          dna.imports.push({
            source: path.node.source.value,
            specifiers: path.node.specifiers.map((s) => s.local.name),
            loc: path.node.loc,
          });
        },
        ClassDeclaration(path) {
          const methods = path.node.body.body
            .filter((member) => t.isClassMethod(member))
            .map((m) => ({
              name: m.key.name || m.key.value,
              async: m.async,
              static: m.static,
              loc: m.loc,
            }));

          dna.classes.push({
            name: path.node.id?.name || "Anonymous",
            methods,
            loc: path.node.loc,
          });
        },
        FunctionDeclaration(path) {
          dna.functions.push({
            name: path.node.id?.name || "Anonymous",
            params: path.node.params.map((p) => p.name || "param"),
            async: path.node.async,
            lineCount: path.node.loc.end.line - path.node.loc.start.line + 1,
            loc: path.node.loc,
          });
        },
        JSXOpeningElement(path) {
          dna.rawStructure.jsxElements.push(path.node.name.name);
        },
        VariableDeclarator(path) {
          if (
            t.isArrowFunctionExpression(path.node.init) ||
            t.isFunctionExpression(path.node.init)
          ) {
            dna.functions.push({
              name: path.node.id.name,
              params: path.node.init.params.map((p) => p.name || "param"),
              async: path.node.init.async,
              lineCount: path.node.init.loc.end.line - path.node.init.loc.start.line + 1,
              loc: path.node.init.loc,
            });
          }
        },
        ExportNamedDeclaration(path) {
          if (path.node.declaration) {
            if (t.isVariableDeclaration(path.node.declaration)) {
              path.node.declaration.declarations.forEach((d) => {
                dna.rawStructure.exports.push(d.id.name);
              });
            } else if (path.node.declaration.id) {
              dna.rawStructure.exports.push(path.node.declaration.id.name);
            }
          }
        },
      });

      return dna;
    } catch (error) {
      return { filename, error: error.message };
    }
  }

  static async parseJavaToDna(code, filename) {
    try {
      const cst = parseJava(code);
      const dna = {
        filename,
        language: "java",
        rawCode: code,
        imports: [],
        classes: [],
        functions: [], // methods in Java
        annotations: [],
      };

      // Simple CST traversal for Java
      // This is a simplified version, as java-parser returns a CST
      // Iterative CST traversal for Java to prevent stack overflow
      const findNodes = (startNode, type) => {
        let results = [];
        const stack = [startNode];
        while (stack.length > 0) {
          const node = stack.pop();
          if (!node) continue;
          if (node.name === type) results.push(node);
          if (node.children) {
            Object.values(node.children).forEach(childList => {
              if (Array.isArray(childList)) {
                for (let i = childList.length - 1; i >= 0; i--) {
                  stack.push(childList[i]);
                }
              }
            });
          }
        }
        return results;
      };

      const imports = findNodes(cst, "importDeclaration");
      imports.forEach(imp => {
        const nameNodes = findNodes(imp, "packageOrTypeName");
        if (nameNodes.length > 0) {
          const identifiers = findNodes(nameNodes[0], "Identifier");
          const source = identifiers.map(id => id.image).join(".");
          dna.imports.push({ source });
        }
      });

      const classDecls = findNodes(cst, "classDeclaration");
      classDecls.forEach(cls => {
        const id = findNodes(cls, "typeIdentifier")[0];
        dna.classes.push({
          name: id?.children?.Identifier?.[0]?.image || "Unknown",
          methods: []
        });
      });

      // Detect annotations (simplified)
      const annotations = findNodes(cst, "annotation");
      annotations.forEach(ann => {
        const name = findNodes(ann, "typeName")[0];
        dna.annotations.push(name?.children?.Identifier?.[0]?.image);
      });

      return dna;
    } catch (error) {
      return { filename, error: error.message };
    }
  }

  /**
   * Automatically detect the framework.
   */
  static detectFramework(dnaFiles, allPaths) {
    const hasPomXml = allPaths.some(p => p.includes("pom.xml"));
    const hasSpringBootApp = dnaFiles.some(f => f.annotations?.includes("SpringBootApplication"));
    if (hasPomXml || hasSpringBootApp) return "spring-boot";

    const hasExpress = dnaFiles.some(f => f.imports?.some(i => i.source === "express"));
    const hasReact = dnaFiles.some(f => f.imports?.some(i => i.source === "react") || f.rawStructure?.jsxElements?.length > 0);

    if (hasExpress && hasReact) return "mern";
    if (hasExpress) return "express";
    if (hasReact) return "react";

    return "unknown";
  }

  /**
   * Get default DNA schema for a framework.
   */
  static getFrameworkSchema(framework) {
    const schemas = {
      "spring-boot": {
        structure: {
          requiredFolders: ["controller", "service", "repository", "model"],
          requiredFiles: ["Application.java"]
        },
        rules: {
          enforceControllerServiceRepo: true,
          requiredAnnotations: {
            "controller": ["RestController"],
            "service": ["Service"],
            "repository": ["Repository"],
            "model": ["Entity"]
          },
          noBusinessLogicInController: true
        }
      },
      "express": {
        structure: {
          requiredFolders: ["routes", "controllers", "models", "middleware"],
          requiredFiles: ["app.js"]
        },
        rules: {
          enforceMvc: true,
          noLogicInRoutes: true,
          asyncErrorHandling: true
        }
      },
      "react": {
        structure: {
          requiredFolders: ["components", "hooks", "pages", "assets"],
        },
        rules: {
          functionalComponentsOnly: true,
          hooksUsage: true
        }
      },
      "mern": {
        structure: {
          requiredFolders: ["backend", "frontend"],
        },
        rules: {
          apiLayerIsolation: true,
          noDirectDbInRoutes: true
        }
      }
    };
    return schemas[framework] || {};
  }

  /**
   * Compare DNA JSON with DNA Schema.
   */
  static validateDna(dnaFiles, schema, allPaths = []) {
    const results = {
      structuralCorrectness: true,
      score: 100,
      violations: [],
      suggestions: [],
    };

    const penalty = (points, rule, detail, suggestion, severity = 'hard') => {
      results.score = Math.max(0, results.score - points);
      results.violations.push({
        rule,
        severity,
        detail,
        suggestion,
        lines: [1]
      });
      if (suggestion) results.suggestions.push(suggestion);
      if (results.score < 50) results.structuralCorrectness = false;
    };

    // 1. Structure Validation
    if (schema.structure) {
      if (schema.structure.requiredFiles) {
        schema.structure.requiredFiles.forEach((reqFile) => {
          const exists = allPaths.some(p => p.includes(reqFile));
          if (!exists) {
            penalty(15, "Missing required file", `Missing required file: ${reqFile}`, `Create the ${reqFile} file to follow the architectural blueprint.`, 'hard');
          }
        });
      }

      if (schema.structure.requiredFolders) {
        schema.structure.requiredFolders.forEach((reqFolder) => {
          const exists = allPaths.some(p => p.split("/").includes(reqFolder));
          if (!exists) {
            penalty(10, "Missing required folder", `Missing required folder: ${reqFolder}`, `Initialize the ${reqFolder} directory for better organization.`, 'soft');
          }
        });
      }
    }

    // 2. Pattern & Rule Validation
    dnaFiles.forEach((file) => {
      if (file.error) return;

      // Framework Specific Rules (Spring Boot)
      if (schema.rules?.enforceControllerServiceRepo && file.language === "java") {
        const isController = file.filename.toLowerCase().includes("controller");
        if (isController && !file.annotations?.includes("RestController")) {
          penalty(10, "Missing @RestController", `Controller ${file.filename} missing @RestController annotation.`, "Add @RestController to your controller class.", 'hard');
        }
      }

      // Framework Specific Rules (Express)
      if (schema.rules?.noLogicInRoutes && file.filename.includes("routes")) {
        if (file.functions.some(f => f.lineCount > 10)) {
          penalty(8, "Heavy Route Logic", `Route file ${file.filename} contains heavy logic.`, "Move business logic from routes to controllers.", 'soft');
        }
      }

      // React Rules
      if (schema.rules?.functionalComponentsOnly && file.language === "javascript") {
        if (file.classes.length > 0 && file.rawStructure.jsxElements.length > 0) {
          penalty(12, "Class Component usage", `Class component found in ${file.filename}.`, "Convert class components to functional components using hooks.", 'soft');
        }
      }

      // Generic Rules
      if (schema.rules?.maxFunctionLines) {
        file.functions.forEach((fn) => {
          if (fn.lineCount > schema.rules.maxFunctionLines) {
            penalty(5, "Function Length", `Function "${fn.name}" in ${file.filename} exceeds ${schema.rules.maxFunctionLines} lines.`, `Break down "${fn.name}" into smaller, reusable pieces.`, 'soft');
          }
        });
      }
    });

    // 3. DNA Mutation Detection (Inconsistent patterns)
    this.detectMutations(dnaFiles, penalty);

    return results;
  }

  static detectMutations(dnaFiles, penalty) {
    if (dnaFiles.length < 3) return;

    // Detect naming convention drift
    const namingStyles = dnaFiles.flatMap(f => f.functions.map(fn => {
      if (fn.name === "Anonymous") return null;
      if (/^[a-z][a-zA-Z0-9]*$/.test(fn.name)) return "camelCase";
      if (/^[a-z_][a-z0-9_]*$/.test(fn.name)) return "snake_case";
      return "other";
    })).filter(Boolean);

    const counts = namingStyles.reduce((acc, style) => {
      acc[style] = (acc[style] || 0) + 1;
      return acc;
    }, {});

    const majorityStyle = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b, "camelCase");
    
    dnaFiles.forEach(file => {
      file.functions.forEach(fn => {
        if (fn.name === "Anonymous") return;
        const style = /^[a-z][a-zA-Z0-9]*$/.test(fn.name) ? "camelCase" : (/^[a-z_][a-z0-9_]*$/.test(fn.name) ? "snake_case" : "other");
        if (style !== majorityStyle && counts[majorityStyle] > namingStyles.length * 0.7) {
          penalty(2, "Naming Convention mutation", `Naming mutation: "${fn.name}" in ${file.filename} deviates from repo style (${majorityStyle}).`, `Adjust naming to match the rest of the project.`, 'soft');
        }
      });
    });
  }
}
