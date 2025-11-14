import { describe, it, expect, beforeEach, vi } from "vitest";
import { UnifiedKnowledgeContextSystem } from "../src/core/services/context/unified_knowledge_context_system";
import { LanguageManager } from "../src/core/services/managers/language_manager_interface";
import { ObsidianVaultManager } from "../src/infrastructure/obsidian/obsidian_vault_manager";
import { TreeSitterParser } from "../src/infrastructure/parsers/ts_parser";
import { KnowledgeContext, LanguageSymbol, SyntaxAnalysis, ObsidianNote } from "../src/core/domain/types";
import * as fs from "fs/promises";
import { AnalysisLevel } from "../src/core/services/context/knowledge_context_strategy";

// Mock dependencies
vi.mock("fs/promises");
vi.mock("../src/core/services/managers/language_manager_interface");
vi.mock("../src/infrastructure/obsidian/obsidian_vault_manager");
vi.mock("../src/infrastructure/parsers/ts_parser");

const mockFs = vi.mocked(fs);

describe("UnifiedKnowledgeContextSystem", () => {
  let unifiedSystem: UnifiedKnowledgeContextSystem;
  let mockLanguageManager: any;
  let mockVaultManager: any;
  let mockTreeSitterParser: any;

  beforeEach(() => {
    mockLanguageManager = {
      getSymbols: vi.fn(),
      getAvailableLanguages: vi.fn(),
    };
    mockVaultManager = {
      searchNotes: vi.fn(),
      createNote: vi.fn(),
    };
    mockTreeSitterParser = {
      parseFile: vi.fn(),
      getLanguageFromPath: vi.fn().mockReturnValue('javascript'),
    };

    unifiedSystem = new UnifiedKnowledgeContextSystem(
      mockLanguageManager,
      mockVaultManager,
      mockTreeSitterParser,
      { analysisLevel: AnalysisLevel.FULL }
    );

    vi.clearAllMocks();
  });

  describe("Context Generation", () => {
    it("should generate comprehensive context for a file", async () => {
      const filePath = "/test/app.js";
      const mockContent = `function hello() {}`;

      mockFs.readFile.mockResolvedValue(mockContent);

      const mockSymbols: LanguageSymbol[] = [{ name: "hello", kind: 12, location: { uri: 'file:///test/app.js', range: { start: { line: 1, character: 9 }, end: { line: 1, character: 14 } } } }];
      const mockSyntaxAnalysis: SyntaxAnalysis = {
        ast: { type: "program", text: mockContent, startPosition: { row: 0, column: 0 }, endPosition: { row: 1, column: 0 }, children: [], isNamed: true, parent: undefined },
        functions: [{ type: "function_declaration", text: "function hello()", startPosition: { row: 1, column: 0 }, endPosition: { row: 1, column: 17 }, children: [], isNamed: true, parent: undefined }],
        classes: [], variables: [], imports: [], comments: [], complexity: 1, patterns: ["functions"],
      };
      const mockRelatedNotes: ObsidianNote[] = [{ path: "js.md", content: "...", tags: ["javascript"], links: [], backlinks: [], lastModified: new Date() }];

      mockLanguageManager.getSymbols.mockResolvedValue(mockSymbols);
      mockTreeSitterParser.parseFile.mockResolvedValue(mockSyntaxAnalysis);
      (unifiedSystem as any).getLanguageFromPath = vi.fn().mockReturnValue('javascript');
      mockVaultManager.searchNotes.mockResolvedValue(mockRelatedNotes);

      const context = await unifiedSystem.getContextForFile(filePath);

      expect(context).toBeDefined();
      expect(context.codeSymbols).toEqual(mockSymbols);
      expect(context.syntaxAnalysis).toEqual(mockSyntaxAnalysis);
      expect(context.relatedNotes).toEqual(mockRelatedNotes.slice(0, 5));
      expect(context.astPatterns).toEqual(["functions"]);
      expect(typeof context.semanticScore).toBe("number");
      expect(context.semanticScore).toBeGreaterThan(0);
    });
  });
});