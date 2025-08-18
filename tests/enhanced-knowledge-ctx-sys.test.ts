import { describe, it, expect, beforeEach, vi } from "vitest";
import { EnhancedKnowledgeContextSystem } from "../src/enhanced_knowledge_ctx_sys";
import { MultiLanguageLSPManager } from "../src/multi_lang_lsp_manager";
import { ObsidianVaultManager } from "../src/obsidian_vault_manager";
import { TreeSitterParser } from "../src/ts_parser";
import { KnowledgeContext, LSPSymbol, SyntaxAnalysis } from "../src/core_types";
import * as fs from "fs/promises";

// Mock dependencies
vi.mock("fs/promises");
vi.mock("../src/multi_lang_lsp_manager");
vi.mock("../src/obsidian_vault_manager");
vi.mock("../src/ts_parser");

const mockFs = vi.mocked(fs);
const MockMultiLanguageLSPManager = vi.mocked(MultiLanguageLSPManager);
const MockObsidianVaultManager = vi.mocked(ObsidianVaultManager);
const MockTreeSitterParser = vi.mocked(TreeSitterParser);

describe("EnhancedKnowledgeContextSystem", () => {
  let enhancedSystem: EnhancedKnowledgeContextSystem;
  let mockLspManager: any;
  let mockVaultManager: any;
  let mockTreeSitterParser: any;

  beforeEach(() => {
    // Create mock instances
    mockLspManager = {
      getSymbols: vi.fn(),
      getAvailableLanguages: vi.fn(),
      getOrCreateLSPClient: vi.fn(),
      getCacheStats: vi.fn(),
    } as any;

    mockVaultManager = {
      searchNotes: vi.fn(),
      createNote: vi.fn(),
    };

    mockTreeSitterParser = {
      parseFile: vi.fn(),
    };

    // Mock constructors
    MockMultiLanguageLSPManager.mockImplementation(() => mockLspManager);
    MockObsidianVaultManager.mockImplementation(() => mockVaultManager);
    MockTreeSitterParser.mockImplementation(() => mockTreeSitterParser);

    enhancedSystem = new EnhancedKnowledgeContextSystem(
      mockLspManager,
      mockVaultManager,
      mockTreeSitterParser
    );

    vi.clearAllMocks();
  });

  describe("Context Generation", () => {
    it("should generate comprehensive context for a file", async () => {
      const filePath = "/test/app.js";
      const mockContent = `
        function calculateSum(a, b) {
          return a + b;
        }
        
        class Calculator {
          add(x, y) {
            return calculateSum(x, y);
          }
        }
      `;

      // Mock file content
      mockFs.readFile.mockResolvedValue(mockContent);

      // Mock LSP symbols
      const mockSymbols: LSPSymbol[] = [
        {
          name: "calculateSum",
          kind: 12, // Function
          location: {
            uri: "file:///test/app.js",
            range: {
              start: { line: 1, character: 8 },
              end: { line: 3, character: 9 },
            },
          },
        },
        {
          name: "Calculator",
          kind: 5, // Class
          location: {
            uri: "file:///test/app.js",
            range: {
              start: { line: 5, character: 8 },
              end: { line: 9, character: 9 },
            },
          },
        },
      ];

      // Mock syntax analysis
      const mockSyntaxAnalysis: SyntaxAnalysis = {
        ast: {
          type: "program",
          text: mockContent,
          startPosition: { row: 0, column: 0 },
          endPosition: { row: 10, column: 0 },
          children: [],
          isNamed: true,
        },
        functions: [
          {
            type: "function_declaration",
            text: "function calculateSum(a, b)",
            startPosition: { row: 1, column: 8 },
            endPosition: { row: 3, column: 9 },
            children: [],
            isNamed: true,
          },
        ],
        classes: [
          {
            type: "class_declaration",
            text: "class Calculator",
            startPosition: { row: 5, column: 8 },
            endPosition: { row: 9, column: 9 },
            children: [],
            isNamed: true,
          },
        ],
        variables: [],
        imports: [],
        comments: [],
        complexity: 3,
        patterns: ["es6-classes", "functions"],
      };

      // Mock related notes
      const mockRelatedNotes = [
        {
          path: "javascript-patterns.md",
          content: "JavaScript design patterns and best practices",
          frontmatter: {},
          tags: ["javascript", "patterns"],
          links: [],
          backlinks: [],
          lastModified: new Date(),
        },
      ];

      // Setup mocks
      mockLspManager.getSymbolsForFile.mockResolvedValue(mockSymbols);
      mockTreeSitterParser.parseFile.mockResolvedValue(mockSyntaxAnalysis);
      mockVaultManager.searchNotes.mockResolvedValue(mockRelatedNotes);

      const context = await enhancedSystem.getContextForFile(filePath);

      expect(context).toBeDefined();
      expect(context.codeSymbols).toEqual(mockSymbols);
      expect(context.syntaxAnalysis).toEqual(mockSyntaxAnalysis);
      expect(context.relatedNotes).toEqual(mockRelatedNotes.slice(0, 5));
      expect(context.astPatterns).toEqual(["es6-classes", "functions"]);
      expect(typeof context.semanticScore).toBe("number");
      expect(context.semanticScore).toBeGreaterThan(0);
    });

    it("should handle errors gracefully and return empty context", async () => {
      const filePath = "/test/error.js";

      mockFs.readFile.mockRejectedValue(new Error("File not found"));

      const context = await enhancedSystem.getContextForFile(filePath);

      expect(context).toEqual({
        codeSymbols: [],
        relatedNotes: [],
        dependencies: [],
        semanticScore: 0,
        astPatterns: [],
      });
    });

    it("should handle missing syntax analysis", async () => {
      const filePath = "/test/app.js";
      const mockContent = 'console.log("hello");';

      mockFs.readFile.mockResolvedValue(mockContent);
      mockLspManager.getSymbolsForFile.mockResolvedValue([]);
      mockTreeSitterParser.parseFile.mockResolvedValue(null);
      mockVaultManager.searchNotes.mockResolvedValue([]);

      const context = await enhancedSystem.getContextForFile(filePath);

      expect(context.syntaxAnalysis).toBeUndefined();
      expect(context.astPatterns).toEqual([]);
    });
  });

  describe("Caching", () => {
    it("should cache context results based on content hash", async () => {
      const filePath = "/test/app.js";
      const mockContent = "function test() { return 42; }";

      mockFs.readFile.mockResolvedValue(mockContent);
      mockLspManager.getSymbolsForFile.mockResolvedValue([]);
      mockTreeSitterParser.parseFile.mockResolvedValue(null);
      mockVaultManager.searchNotes.mockResolvedValue([]);

      // First call
      await enhancedSystem.getContextForFile(filePath);
      expect(mockLspManager.getSymbolsForFile).toHaveBeenCalledTimes(1);

      // Second call with same content should use cache
      await enhancedSystem.getContextForFile(filePath);
      expect(mockLspManager.getSymbolsForFile).toHaveBeenCalledTimes(1);
    });

    it("should invalidate cache when content changes", async () => {
      const filePath = "/test/app.js";
      const mockContent1 = "function test1() { return 42; }";
      const mockContent2 = "function test2() { return 84; }";

      // First call
      mockFs.readFile.mockResolvedValueOnce(mockContent1);
      mockLspManager.getSymbolsForFile.mockResolvedValue([]);
      mockTreeSitterParser.parseFile.mockResolvedValue(null);
      mockVaultManager.searchNotes.mockResolvedValue([]);

      await enhancedSystem.getContextForFile(filePath);

      // Second call with different content
      mockFs.readFile.mockResolvedValueOnce(mockContent2);
      await enhancedSystem.getContextForFile(filePath);

      expect(mockLspManager.getSymbols).toHaveBeenCalledTimes(2);
    });

    it("should provide cache statistics", () => {
      const stats = enhancedSystem.getContextCacheStats();
      expect(stats).toHaveProperty("size");
      expect(stats).toHaveProperty("entries");
      expect(typeof stats.size).toBe("number");
      expect(Array.isArray(stats.entries)).toBe(true);
    });

    it("should clear cache", () => {
      enhancedSystem.clearContextCache();
      const stats = enhancedSystem.getContextCacheStats();
      expect(stats.size).toBe(0);
    });
  });

  describe("Semantic Score Calculation", () => {
    it("should calculate higher scores for well-documented code", async () => {
      const filePath = "/test/documented.js";
      const mockContent = `
        /**
         * Calculates the sum of two numbers
         * @param {number} a First number
         * @param {number} b Second number
         * @returns {number} Sum of a and b
         */
        function calculateSum(a, b) {
          return a + b;
        }
      `;

      const mockSyntaxAnalysis: SyntaxAnalysis = {
        ast: {
          type: "program",
          text: mockContent,
          startPosition: { row: 0, column: 0 },
          endPosition: { row: 10, column: 0 },
          children: [],
          isNamed: true,
        },
        functions: [
          {
            type: "function",
            text: "calculateSum",
            startPosition: { row: 7, column: 8 },
            endPosition: { row: 9, column: 9 },
            children: [],
            isNamed: true,
          },
        ],
        classes: [],
        variables: [],
        imports: [],
        comments: [
          {
            type: "comment",
            text: "/** ... */",
            startPosition: { row: 1, column: 8 },
            endPosition: { row: 6, column: 11 },
            children: [],
            isNamed: true,
          },
        ],
        complexity: 1,
        patterns: ["functions"],
      };

      mockFs.readFile.mockResolvedValue(mockContent);
      mockLspManager.getSymbolsForFile.mockResolvedValue([]);
      mockTreeSitterParser.parseFile.mockResolvedValue(mockSyntaxAnalysis);
      mockVaultManager.searchNotes.mockResolvedValue([]);

      const context = await enhancedSystem.getContextForFile(filePath);
      expect(context.semanticScore).toBeGreaterThan(0.1);
    });

    it("should calculate lower scores for undocumented code", async () => {
      const filePath = "/test/undocumented.js";
      const mockContent = "function test() { return 42; }";

      const mockSyntaxAnalysis: SyntaxAnalysis = {
        ast: {
          type: "program",
          text: mockContent,
          startPosition: { row: 0, column: 0 },
          endPosition: { row: 1, column: 0 },
          children: [],
          isNamed: true,
        },
        functions: [
          {
            type: "function",
            text: "test",
            startPosition: { row: 0, column: 0 },
            endPosition: { row: 0, column: 26 },
            children: [],
            isNamed: true,
          },
        ],
        classes: [],
        variables: [],
        imports: [],
        comments: [],
        complexity: 1,
        patterns: [],
      };

      mockFs.readFile.mockResolvedValue(mockContent);
      mockLspManager.getSymbolsForFile.mockResolvedValue([]);
      mockTreeSitterParser.parseFile.mockResolvedValue(mockSyntaxAnalysis);
      mockVaultManager.searchNotes.mockResolvedValue([]);

      const context = await enhancedSystem.getContextForFile(filePath);
      expect(context.semanticScore).toBeLessThan(0.2);
    });
  });

  describe("Enhanced Knowledge Note Generation", () => {
    it("should generate enhanced knowledge note with comprehensive analysis", async () => {
      const filePath = "/test/app.js";
      const mockContent = "function test() { return 42; }";

      const mockContext: KnowledgeContext = {
        codeSymbols: [
          {
            name: "test",
            kind: 12,
            location: {
              uri: "file:///test/app.js",
              range: {
                start: { line: 0, character: 9 },
                end: { line: 0, character: 13 },
              },
            },
          },
        ],
        relatedNotes: [],
        dependencies: ["lodash", "express"],
        semanticScore: 0.75,
        syntaxAnalysis: {
          ast: {
            type: "program",
            text: mockContent,
            startPosition: { row: 0, column: 0 },
            endPosition: { row: 1, column: 0 },
            children: [],
            isNamed: true,
          },
          functions: [
            {
              type: "function",
              text: "test",
              startPosition: { row: 0, column: 0 },
              endPosition: { row: 0, column: 26 },
              children: [],
              isNamed: true,
            },
          ],
          classes: [],
          variables: [],
          imports: [],
          comments: [],
          complexity: 1,
          patterns: ["functions"],
        },
        astPatterns: ["functions"],
      };

      mockVaultManager.createNote.mockResolvedValue(
        "enhanced-analysis-app-12345678-87654321.md"
      );

      const notePath = await enhancedSystem.generateEnhancedKnowledgeNote(
        mockContext,
        filePath
      );

      expect(notePath).toBe("enhanced-analysis-app-12345678-87654321.md");
      expect(mockVaultManager.createNote).toHaveBeenCalledWith(
        expect.stringMatching(/enhanced-analysis-app-[a-f0-9]{8}-[a-f0-9]{8}/),
        expect.stringContaining("test"),
        ["code-analysis", "tree-sitter", "lsp", "auto-generated"]
      );
    });

    it("should handle context without syntax analysis", async () => {
      const filePath = "/test/simple.js";
      const mockContext: KnowledgeContext = {
        codeSymbols: [],
        relatedNotes: [],
        dependencies: [],
        semanticScore: 0.1,
        astPatterns: [],
      };

      mockVaultManager.createNote.mockResolvedValue(
        "enhanced-analysis-simple-12345678-87654321.md"
      );

      const notePath = await enhancedSystem.generateEnhancedKnowledgeNote(
        mockContext,
        filePath
      );

      expect(notePath).toBeDefined();
      expect(mockVaultManager.createNote).toHaveBeenCalled();
    });
  });

  describe("Documentation Coverage Calculation", () => {
    it("should calculate perfect coverage for fully documented code", () => {
      const mockContext: KnowledgeContext = {
        codeSymbols: [],
        relatedNotes: [],
        dependencies: [],
        semanticScore: 0.5,
        syntaxAnalysis: {
          ast: {
            type: "program",
            text: "",
            startPosition: { row: 0, column: 0 },
            endPosition: { row: 1, column: 0 },
            children: [],
            isNamed: true,
          },
          functions: [
            {
              type: "function",
              text: "func1",
              startPosition: { row: 0, column: 0 },
              endPosition: { row: 1, column: 0 },
              children: [],
              isNamed: true,
            },
            {
              type: "function",
              text: "func2",
              startPosition: { row: 2, column: 0 },
              endPosition: { row: 3, column: 0 },
              children: [],
              isNamed: true,
            },
          ],
          classes: [],
          variables: [],
          imports: [],
          comments: [
            {
              type: "comment",
              text: "// Comment 1",
              startPosition: { row: 0, column: 0 },
              endPosition: { row: 0, column: 12 },
              children: [],
              isNamed: true,
            },
            {
              type: "comment",
              text: "// Comment 2",
              startPosition: { row: 2, column: 0 },
              endPosition: { row: 2, column: 12 },
              children: [],
              isNamed: true,
            },
          ],
          complexity: 2,
          patterns: [],
        },
        astPatterns: [],
      };

      // Use private method via any cast for testing
      const coverage = (enhancedSystem as any).calculateDocumentationCoverage(
        mockContext
      );
      expect(coverage).toBe(1); // Perfect coverage
    });

    it("should return 1 for code with no functions", () => {
      const mockContext: KnowledgeContext = {
        codeSymbols: [],
        relatedNotes: [],
        dependencies: [],
        semanticScore: 0.5,
        syntaxAnalysis: {
          ast: {
            type: "program",
            text: "",
            startPosition: { row: 0, column: 0 },
            endPosition: { row: 1, column: 0 },
            children: [],
            isNamed: true,
          },
          functions: [],
          classes: [],
          variables: [],
          imports: [],
          comments: [],
          complexity: 1,
          patterns: [],
        },
        astPatterns: [],
      };

      const coverage = (enhancedSystem as any).calculateDocumentationCoverage(
        mockContext
      );
      expect(coverage).toBe(1);
    });

    it("should return 0 for missing syntax analysis", () => {
      const mockContext: KnowledgeContext = {
        codeSymbols: [],
        relatedNotes: [],
        dependencies: [],
        semanticScore: 0.5,
        astPatterns: [],
      };

      const coverage = (enhancedSystem as any).calculateDocumentationCoverage(
        mockContext
      );
      expect(coverage).toBe(0);
    });
  });

  describe("Dependency Extraction", () => {
    it("should extract JavaScript dependencies", async () => {
      const filePath = "/test/app.js";
      const mockContent = `
        import React from 'react';
        import { useState } from 'react';
        const lodash = require('lodash');
        import('./dynamic-import');
      `;

      mockFs.readFile.mockResolvedValue(mockContent);

      // Access private method for testing
      const dependencies = await (
        enhancedSystem as any
      ).extractLanguageSpecificDependencies(filePath, "javascript");

      expect(dependencies).toContain("react");
      expect(dependencies).toContain("lodash");
      expect(dependencies).toContain("./dynamic-import");
    });

    it("should extract Python dependencies", async () => {
      const filePath = "/test/app.py";
      const mockContent = `
        import numpy
        from pandas import DataFrame
        import matplotlib.pyplot as plt
      `;

      mockFs.readFile.mockResolvedValue(mockContent);

      const dependencies = await (
        enhancedSystem as any
      ).extractLanguageSpecificDependencies(filePath, "python");

      expect(dependencies).toContain("numpy");
      expect(dependencies).toContain("pandas");
      expect(dependencies).toContain("matplotlib.pyplot");
    });

    it("should handle file read errors", async () => {
      const filePath = "/test/error.js";
      mockFs.readFile.mockRejectedValue(new Error("File not found"));

      const dependencies = await (
        enhancedSystem as any
      ).extractLanguageSpecificDependencies(filePath, "javascript");
      expect(dependencies).toEqual([]);
    });
  });
});
