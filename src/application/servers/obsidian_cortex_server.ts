import * as path from "path";

import { KnowledgeContext, CortexMessage } from "../../core/domain/types";
import { UnifiedKnowledgeContextSystem } from "../../core/services/context/unified_knowledge_context_system";
import { AnalysisLevel } from "../../core/services/context/knowledge_context_strategy";
import { CortexServer } from "./cortex_server";
import { LanguageManager } from "../../core/services/managers/language_manager_interface";
import { LanguageManagerFactoryImpl } from "../../core/services/managers/language_manager_factory";
import { getThreadPool, shutdownThreadPool } from "../../infrastructure/workers/thread_pool_manager";
import { getCache, destroyAllCaches } from "../../infrastructure/cache/thread_safe_cache";
import { ObsidianVaultManager } from "../../infrastructure/obsidian/obsidian_vault_manager";

import { TreeSitterParser } from "../../infrastructure/parsers/ts_parser";
import { LANGUAGE_SERVER_CONFIGS } from "../../infrastructure/lsp/language_server_config";

export class ObsidianCortexServer {
  private cortexServer: CortexServer;
  private languageManager: LanguageManager;
  private treeSitterParser: TreeSitterParser;
  private vaultManager: ObsidianVaultManager;
  private knowledgeContextSystem: UnifiedKnowledgeContextSystem;
  private threadPool = getThreadPool();
  private enableMultiThreading: boolean;

  constructor(
    vaultPath: string,
    port: number = 3000,
    languageFocus?: string,
    enableMultiThreading: boolean = true
  ) {
    this.enableMultiThreading = enableMultiThreading;

    // Create LSP manager using factory
    if (enableMultiThreading) {
      this.languageManager = LanguageManagerFactoryImpl.createConcurrent({
        maxConcurrency: 4,
        enableCaching: true,
        cacheOptions: { maxSize: 1000, defaultTTL: 300000 }, // 5 minutes TTL
        enableLogging: true,
      });
    } else {
      this.languageManager = LanguageManagerFactoryImpl.createStandard({
        enableCaching: true,
        cacheSize: 1000,
        enableLogging: true,
      });
    }

    this.cortexServer = new CortexServer(this.languageManager);
    this.treeSitterParser = new TreeSitterParser();
    this.vaultManager = new ObsidianVaultManager(vaultPath);
    this.knowledgeContextSystem = new UnifiedKnowledgeContextSystem(
      this.languageManager,
      this.vaultManager,
      this.treeSitterParser,
      {
        analysisLevel: languageFocus ? AnalysisLevel.ENHANCED : AnalysisLevel.FULL,
        enableCaching: true,
        enableSyntaxAnalysis: true,
        enableDependencyExtraction: true,
        maxRelatedNotes: 5
      }
    );
  }

  async initialize() {
    // Initialize all managers
    await this.languageManager.initialize();
    await this.vaultManager.initialize();
    this.registerTools();

    console.log("ObsidianCortex server initialized");

    // Get available languages from LSP manager
    const lspLanguages = this.languageManager.getAvailableLanguages();
    console.log("LSP Languages:", lspLanguages);
    console.log("LSP Manager Capabilities:", this.languageManager.getCapabilities());

    console.log(
      "Tree-sitter Languages:",
      await this.treeSitterParser.getSupportedLanguages()
    );
    console.log("Multi-threading enabled:", this.enableMultiThreading);
    if (this.enableMultiThreading) {
      console.log("Thread pool status:", this.threadPool.getStatus());
    }
  }

  private registerTools() {
    this.cortexServer.registerLanguageServerTools();
    this.cortexServer.registerTool(
      "analyze_code_enhanced",
      async (filePath: string) => {
        try {
          const context = await this.knowledgeContextSystem.getContextForFile(
            filePath
          );
          return {
            success: true,
            context,
            timestamp: new Date().toISOString(),
            multiThreaded: this.enableMultiThreading,
          };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      },
      {
        description: "Enhanced code analysis using both LSP and Tree-sitter",
        inputSchema: {
          type: "object",
          properties: {
            filePath: {
              type: "string",
              description: "Path to the code file to analyze",
            },
          },
          required: ["filePath"],
        },
      }
    );

    this.cortexServer.registerTool(
      "parse_syntax",
      async (args: any) => {
        const syntaxAnalysis = await this.treeSitterParser.parseFile(
          args.filePath
        );
        if (!syntaxAnalysis) {
          return { error: "Unable to parse file with Tree-sitter" };
        }

        return {
          ast: {
            type: syntaxAnalysis.ast.type,
            childrenCount: syntaxAnalysis.ast.children.length,
          },
          functions: syntaxAnalysis.functions.map((f) => ({
            type: f.type,
            text: f.text
              ? f.text.substring(0, 100) + (f.text.length > 100 ? "..." : "")
              : "",
            position: f.startPosition,
          })),
          classes: syntaxAnalysis.classes.map((c) => ({
            type: c.type,
            text: c.text
              ? c.text.substring(0, 100) + (c.text.length > 100 ? "..." : "")
              : "",
            position: c.startPosition,
          })),
          complexity: syntaxAnalysis.complexity,
          patterns: syntaxAnalysis.patterns,
        };
      },
      {
        description: "Parse file structure using Tree-sitter",
        inputSchema: {
          type: "object",
          properties: {
            filePath: {
              type: "string",
              description: "Path to the code file to parse",
            },
          },
          required: ["filePath"],
        },
      }
    );

    this.cortexServer.registerTool(
      "search_code_patterns",
      async (args: any) => {
        const { pattern, languages = [] } = args;
        const results = [];

        const searchTags = [...languages, "code", "patterns"];
        const notes = await this.vaultManager.searchNotes(pattern, searchTags);

        for (const note of notes.slice(0, 10)) {
          const codeReferences = this.extractCodeReferences(note.content);
          results.push({
            note: {
              title: note.path,
              tags: note.tags,
              excerpt: note.content.substring(0, 300) + "...",
            },
            codeReferences,
          });
        }

        return { results, totalFound: notes.length };
      },
      {
        description:
          "Search for specific code patterns across the knowledge base",
        inputSchema: {
          type: "object",
          properties: {
            pattern: {
              type: "string",
              description: "Code pattern to search for",
            },
            languages: {
              type: "array",
              items: { type: "string" },
              description: "Filter by programming languages",
            },
          },
          required: ["pattern"],
        },
      }
    );

    this.cortexServer.registerTool(
      "create_enhanced_knowledge_note",
      async (args: any) => {
        const context = await this.knowledgeContextSystem.getContextForFile(
          args.filePath
        );
        const notePath =
          await this.knowledgeContextSystem.generateKnowledgeNote(
            context,
            args.filePath
          );
        return {
          notePath,
          context: {
            semanticScore: context.semanticScore,
            syntaxComplexity: context.syntaxAnalysis?.complexity,
            patternsFound: context.astPatterns,
            qualityMetrics: this.calculateQualityMetrics(context),
          },
        };
      },
      {
        description:
          "Create comprehensive knowledge base note using LSP + Tree-sitter analysis",
        inputSchema: {
          type: "object",
          properties: {
            filePath: { type: "string", description: "Path to the code file" },
          },
          required: ["filePath"],
        },
      }
    );

    this.cortexServer.registerTool(
      "suggest_refactoring",
      async (args: any) => {
        const context = await this.knowledgeContextSystem.getContextForFile(
          args.filePath
        );
        const suggestions = this.generateRefactoringSuggestions(
          context,
          args.filePath
        );

        return {
          filePath: args.filePath,
          currentMetrics: {
            complexity: context.syntaxAnalysis?.complexity || 0,
            semanticScore: context.semanticScore,
            documentationCoverage: this.calculateDocumentationCoverage(context),
          },
          suggestions,
        };
      },
      {
        description: "Generate refactoring suggestions based on code analysis",
        inputSchema: {
          type: "object",
          properties: {
            filePath: { type: "string", description: "Path to the code file" },
          },
          required: ["filePath"],
        },
      }
    );

    this.cortexServer.registerTool(
      "search_knowledge",
      async (args: any) => {
        const notes = await this.vaultManager.searchNotes(
          args.query,
          args.tags
        );
        return notes.map((note) => ({
          path: note.path,
          title: path.basename(note.path, ".md"),
          tags: note.tags,
          excerpt: note.content.substring(0, 300) + "...",
          lastModified: note.lastModified,
        }));
      },
      {
        description: "Search the Obsidian knowledge base",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string", description: "Search query" },
            tags: {
              type: "array",
              items: { type: "string" },
              description: "Filter by tags",
            },
          },
          required: ["query"],
        },
      }
    );

    this.cortexServer.registerTool(
      "get_related_notes",
      async (args: any) => {
        const related = await this.vaultManager.getRelatedNotes(
          args.notePath,
          args.maxResults || 10
        );
        return related.map((note) => ({
          path: note.path,
          title: path.basename(note.path, ".md"),
          tags: note.tags,
          excerpt: note.content.substring(0, 200) + "...",
        }));
      },
      {
        description: "Find notes related to a specific note",
        inputSchema: {
          type: "object",
          properties: {
            notePath: { type: "string", description: "Path to the note" },
            maxResults: {
              type: "number",
              description: "Maximum number of results",
            },
          },
          required: ["notePath"],
        },
      }
    );

    this.cortexServer.registerTool(
      "get_parser_info",
      async (query: string) => {
        const supportedLanguages = this.languageManager.getAvailableLanguages();
        const treeSitterLanguages =
          await this.treeSitterParser.getSupportedLanguages();

        const languageInfo: Record<string, any> = {};
        const allLanguages = [
          ...new Set([...supportedLanguages, ...treeSitterLanguages]),
        ];

        for (const lang of allLanguages) {
          languageInfo[lang] = {
            lspSupported: supportedLanguages.includes(lang),
            treeSitterSupported: treeSitterLanguages.includes(lang),
            lspConfig: supportedLanguages.includes(lang)
              ? LANGUAGE_SERVER_CONFIGS[lang]
              : null,
            treeSitterConfig: treeSitterLanguages.includes(lang)
              ? await this.treeSitterParser.getLanguageInfo(lang)
              : null,
          };
        }

        return {
          summary: {
            totalLanguages: allLanguages.length,
            lspOnly: supportedLanguages.filter(
              (l) => !treeSitterLanguages.includes(l)
            ),
            treeSitterOnly: treeSitterLanguages.filter(
              (l: string) => !supportedLanguages.includes(l)
            ),
            bothSupported: supportedLanguages.filter((l: string) =>
              treeSitterLanguages.includes(l)
            ),
          },
          languages: languageInfo,
          multiThreading: {
            enabled: this.enableMultiThreading,
            threadPoolStatus: this.enableMultiThreading
              ? this.threadPool.getStatus()
              : null,
            performanceMetrics: this.enableMultiThreading
              ? this.languageManager.getPerformanceMetrics()
              : null,
          },
        };
      },
      {
        description:
          "Get information about supported LSP and Tree-sitter parsers",
        inputSchema: {
          type: "object",
          properties: {},
          required: [],
        },
      }
    );
  }

  private calculateQualityMetrics(context: KnowledgeContext) {
    const metrics = {
      codeQuality: 0,
      documentationQuality: 0,
      structuralQuality: 0,
      knowledgeIntegration: 0,
    };

    if (context.syntaxAnalysis) {
      const complexityScore = Math.max(
        0,
        1 - context.syntaxAnalysis.complexity / 30
      );
      const patternScore = Math.min((context.astPatterns?.length || 0) / 5, 1);
      metrics.codeQuality = (complexityScore + patternScore) / 2;
    }

    metrics.documentationQuality = this.calculateDocumentationCoverage(context);

    if (context.syntaxAnalysis) {
      const functionsCount = context.syntaxAnalysis.functions.length;
      const classesCount = context.syntaxAnalysis.classes.length;
      const structureScore = Math.min(
        (functionsCount + classesCount * 2) / 20,
        1
      );
      metrics.structuralQuality = structureScore;
    }

    const notesScore = Math.min(context.relatedNotes.length / 5, 1);
    const dependencyScore = Math.min(context.dependencies.length / 10, 0.5);
    metrics.knowledgeIntegration = notesScore + dependencyScore;

    return metrics;
  }

  private calculateDocumentationCoverage(context: KnowledgeContext): number {
    if (!context.syntaxAnalysis) return 0;

    const totalFunctions = context.syntaxAnalysis.functions.length;
    const totalComments = context.syntaxAnalysis.comments.length;

    if (totalFunctions === 0) return 1; // No functions = perfect coverage
    return Math.min(totalComments / totalFunctions, 1);
  }

  private generateRefactoringSuggestions(
    context: KnowledgeContext,
    filePath: string
  ): any[] {
    const suggestions = [];
    const { syntaxAnalysis, codeSymbols, relatedNotes } = context;

    if (syntaxAnalysis) {
      if (syntaxAnalysis.complexity > 20) {
        suggestions.push({
          type: "complexity",
          priority: "high",
          title: "Reduce Cyclomatic Complexity",
          description: `Current complexity is ${syntaxAnalysis.complexity}. Consider breaking down large functions.`,
          impact: "maintainability",
        });
      }

      const docCoverage = this.calculateDocumentationCoverage(context);
      if (docCoverage < 0.6) {
        suggestions.push({
          type: "documentation",
          priority: "medium",
          title: "Improve Documentation Coverage",
          description: `Only ${(docCoverage * 100).toFixed(
            1
          )}% of functions have documentation.`,
          impact: "maintainability",
        });
      }

      if (
        syntaxAnalysis.functions.length > 15 &&
        syntaxAnalysis.classes.length === 0
      ) {
        suggestions.push({
          type: "structure",
          priority: "medium",
          title: "Consider Object-Oriented Refactoring",
          description:
            "Many functions detected. Consider grouping related functions into classes.",
          impact: "organization",
        });
      }

      if (
        syntaxAnalysis.patterns.includes("async-await") &&
        !syntaxAnalysis.patterns.includes("error-handling")
      ) {
        suggestions.push({
          type: "error-handling",
          priority: "high",
          title: "Add Error Handling for Async Code",
          description:
            "Async/await patterns detected without proper error handling.",
          impact: "reliability",
        });
      }
    }

    if (relatedNotes.length === 0) {
      suggestions.push({
        type: "knowledge",
        priority: "low",
        title: "Create Documentation",
        description:
          "No related documentation found. Consider creating knowledge base entries.",
        impact: "knowledge-sharing",
      });
    }

    return suggestions;
  }

  private extractCodeReferences(content: string): string[] {
    const patterns = [
      /`([^`]+\.[a-zA-Z0-9]+)`/g,
      /\[\[([^\]]+\.(js|ts|py|rs|go|java|cpp|c|h|php|rb))\]\]/g,
      /```[a-zA-Z]*\n[\s\S]*?```/g,
    ];

    const references: string[] = [];
    for (const pattern of patterns) {
      const matches = content.match(pattern);
      if (matches) {
        references.push(...matches);
      }
    }

    return [...new Set(references)];
  }

  async handleMessage(message: CortexMessage): Promise<CortexMessage> {
    return this.cortexServer.handleRequest(message);
  }

  async start(port: number = 3000) {
    console.log(
      `MCP-LSP-Tree-sitter-Obsidian server would start on port ${port}`
    );
    console.log("Available tools:", this.cortexServer.getAvailableTools());
  }
}
