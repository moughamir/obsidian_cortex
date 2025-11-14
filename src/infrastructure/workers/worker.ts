// ============================================================================
// Worker Thread Script - Handles CPU-intensive tasks in separate threads
// ============================================================================

import { parentPort, workerData } from "worker_threads";
import * as fs from "fs/promises";
import * as path from "path";
import { createHash } from "crypto";

export enum WorkerTaskType {
  parse_file = "parse_file",
  analyze_symbols = "analyze_symbols",
  process_vault = "process_vault",
  generate_context = "generate_context",
}

export interface WorkerTask {
  id: string;
  type: WorkerTaskType;
  data: any;
  priority?: number;
}

export interface WorkerResult {
  taskId: string;
  success: boolean;
  result?: any;
  error?: string;
  executionTime: number;
}

export class WorkerProcessor {
  private workerId: number;

  constructor(workerId: number) {
    this.workerId = workerId;
    console.log(`Worker ${workerId} initialized`);
  }

  async processTask(task: WorkerTask): Promise<WorkerResult> {
    const startTime = Date.now();

    try {
      let result: any;

      switch (task.type) {
        case WorkerTaskType.parse_file:
          result = await this.parseFile(task.data);
          break;
        case WorkerTaskType.analyze_symbols:
          result = await this.analyzeSymbols(task.data);
          break;
        case WorkerTaskType.process_vault:
          result = await this.processVault(task.data);
          break;
        case WorkerTaskType.generate_context:
          result = await this.generateContext(task.data);
          break;
        default:
          throw new Error(`Unknown task type: ${task.type}`);
      }

      return {
        taskId: task.id,
        success: true,
        result,
        executionTime: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        executionTime: Date.now() - startTime,
      };
    }
  }

  private async parseFile(data: {
    filePath: string;
    content?: string;
  }): Promise<any> {
    const { filePath, content } = data;

    // Read file if content not provided
    const fileContent = content || (await fs.readFile(filePath, "utf-8"));
    const ext = path.extname(filePath);

    // Basic parsing logic - this would integrate with Tree-sitter in a real implementation
    const lines = fileContent.split("\n");
    const analysis = {
      filePath,
      extension: ext,
      lineCount: lines.length,
      characterCount: fileContent.length,
      hash: createHash("sha256").update(fileContent).digest("hex"),
      functions: this.extractFunctions(fileContent, ext),
      classes: this.extractClasses(fileContent, ext),
      imports: this.extractImports(fileContent, ext),
      complexity: this.calculateComplexity(fileContent),
      timestamp: Date.now(),
    };

    return analysis;
  }

  private async analyzeSymbols(data: {
    symbols: any[];
    filePath: string;
  }): Promise<any> {
    const { symbols, filePath } = data;

    const analysis = {
      filePath,
      symbolCount: symbols.length,
      symbolTypes: this.categorizeSymbols(symbols),
      dependencies: this.extractDependencies(symbols),
      complexity: this.calculateSymbolComplexity(symbols),
      timestamp: Date.now(),
    };

    return analysis;
  }

  private async processVault(data: {
    vaultPath: string;
    filePattern?: string;
  }): Promise<any> {
    const { vaultPath, filePattern = "**/*.md" } = data;

    // This would integrate with the vault manager for concurrent file processing
    const files = await this.findFiles(vaultPath, filePattern);
    const processedFiles = [];

    for (const file of files.slice(0, 10)) {
      // Limit for demo
      try {
        const content = await fs.readFile(file, "utf-8");
        const parsed = await this.parseFile({ filePath: file, content });
        processedFiles.push(parsed);
      } catch (error) {
        console.warn(`Failed to process file ${file}:`, error);
      }
    }

    return {
      vaultPath,
      totalFiles: files.length,
      processedFiles: processedFiles.length,
      files: processedFiles,
      timestamp: Date.now(),
    };
  }

  private async generateContext(data: {
    symbols: any[];
    notes: any[];
    filePath: string;
  }): Promise<any> {
    const { symbols, notes, filePath } = data;

    // Generate enhanced context using symbols and notes
    const context = {
      filePath,
      symbolContext: this.generateSymbolContext(symbols),
      noteContext: this.generateNoteContext(notes),
      semanticScore: this.calculateSemanticScore(symbols, notes),
      recommendations: this.generateRecommendations(symbols, notes),
      timestamp: Date.now(),
    };

    return context;
  }

  // Helper methods for parsing and analysis
  private extractFunctions(content: string, ext: string): string[] {
    const functions: string[] = [];

    switch (ext) {
      case ".ts":
      case ".js":
        const functionRegex =
          /(?:function\s+|const\s+\w+\s*=\s*(?:async\s+)?(?:\([^)]*\)\s*=>|\w+)|class\s+\w+.*?\{)/g;
        let match;
        while ((match = functionRegex.exec(content)) !== null) {
          functions.push(match[0]);
        }
        break;
      case ".py":
        const pythonFunctionRegex = /def\s+\w+\s*\([^)]*\):/g;
        let pyMatch;
        while ((pyMatch = pythonFunctionRegex.exec(content)) !== null) {
          functions.push(pyMatch[0]);
        }
        break;
    }

    return functions;
  }

  private extractClasses(content: string, ext: string): string[] {
    const classes: string[] = [];

    switch (ext) {
      case ".ts":
      case ".js":
        const classRegex =
          /class\s+\w+(?:\s+extends\s+\w+)?(?:\s+implements\s+[\w,\s]+)?\s*\{/g;
        let match;
        while ((match = classRegex.exec(content)) !== null) {
          classes.push(match[0]);
        }
        break;
      case ".py":
        const pythonClassRegex = /class\s+\w+(?:\([^)]*\))?:/g;
        let pyMatch;
        while ((pyMatch = pythonClassRegex.exec(content)) !== null) {
          classes.push(pyMatch[0]);
        }
        break;
    }

    return classes;
  }

  private extractImports(content: string, ext: string): string[] {
    const imports: string[] = [];

    switch (ext) {
      case ".ts":
      case ".js":
        const importRegex = /import\s+.*?from\s+['"][^'"]+['"];?/g;
        let match;
        while ((match = importRegex.exec(content)) !== null) {
          imports.push(match[0]);
        }
        break;
      case ".py":
        const pythonImportRegex =
          /(?:from\s+\w+(?:\.\w+)*\s+)?import\s+[\w,\s*]+/g;
        let pyMatch;
        while ((pyMatch = pythonImportRegex.exec(content)) !== null) {
          imports.push(pyMatch[0]);
        }
        break;
    }

    return imports;
  }

  private calculateComplexity(content: string): number {
    // Simple complexity calculation based on control structures
    const complexityPatterns = [
      /if\s*\(/g,
      /for\s*\(/g,
      /while\s*\(/g,
      /switch\s*\(/g,
      /catch\s*\(/g,
      /\?\s*.*?:/g, // ternary operators
    ];

    let complexity = 1; // Base complexity

    for (const pattern of complexityPatterns) {
      const matches = content.match(pattern);
      if (matches) {
        complexity += matches.length;
      }
    }

    return complexity;
  }

  private categorizeSymbols(symbols: any[]): Record<string, number> {
    const categories: Record<string, number> = {};

    for (const symbol of symbols) {
      const type = symbol.kind || symbol.type || "unknown";
      categories[type] = (categories[type] || 0) + 1;
    }

    return categories;
  }

  private extractDependencies(symbols: any[]): string[] {
    const dependencies = new Set<string>();

    for (const symbol of symbols) {
      if (symbol.detail && symbol.detail.includes("import")) {
        dependencies.add(symbol.name);
      }
    }

    return Array.from(dependencies);
  }

  private calculateSymbolComplexity(symbols: any[]): number {
    return (
      symbols.length + symbols.filter((s) => s.children?.length > 0).length * 2
    );
  }

  private generateSymbolContext(symbols: any[]): any {
    return {
      totalSymbols: symbols.length,
      publicSymbols: symbols.filter((s) => !s.name.startsWith("_")).length,
      privateSymbols: symbols.filter((s) => s.name.startsWith("_")).length,
      symbolTypes: this.categorizeSymbols(symbols),
    };
  }

  private generateNoteContext(notes: any[]): any {
    return {
      totalNotes: notes.length,
      relevantNotes: notes.slice(0, 5),
      noteTypes: notes.reduce((acc: Record<string, number>, note) => {
        const type = note.type || "general";
        acc[type] = (acc[type] || 0) + 1;
        return acc;
      }, {}),
    };
  }

  private calculateSemanticScore(symbols: any[], notes: any[]): number {
    const symbolScore = Math.min(symbols.length / 10, 1);
    const noteScore = Math.min(notes.length / 5, 1);
    return (symbolScore + noteScore) / 2;
  }

  private generateRecommendations(symbols: any[], notes: any[]): string[] {
    const recommendations: string[] = [];

    if (symbols.length > 20) {
      recommendations.push("Consider refactoring - high symbol count detected");
    }

    if (notes.length === 0) {
      recommendations.push("Add documentation notes for better context");
    }

    return recommendations;
  }

  private async findFiles(dirPath: string, pattern: string): Promise<string[]> {
    const files: string[] = [];

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          const subFiles = await this.findFiles(fullPath, pattern);
          files.push(...subFiles);
        } else if (entry.isFile() && this.matchesPattern(entry.name, pattern)) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      console.warn(`Failed to read directory ${dirPath}:`, error);
    }

    return files;
  }

  private matchesPattern(filename: string, pattern: string): boolean {
    // Simple pattern matching - in a real implementation, use a proper glob library
    if (pattern === "**/*.md") {
      return filename.endsWith(".md");
    }
    return filename.includes(pattern);
  }
}

// Worker main execution
if (parentPort) {
  const processor = new WorkerProcessor(workerData.workerId);

  parentPort.on("message", async (task: WorkerTask) => {
    try {
      const result = await processor.processTask(task);
      parentPort!.postMessage(result);
    } catch (error) {
      const errorResult: WorkerResult = {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        executionTime: 0,
      };
      parentPort!.postMessage(errorResult);
    }
  });

  // Handle worker shutdown
  process.on("SIGTERM", () => {
    console.log(`Worker ${workerData.workerId} shutting down...`);
    process.exit(0);
  });
}
