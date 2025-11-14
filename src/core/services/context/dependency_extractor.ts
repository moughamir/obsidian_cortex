// ============================================================================
// Unified Dependency Extractor - Consolidated from both context systems
// ============================================================================

import * as fs from "fs/promises";
import { DependencyExtractor } from "./knowledge_context_strategy";
import { TREE_SITTER_CONFIGS } from "../../configs";

export class UnifiedDependencyExtractor implements DependencyExtractor {
  private languageExtensionMap: Map<string, string> = new Map();

  constructor() {
    this.buildLanguageExtensionMap();
  }

  private buildLanguageExtensionMap(): void {
    for (const [langId, config] of Object.entries(TREE_SITTER_CONFIGS)) {
      for (const ext of config.fileExtensions) {
        this.languageExtensionMap.set(ext, langId);
      }
    }
  }

  async extractDependencies(filePath: string, content?: string, languageId?: string): Promise<string[]> {
    try {
      const fileContent = content || await fs.readFile(filePath, "utf-8");
      const detectedLanguage = languageId || this.getLanguageFromPath(filePath);
      
      return this.extractLanguageSpecificDependencies(fileContent, detectedLanguage);
    } catch (error) {
      console.error(`Failed to extract dependencies from ${filePath}:`, error);
      return [];
    }
  }

  private getLanguageFromPath(filePath: string): string {
    const ext = filePath.substring(filePath.lastIndexOf('.'));
    return this.languageExtensionMap.get(ext) || 'unknown';
  }

  private extractLanguageSpecificDependencies(content: string, languageId: string): string[] {
    const dependencies: string[] = [];

    switch (languageId) {
      case 'typescript':
      case 'javascript':
        dependencies.push(...this.extractJSImports(content));
        break;
      case 'python':
        dependencies.push(...this.extractPythonImports(content));
        break;
      case 'rust':
        dependencies.push(...this.extractRustDependencies(content));
        break;
      case 'go':
        dependencies.push(...this.extractGoImports(content));
        break;
      case 'java':
        dependencies.push(...this.extractJavaImports(content));
        break;
      case 'cpp':
      case 'c':
        dependencies.push(...this.extractCppIncludes(content));
        break;
      case 'csharp':
        dependencies.push(...this.extractCSharpUsings(content));
        break;
      case 'ruby':
        dependencies.push(...this.extractRubyRequires(content));
        break;
      case 'php':
        dependencies.push(...this.extractPhpIncludes(content));
        break;
      default:
        dependencies.push(...this.extractGenericImports(content));
    }

    // Filter out relative imports and duplicates
    return [...new Set(dependencies.filter(dep => dep && !dep.startsWith('.')))];
  }

  private extractJSImports(content: string): string[] {
    const patterns = [
      /import.*from\s+['"]([^'"]+)['"]/g,
      /require\(['"]([^'"]+)['"]\)/g,
      /import\(['"]([^'"]+)['"]\)/g,
      /import\s+['"]([^'"]+)['"]/g, // Side-effect imports
    ];

    return this.extractWithPatterns(content, patterns);
  }

  private extractPythonImports(content: string): string[] {
    const patterns = [
      /from\s+(\S+)\s+import/g,
      /import\s+(\S+)/g,
    ];

    return this.extractWithPatterns(content, patterns);
  }

  private extractRustDependencies(content: string): string[] {
    const patterns = [
      /use\s+([^:;\s]+)/g,
      /extern\s+crate\s+(\w+)/g,
    ];

    return this.extractWithPatterns(content, patterns);
  }

  private extractGoImports(content: string): string[] {
    // Handle both single imports and import blocks
    const importBlock = content.match(/import\s*\(\s*([\s\S]*?)\s*\)/);
    const dependencies: string[] = [];

    if (importBlock) {
      const imports = importBlock[1].match(/"([^"]+)"/g) || [];
      dependencies.push(...imports.map(imp => imp.slice(1, -1)));
    }

    // Handle single line imports
    const singleImports = content.match(/import\s+"([^"]+)"/g) || [];
    dependencies.push(...singleImports.map(imp => {
      const match = imp.match(/"([^"]+)"/);
      return match ? match[1] : '';
    }).filter(Boolean));

    return dependencies;
  }

  private extractJavaImports(content: string): string[] {
    const patterns = [
      /import\s+([\w.]+)/g,
      /import\s+static\s+([\w.]+)/g,
    ];

    return this.extractWithPatterns(content, patterns);
  }

  private extractCppIncludes(content: string): string[] {
    const patterns = [
      /#include\s+[<"]([^>"]+)[>"]/g,
    ];

    return this.extractWithPatterns(content, patterns);
  }

  private extractCSharpUsings(content: string): string[] {
    const patterns = [
      /using\s+([\w.]+)/g,
      /using\s+static\s+([\w.]+)/g,
    ];

    return this.extractWithPatterns(content, patterns);
  }

  private extractRubyRequires(content: string): string[] {
    const patterns = [
      /require\s+['"]([^'"]+)['"]/g,
      /require_relative\s+['"]([^'"]+)['"]/g,
    ];

    return this.extractWithPatterns(content, patterns);
  }

  private extractPhpIncludes(content: string): string[] {
    const patterns = [
      /(?:include|require)(?:_once)?\s+['"]([^'"]+)['"]/g,
      /use\s+([\w\\]+)/g,
    ];

    return this.extractWithPatterns(content, patterns);
  }

  private extractGenericImports(content: string): string[] {
    // Fallback patterns for unknown languages
    const patterns = [
      /import.*['"]([^'"]+)['"]/g,
      /require.*['"]([^'"]+)['"]/g,
      /include.*['"]([^'"]+)['"]/g,
      /using\s+([\w.]+)/g,
    ];

    return this.extractWithPatterns(content, patterns);
  }

  private extractWithPatterns(content: string, patterns: RegExp[]): string[] {
    const results: string[] = [];

    for (const pattern of patterns) {
      const matches = content.matchAll(pattern);
      for (const match of matches) {
        if (match[1]) {
          results.push(match[1]);
        }
      }
    }

    return results;
  }
}
