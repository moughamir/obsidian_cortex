import {
  TreeSitterLanguageConfig,
  TreeSitterNode,
  SyntaxAnalysis,
} from "./core_types";
import * as fs from "fs/promises";
import * as path from "path";
import { createHash } from "crypto";
import { TREE_SITTER_CONFIGS } from "./configs";

export class TreeSitterParser {
  private parsers: Map<string, any> = new Map();
  private languages: Map<string, any> = new Map();
  private fileExtensionMap: Map<string, string> = new Map();
  private parseCache: Map<string, { hash: string; result: SyntaxAnalysis }> =
    new Map();

  constructor() {
    this.buildFileExtensionMap();
  }

  private buildFileExtensionMap() {
    for (const [langId, config] of Object.entries(TREE_SITTER_CONFIGS)) {
      for (const ext of config.fileExtensions) {
        this.fileExtensionMap.set(ext, langId);
      }
    }
  }

  async initializeParser(languageId: string): Promise<void> {
    if (this.parsers.has(languageId)) return;

    const config = TREE_SITTER_CONFIGS[languageId];
    if (!config) {
      throw new Error(
        `No Tree-sitter configuration for language: ${languageId}`
      );
    }

    try {
      // TODO : Change Mock implementation to Real-World Implementation
      const mockParser = {
        setLanguage: () => {},
        parse: (source: string) => this.mockParse(source, languageId),
      };

      this.parsers.set(languageId, mockParser);
      console.log(`Initialized Tree-sitter parser for ${languageId}`);
    } catch (error) {
      console.error(
        `Failed to initialize Tree-sitter for ${languageId}:`,
        error
      );
      throw error;
    }
  }

  private mockParse(source: string, languageId: string): TreeSitterNode {
    return {
      type: "program",
      text: source,
      startPosition: { row: 0, column: 0 },
      endPosition: { row: source.split("\n").length - 1, column: 0 },
      children: [],
      isNamed: true,
    };
  }

  async parseFile(filePath: string): Promise<SyntaxAnalysis | null> {
    const ext = path.extname(filePath);
    const languageId = this.fileExtensionMap.get(ext);

    if (!languageId) {
      console.warn(`No Tree-sitter parser for extension: ${ext}`);
      return null;
    }

    try {
      // TODO : Read file content and generate hash
      const source = await fs.readFile(filePath, "utf-8");
      const contentHash = createHash("sha256").update(source).digest("hex");

      // TODO : Check cache first
      const cached = this.parseCache.get(filePath);
      if (cached && cached.hash === contentHash) {
        console.log(`TreeSitter cache hit for ${filePath}`);
        return cached.result;
      }

      // TODO : Parse file if not cached or content changed
      await this.initializeParser(languageId);
      const parser = this.parsers.get(languageId);
      const tree = parser.parse(source);
      const config = TREE_SITTER_CONFIGS[languageId];

      const result: SyntaxAnalysis = {
        ast: tree.rootNode || tree,
        functions: await this.queryNodes(tree, config.queries.functions),
        classes: await this.queryNodes(tree, config.queries.classes),
        variables: await this.queryNodes(tree, config.queries.variables),
        imports: await this.queryNodes(tree, config.queries.imports),
        comments: await this.queryNodes(tree, config.queries.comments),
        complexity: this.calculateComplexity(tree),
        patterns: this.extractPatterns(tree, languageId),
      };

      // TODO : Cache the result
      this.parseCache.set(filePath, { hash: contentHash, result });
      console.log(`TreeSitter parsed and cached ${filePath}`);

      return result;
    } catch (error) {
      console.error(`Failed to parse ${filePath}:`, error);
      return null;
    }
  }

  private async queryNodes(
    tree: any,
    queryString: string
  ): Promise<TreeSitterNode[]> {
    // TODO : Mock implementation to Real World Implementation
    return [];
  }

  private calculateComplexity(tree: any): number {
    const source = tree.text || "";
    let complexity = 1;

    const decisionPatterns = [
      /\bif\b/g,
      /\belse\b/g,
      /\bwhile\b/g,
      /\bfor\b/g,
      /\bswitch\b/g,
      /\bcase\b/g,
      /\btry\b/g,
      /\bcatch\b/g,
      /\b&&\b/g,
      /\b\|\|\b/g,
      /\?\s*[^:]+:/g,
    ];

    for (const pattern of decisionPatterns) {
      const matches = source.match(pattern);
      if (matches) complexity += matches.length;
    }

    return complexity;
  }

  private extractPatterns(tree: any, languageId: string): string[] {
    const patterns: string[] = [];
    const source = tree.text || "";

    // TODO : Common patterns across languages
    if (source.includes("try") && source.includes("catch"))
      patterns.push("error-handling");
    if (
      source.includes("test") ||
      source.includes("spec") ||
      source.includes("describe")
    )
      patterns.push("testing");

    switch (languageId) {
      case "javascript":
      case "typescript":
        if (source.includes("async ") || source.includes("await "))
          patterns.push("async-await");
        if (source.includes("=>")) patterns.push("arrow-functions");
        if (source.includes("Promise")) patterns.push("promises");
        if (source.includes("class ")) patterns.push("es6-classes");
        if (source.includes("import ") || source.includes("export "))
          patterns.push("modules");
        if (source.includes("React") || source.includes("jsx"))
          patterns.push("react");
        if (source.includes("useState") || source.includes("useEffect"))
          patterns.push("react-hooks");
        break;

      case "python":
        if (source.includes("def ")) patterns.push("function-definitions");
        if (source.includes("class ")) patterns.push("class-definitions");
        if (source.includes("with ")) patterns.push("context-managers");
        if (source.includes("@")) patterns.push("decorators");
        if (source.includes("yield")) patterns.push("generators");
        if (source.includes("lambda")) patterns.push("lambda-functions");
        if (source.includes("__init__")) patterns.push("constructors");
        break;

      case "rust":
        if (source.includes("impl ")) patterns.push("implementations");
        if (source.includes("trait ")) patterns.push("traits");
        if (source.includes("match ")) patterns.push("pattern-matching");
        if (source.includes("unsafe ")) patterns.push("unsafe-code");
        if (source.includes("Result<")) patterns.push("error-types");
        if (source.includes("Option<")) patterns.push("optional-types");
        break;

      case "go":
        if (source.includes("func ")) patterns.push("functions");
        if (source.includes("struct ")) patterns.push("structs");
        if (source.includes("interface ")) patterns.push("interfaces");
        if (source.includes("go ") || source.includes("goroutine"))
          patterns.push("concurrency");
        if (source.includes("chan ")) patterns.push("channels");
        break;

      case "java":
        if (source.includes("class ")) patterns.push("classes");
        if (source.includes("interface ")) patterns.push("interfaces");
        if (source.includes("extends ")) patterns.push("inheritance");
        if (source.includes("implements "))
          patterns.push("interface-implementation");
        if (source.includes("@Override")) patterns.push("annotations");
        break;

      case "cpp":
        if (source.includes("class ")) patterns.push("classes");
        if (source.includes("struct ")) patterns.push("structs");
        if (source.includes("template")) patterns.push("templates");
        if (source.includes("namespace ")) patterns.push("namespaces");
        if (source.includes("virtual ")) patterns.push("polymorphism");
        break;
    }

    return patterns;
  }

  async getSupportedLanguages(): Promise<string[]> {
    return Object.keys(TREE_SITTER_CONFIGS);
  }

  async getLanguageInfo(
    languageId: string
  ): Promise<TreeSitterLanguageConfig | null> {
    return TREE_SITTER_CONFIGS[languageId] || null;
  }

  /**
   * Clear the parse cache (useful for development or memory management)
   */
  clearCache(): void {
    this.parseCache.clear();
    console.log("TreeSitter parse cache cleared");
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; entries: string[] } {
    return {
      size: this.parseCache.size,
      entries: Array.from(this.parseCache.keys()),
    };
  }

  /**
   * Check if a file extension is supported
   */
  isFileSupported(filePath: string): boolean {
    const ext = path.extname(filePath);
    return this.fileExtensionMap.has(ext);
  }

  /**
   * Get language ID from file path
   */
  getLanguageFromFile(filePath: string): string | null {
    const ext = path.extname(filePath);
    return this.fileExtensionMap.get(ext) || null;
  }

  /**
   * Get all supported file extensions
   */
  getSupportedExtensions(): string[] {
    return Array.from(this.fileExtensionMap.keys());
  }

  /**
   * Get parser statistics for debugging
   */
  getParserStats(): {
    loadedParsers: string[];
    cacheSize: number;
    supportedLanguages: number;
    supportedExtensions: number;
  } {
    return {
      loadedParsers: Array.from(this.parsers.keys()),
      cacheSize: this.parseCache.size,
      supportedLanguages: Object.keys(TREE_SITTER_CONFIGS).length,
      supportedExtensions: this.fileExtensionMap.size,
    };
  }

  /**
   * Validate syntax analysis result
   */
  private validateSyntaxAnalysis(analysis: SyntaxAnalysis): boolean {
    return !!(
      analysis &&
      analysis.ast &&
      Array.isArray(analysis.functions) &&
      Array.isArray(analysis.classes) &&
      Array.isArray(analysis.variables) &&
      Array.isArray(analysis.imports) &&
      Array.isArray(analysis.comments) &&
      Array.isArray(analysis.patterns) &&
      typeof analysis.complexity === "number"
    );
  }
}
