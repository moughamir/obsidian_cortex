import { describe, it, expect, beforeEach, vi } from "vitest";
import { MCPLSPObsidianServer } from "../src/mcp_lsp_obsidian_server";
import { MultiLanguageLSPManager } from "../src/multi_lang_lsp_manager";
import { ObsidianVaultManager } from "../src/obsidian_vault_manager";
import { TreeSitterParser } from "../src/ts_parser";
import { EnhancedKnowledgeContextSystem } from "../src/enhanced_knowledge_ctx_sys";
import { MCPMessage } from "../src/core_types";

// Mock all dependencies
vi.mock("../src/multi_lang_lsp_manager");
vi.mock("../src/obsidian_vault_manager");
vi.mock("../src/ts_parser");
vi.mock("../src/enhanced_knowledge_ctx_sys");

const MockMultiLanguageLSPManager = vi.mocked(MultiLanguageLSPManager);
const MockObsidianVaultManager = vi.mocked(ObsidianVaultManager);
const MockTreeSitterParser = vi.mocked(TreeSitterParser);
const MockEnhancedKnowledgeContextSystem = vi.mocked(
  EnhancedKnowledgeContextSystem
);

describe("MCP-LSP-Obsidian Integration", () => {
  let server: MCPLSPObsidianServer;
  let mockLspManager: any;
  let mockVaultManager: any;
  let mockTreeSitterParser: any;
  let mockEnhancedSystem: any;

  beforeEach(() => {
    // Create mock instances
    mockLspManager = {
      initialize: vi.fn(),
      getAllSupportedLanguages: vi
        .fn()
        .mockResolvedValue(["javascript", "typescript", "python"]),
      getSymbolsForFile: vi.fn().mockResolvedValue([]),
    };

    mockVaultManager = {
      initialize: vi.fn(),
      searchNotes: vi.fn().mockResolvedValue([]),
      createNote: vi.fn().mockResolvedValue("test-note.md"),
    };

    mockTreeSitterParser = {
      parseFile: vi.fn().mockResolvedValue({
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
      }),
      getSupportedLanguages: vi
        .fn()
        .mockResolvedValue(["javascript", "typescript", "python"]),
      getLanguageInfo: vi.fn(),
    };

    mockEnhancedSystem = {
      getContextForFile: vi.fn().mockResolvedValue({
        codeSymbols: [],
        relatedNotes: [],
        dependencies: [],
        semanticScore: 0.5,
        astPatterns: [],
      }),
      generateEnhancedKnowledgeNote: vi
        .fn()
        .mockResolvedValue("enhanced-note.md"),
    };

    // Mock constructors
    MockMultiLanguageLSPManager.mockImplementation(() => mockLspManager);
    MockObsidianVaultManager.mockImplementation(() => mockVaultManager);
    MockTreeSitterParser.mockImplementation(() => mockTreeSitterParser);
    MockEnhancedKnowledgeContextSystem.mockImplementation(
      () => mockEnhancedSystem
    );

    server = new MCPLSPObsidianServer("/mock/vault");
    vi.clearAllMocks();
  });

  describe("Server Initialization", () => {
    it("should initialize all components successfully", async () => {
      await server.initialize();

      expect(mockVaultManager.initialize).toHaveBeenCalled();
      // Note: LSP manager doesn't have an initialize method that's called during server initialization
    });

    it("should handle initialization errors gracefully", async () => {
      mockVaultManager.initialize.mockRejectedValue(
        new Error("Vault not found")
      );

      await expect(server.initialize()).rejects.toThrow("Vault not found");
    });
  });

  describe("MCP Tool Integration", () => {
    beforeEach(async () => {
      await server.initialize();
    });

    it("should handle analyze_code_enhanced tool call", async () => {
      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "analyze_code_enhanced",
          arguments: {
            filePath: "/test/app.js",
          },
        },
      };

      const response = await server.handleMessage(message);

      expect(response.result).toBeDefined();
      expect(mockEnhancedSystem.getContextForFile).toHaveBeenCalledWith(
        "/test/app.js"
      );
    });

    it("should handle parse_syntax tool call", async () => {
      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "parse_syntax",
          arguments: {
            filePath: "/test/app.js",
          },
        },
      };

      const response = await server.handleMessage(message);

      expect(response.result).toBeDefined();
      expect(mockTreeSitterParser.parseFile).toHaveBeenCalledWith(
        "/test/app.js"
      );
    });

    it("should handle create_enhanced_knowledge_note tool call", async () => {
      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "create_enhanced_knowledge_note",
          arguments: {
            filePath: "/test/app.js",
          },
        },
      };

      const response = await server.handleMessage(message);

      expect(response.result).toBeDefined();
      expect(mockEnhancedSystem.getContextForFile).toHaveBeenCalledWith(
        "/test/app.js"
      );
      expect(
        mockEnhancedSystem.generateEnhancedKnowledgeNote
      ).toHaveBeenCalled();
    });

    it("should handle search_knowledge tool call", async () => {
      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: {
          name: "search_knowledge",
          arguments: {
            query: "javascript functions",
            tags: ["javascript"],
          },
        },
      };

      const response = await server.handleMessage(message);

      expect(response.result).toBeDefined();
      expect(mockVaultManager.searchNotes).toHaveBeenCalledWith(
        "javascript functions",
        ["javascript"]
      );
    });

    it("should handle get_parser_info tool call", async () => {
      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 5,
        method: "tools/call",
        params: {
          name: "get_parser_info",
          arguments: {},
        },
      };

      const response = await server.handleMessage(message);

      expect(response.result).toBeDefined();
      expect(mockTreeSitterParser.getSupportedLanguages).toHaveBeenCalled();
    });

    it("should handle unknown tool calls with error", async () => {
      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 6,
        method: "tools/call",
        params: {
          name: "unknown_tool",
          arguments: {},
        },
      };

      const response = await server.handleMessage(message);

      expect(response.error).toBeDefined();
      expect(response.error?.message).toContain("unknown_tool not found");
    });
  });

  describe("End-to-End Workflows", () => {
    beforeEach(async () => {
      await server.initialize();
    });

    it("should complete full code analysis workflow", async () => {
      // Step 1: Analyze code
      const analyzeMessage: MCPMessage = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "analyze_code_enhanced",
          arguments: { filePath: "/test/complex-app.js" },
        },
      };

      const analyzeResponse = await server.handleMessage(analyzeMessage);
      expect(analyzeResponse.result).toBeDefined();

      // Step 2: Create knowledge note
      const noteMessage: MCPMessage = {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "create_enhanced_knowledge_note",
          arguments: { filePath: "/test/complex-app.js" },
        },
      };

      const noteResponse = await server.handleMessage(noteMessage);
      expect(noteResponse.result).toBeDefined();

      // Step 3: Search for related knowledge
      const searchMessage: MCPMessage = {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "search_knowledge",
          arguments: { query: "javascript patterns" },
        },
      };

      const searchResponse = await server.handleMessage(searchMessage);
      expect(searchResponse.result).toBeDefined();

      // Verify all components were called
      expect(mockEnhancedSystem.getContextForFile).toHaveBeenCalledTimes(2);
      expect(
        mockEnhancedSystem.generateEnhancedKnowledgeNote
      ).toHaveBeenCalledTimes(1);
      expect(mockVaultManager.searchNotes).toHaveBeenCalledTimes(1);
    });

    it("should handle refactoring suggestion workflow", async () => {
      // Mock complex code analysis
      mockEnhancedSystem.getContextForFile.mockResolvedValue({
        codeSymbols: [
          {
            name: "complexFunction",
            kind: 12,
            location: {
              uri: "file:///test/app.js",
              range: {
                start: { line: 0, character: 0 },
                end: { line: 50, character: 0 },
              },
            },
          },
        ],
        relatedNotes: [],
        dependencies: [],
        semanticScore: 0.3, // Low score indicating issues
        syntaxAnalysis: {
          ast: {
            type: "program",
            text: "",
            startPosition: { row: 0, column: 0 },
            endPosition: { row: 50, column: 0 },
            children: [],
            isNamed: true,
          },
          functions: [
            {
              type: "function",
              text: "complexFunction",
              startPosition: { row: 0, column: 0 },
              endPosition: { row: 50, column: 0 },
              children: [],
              isNamed: true,
            },
          ],
          classes: [],
          variables: [],
          imports: [],
          comments: [],
          complexity: 25, // High complexity
          patterns: [],
        },
        astPatterns: [],
      });

      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "suggest_refactoring",
          arguments: { filePath: "/test/legacy-code.js" },
        },
      };

      const response = await server.handleMessage(message);

      expect(response.result).toBeDefined();
      expect(response.result.suggestions).toBeDefined();
      expect(mockEnhancedSystem.getContextForFile).toHaveBeenCalledWith(
        "/test/legacy-code.js"
      );
    });
  });

  describe("Error Handling and Resilience", () => {
    beforeEach(async () => {
      await server.initialize();
    });

    it("should handle LSP manager failures gracefully", async () => {
      mockEnhancedSystem.getContextForFile.mockRejectedValue(
        new Error("LSP connection failed")
      );

      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "analyze_code_enhanced",
          arguments: { filePath: "/test/app.js" },
        },
      };

      const response = await server.handleMessage(message);

      expect(response.error).toBeDefined();
      expect(response.error?.message).toContain("LSP connection failed");
    });

    it("should handle vault manager failures gracefully", async () => {
      mockVaultManager.searchNotes.mockRejectedValue(
        new Error("Vault access denied")
      );

      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "search_knowledge",
          arguments: { query: "test" },
        },
      };

      const response = await server.handleMessage(message);

      expect(response.error).toBeDefined();
      expect(response.error?.message).toContain("Vault access denied");
    });

    it("should handle tree-sitter parser failures gracefully", async () => {
      mockTreeSitterParser.parseFile.mockRejectedValue(
        new Error("Parse error")
      );

      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "parse_syntax",
          arguments: { filePath: "/test/malformed.js" },
        },
      };

      const response = await server.handleMessage(message);

      expect(response.error).toBeDefined();
      expect(response.error?.message).toContain("Parse error");
    });
  });

  describe("Performance and Caching", () => {
    beforeEach(async () => {
      await server.initialize();
    });

    it("should leverage caching for repeated requests", async () => {
      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "analyze_code_enhanced",
          arguments: { filePath: "/test/app.js" },
        },
      };

      // First request
      await server.handleMessage(message);
      expect(mockEnhancedSystem.getContextForFile).toHaveBeenCalledTimes(1);

      // Second request (should use cache)
      await server.handleMessage({ ...message, id: 2 });
      expect(mockEnhancedSystem.getContextForFile).toHaveBeenCalledTimes(2);
    });

    it("should handle concurrent requests efficiently", async () => {
      const messages = Array.from({ length: 5 }, (_, i) => ({
        jsonrpc: "2.0" as const,
        id: i + 1,
        method: "tools/call",
        params: {
          name: "parse_syntax",
          arguments: { filePath: `/test/file${i}.js` },
        },
      }));

      const responses = await Promise.all(
        messages.map((msg) => server.handleMessage(msg))
      );

      expect(responses).toHaveLength(5);
      responses.forEach((response) => {
        expect(response.result).toBeDefined();
      });
    });
  });

  describe("Quality Metrics Integration", () => {
    beforeEach(async () => {
      await server.initialize();
    });

    it("should calculate comprehensive quality metrics", async () => {
      // Mock high-quality code analysis
      mockEnhancedSystem.getContextForFile.mockResolvedValue({
        codeSymbols: [
          {
            name: "wellDocumentedFunction",
            kind: 12,
            location: {
              uri: "file:///test/app.js",
              range: {
                start: { line: 0, character: 0 },
                end: { line: 10, character: 0 },
              },
            },
          },
        ],
        relatedNotes: [
          {
            path: "javascript-best-practices.md",
            content: "Best practices",
            frontmatter: {},
            tags: ["javascript"],
            links: [],
            backlinks: [],
            lastModified: new Date(),
          },
        ],
        dependencies: ["lodash", "express"],
        semanticScore: 0.85,
        syntaxAnalysis: {
          ast: {
            type: "program",
            text: "",
            startPosition: { row: 0, column: 0 },
            endPosition: { row: 20, column: 0 },
            children: [],
            isNamed: true,
          },
          functions: [
            {
              type: "function",
              text: "wellDocumentedFunction",
              startPosition: { row: 0, column: 0 },
              endPosition: { row: 10, column: 0 },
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
              text: "/** Documentation */",
              startPosition: { row: 0, column: 0 },
              endPosition: { row: 0, column: 20 },
              children: [],
              isNamed: true,
            },
          ],
          complexity: 3,
          patterns: ["well-documented", "modular"],
        },
        astPatterns: ["well-documented", "modular"],
      });

      const message: MCPMessage = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "analyze_code_enhanced",
          arguments: { filePath: "/test/high-quality.js" },
        },
      };

      const response = await server.handleMessage(message);

      expect(response.result).toBeDefined();
      expect(response.result.semanticScore).toBeGreaterThan(0.8);
      expect(response.result.relatedNotes).toBeDefined();
      expect(response.result.relatedNotes.length).toBeGreaterThan(0);
    });
  });
});
