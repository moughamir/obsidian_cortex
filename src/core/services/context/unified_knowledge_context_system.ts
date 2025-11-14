// ============================================================================
// Unified Knowledge Context System - Replaces both legacy systems
// ============================================================================

import * as fs from "fs/promises";
import * as path from "path";
import { createHash } from "crypto";
import { 
  KnowledgeContext, 
  LSPSymbol, 
  ObsidianNote, 
  SyntaxAnalysis 
} from "../../core_types";
import { 
  KnowledgeContextStrategy, 
  KnowledgeContextConfig, 
  AnalysisLevel,
  DEFAULT_CONTEXT_CONFIG 
} from "./knowledge_context_strategy";
import { UnifiedDependencyExtractor } from "./dependency_extractor";
import { UnifiedSemanticAnalyzer } from "./semantic_analyzer";
import { MultiLanguageLSPManager } from "../../multi_lang_lsp_manager";
import { ObsidianVaultManager } from "../../obsidian_vault_manager";
import { TreeSitterParser } from "../../ts_parser";
import { TemplateEngine } from "../../template-engine";

export class UnifiedKnowledgeContextSystem implements KnowledgeContextStrategy {
  private dependencyExtractor: UnifiedDependencyExtractor;
  private semanticAnalyzer: UnifiedSemanticAnalyzer;
  private contextCache: Map<string, { hash: string; context: KnowledgeContext }> = new Map();
  private config: KnowledgeContextConfig;

  constructor(
    private lspManager: MultiLanguageLSPManager,
    private obsidianVault: ObsidianVaultManager,
    private treeSitterParser?: TreeSitterParser,
    config: Partial<KnowledgeContextConfig> = {}
  ) {
    this.config = { ...DEFAULT_CONTEXT_CONFIG, ...config };
    this.dependencyExtractor = new UnifiedDependencyExtractor();
    this.semanticAnalyzer = new UnifiedSemanticAnalyzer(this.config.analysisLevel);
  }

  async getContextForFile(filePath: string): Promise<KnowledgeContext> {
    try {
      // Check cache first if enabled
      if (this.config.enableCaching) {
        const cached = await this.getCachedContext(filePath);
        if (cached) {
          console.log(`Context cache hit for ${filePath}`);
          return cached;
        }
      }

      console.log(`Performing ${this.config.analysisLevel} analysis for ${filePath}`);

      // Get LSP symbols
      const lspSymbols = await this.getLSPSymbols(filePath);

      // Get syntax analysis if enabled
      let syntaxAnalysis: SyntaxAnalysis | undefined;
      if (this.config.enableSyntaxAnalysis && this.treeSitterParser) {
        try {
          const result = await this.treeSitterParser.parseFile(filePath);
          syntaxAnalysis = result || undefined;
        } catch (error) {
          console.warn(`Syntax analysis failed for ${filePath}:`, error);
        }
      }

      // Extract dependencies if enabled
      let dependencies: string[] = [];
      if (this.config.enableDependencyExtraction) {
        const languageId = this.getLanguageFromPath(filePath);
        dependencies = await this.dependencyExtractor.extractDependencies(filePath, undefined, languageId);
      }

      // Search for related notes
      const relatedNotes = await this.getRelatedNotes(filePath, lspSymbols, syntaxAnalysis);

      // Calculate semantic score
      const languageId = this.getLanguageFromPath(filePath);
      const semanticScore = this.semanticAnalyzer.calculateSemanticScore(
        lspSymbols,
        relatedNotes,
        languageId,
        syntaxAnalysis
      );

      // Build context
      const context: KnowledgeContext = {
        codeSymbols: lspSymbols,
        relatedNotes: relatedNotes.slice(0, this.config.maxRelatedNotes),
        dependencies,
        semanticScore,
        syntaxAnalysis,
        astPatterns: syntaxAnalysis?.patterns || [],
      };

      // Cache the result if enabled
      if (this.config.enableCaching) {
        await this.cacheContext(filePath, context);
      }

      console.log(`Analysis completed for ${filePath} (score: ${semanticScore.toFixed(3)})`);
      return context;

    } catch (error) {
      console.error(`Failed to get context for ${filePath}:`, error);
      return this.createEmptyContext();
    }
  }

  async generateKnowledgeNote(context: KnowledgeContext, filePath: string): Promise<string> {
    const fileName = path.basename(filePath);
    const languageId = this.getLanguageFromPath(filePath);

    const templateData = {
      fileName,
      language: languageId,
      symbols: context.codeSymbols
        .map((symbol: LSPSymbol) => `- **${symbol.name}** (${symbol.kind})`)
        .join("\n"),
      dependencies: context.dependencies.map((dep: string) => `- ${dep}`).join("\n"),
      relatedNotes: context.relatedNotes
        .map((note: ObsidianNote) => `- [[${note.path.replace(".md", "")}]]`)
        .join("\n"),
      semanticScore: (context.semanticScore * 100).toFixed(1),
      complexity: context.syntaxAnalysis?.complexity || 0,
      patterns: context.astPatterns?.join(", ") || "None detected",
      recommendations: this.semanticAnalyzer.generateRecommendations(context),
      analysisLevel: this.config.analysisLevel,
      timestamp: new Date().toISOString(),
    };

    // Choose template based on analysis level
    const templateName = this.config.analysisLevel === AnalysisLevel.BASIC 
      ? "basic-knowledge-note.template.md"
      : "knowledge-note.template.md";

    const templatePath = path.join(__dirname, "../../templates", templateName);
    const content = await TemplateEngine.processTemplate(templatePath, templateData);

    const noteId = this.generateNoteId(filePath, content);
    const notePath = await this.obsidianVault.createNote(noteId, content, [
      "code-analysis",
      "auto-generated",
      languageId,
      this.config.analysisLevel,
    ]);

    return notePath;
  }

  clearCache(): void {
    this.contextCache.clear();
    console.log("Knowledge context cache cleared");
  }

  getCacheStats(): any {
    return {
      size: this.contextCache.size,
      maxSize: this.config.cacheOptions?.maxSize || 0,
      entries: Array.from(this.contextCache.keys()),
      config: this.config,
    };
  }

  // Configuration management
  updateConfig(newConfig: Partial<KnowledgeContextConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.semanticAnalyzer = new UnifiedSemanticAnalyzer(this.config.analysisLevel);
    
    // Clear cache if analysis level changed
    if (newConfig.analysisLevel) {
      this.clearCache();
    }
  }

  getConfig(): KnowledgeContextConfig {
    return { ...this.config };
  }

  // Private helper methods
  private async getCachedContext(filePath: string): Promise<KnowledgeContext | null> {
    try {
      const source = await fs.readFile(filePath, "utf-8");
      const contentHash = createHash("sha256").update(source).digest("hex");
      
      const cached = this.contextCache.get(filePath);
      if (cached && cached.hash === contentHash) {
        return cached.context;
      }
      
      return null;
    } catch {
      return null;
    }
  }

  private async cacheContext(filePath: string, context: KnowledgeContext): Promise<void> {
    try {
      const source = await fs.readFile(filePath, "utf-8");
      const contentHash = createHash("sha256").update(source).digest("hex");
      
      this.contextCache.set(filePath, { hash: contentHash, context });
      
      // Implement LRU eviction if cache is too large
      const maxSize = this.config.cacheOptions?.maxSize || 1000;
      if (this.contextCache.size > maxSize) {
        const firstKey = this.contextCache.keys().next().value;
        if (firstKey) {
          this.contextCache.delete(firstKey);
        }
      }
    } catch (error) {
      console.warn(`Failed to cache context for ${filePath}:`, error);
    }
  }

  private async getLSPSymbols(filePath: string): Promise<LSPSymbol[]> {
    try {
      return await this.lspManager.getSymbols(filePath);
    } catch (error) {
      console.warn(`LSP symbol extraction failed for ${filePath}:`, error);
      return [];
    }
  }

  private async getRelatedNotes(
    filePath: string, 
    symbols: LSPSymbol[], 
    syntaxAnalysis?: SyntaxAnalysis
  ): Promise<ObsidianNote[]> {
    try {
      const fileName = path.basename(filePath, path.extname(filePath));
      const languageId = this.getLanguageFromPath(filePath);
      const symbolNames = symbols.map((s) => s.name);
      const astPatterns = syntaxAnalysis?.patterns || [];
      
      const searchTerms = [
        fileName,
        languageId,
        ...symbolNames,
        ...astPatterns,
      ].filter(Boolean);
      
      const searchQuery = searchTerms.join(" ");
      const tags = [
        ...(languageId !== 'unknown' ? [languageId] : []),
        "code",
        "patterns",
      ];

      return await this.obsidianVault.searchNotes(searchQuery, tags);
    } catch (error) {
      console.warn(`Failed to get related notes for ${filePath}:`, error);
      return [];
    }
  }

  private getLanguageFromPath(filePath: string): string {
    const ext = path.extname(filePath);
    // This should use the same logic as the dependency extractor
    return this.dependencyExtractor['getLanguageFromPath']?.(filePath) || 'unknown';
  }

  private generateNoteId(filePath: string, content: string): string {
    const fileName = path.basename(filePath, path.extname(filePath));
    const pathHash = createHash("sha256")
      .update(filePath)
      .digest("hex")
      .substring(0, 8);
    const contentHash = createHash("sha256")
      .update(content)
      .digest("hex")
      .substring(0, 8);
    
    return `analysis-${this.config.analysisLevel}-${fileName}-${pathHash}-${contentHash}`;
  }

  private createEmptyContext(): KnowledgeContext {
    return {
      codeSymbols: [],
      relatedNotes: [],
      dependencies: [],
      semanticScore: 0,
      astPatterns: [],
    };
  }
}
