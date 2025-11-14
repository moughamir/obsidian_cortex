import { describe, it, expect, beforeEach, vi } from "vitest";
import { ObsidianCortexServer } from "../src/application/servers/obsidian_cortex_server";
import { CortexMessage } from "../src/core/domain/types";
import { LanguageManagerFactoryImpl } from "../src/core/services/managers/language_manager_factory";
import { ObsidianVaultManager } from "../src/infrastructure/obsidian/obsidian_vault_manager";
import { TreeSitterParser } from "../src/infrastructure/parsers/ts_parser";
import { UnifiedKnowledgeContextSystem } from "../src/core/services/context/unified_knowledge_context_system";

vi.mock("../src/core/services/managers/language_manager_factory");
vi.mock("../src/infrastructure/obsidian/obsidian_vault_manager");
vi.mock("../src/infrastructure/parsers/ts_parser");
vi.mock("../src/core/services/context/unified_knowledge_context_system");

const MockLanguageManagerFactoryImpl = vi.mocked(LanguageManagerFactoryImpl);
const MockObsidianVaultManager = vi.mocked(ObsidianVaultManager);
const MockTreeSitterParser = vi.mocked(TreeSitterParser);
const MockUnifiedKnowledgeContextSystem = vi.mocked(UnifiedKnowledgeContextSystem);

describe("ObsidianCortexServer Integration", () => {
  let server: ObsidianCortexServer;
  let mockLanguageManager: any;
  let mockVaultManager: any;
  let mockTreeSitterParser: any;
  let mockKnowledgeContextSystem: any;

  beforeEach(() => {
    mockLanguageManager = {
      initialize: vi.fn(),
      getAvailableLanguages: vi.fn().mockReturnValue(["javascript", "python"]),
      getSymbols: vi.fn().mockResolvedValue([]),
      getCapabilities: vi.fn().mockReturnValue({}),
			getCacheMetrics: vi.fn().mockReturnValue({}),
			getPerformanceMetrics: vi.fn().mockReturnValue({}),
    };

    mockVaultManager = {
      initialize: vi.fn(),
      searchNotes: vi.fn().mockResolvedValue([]),
      createNote: vi.fn().mockResolvedValue("test-note.md"),
    };

    mockTreeSitterParser = {
      parseFile: vi.fn().mockResolvedValue({ complexity: 1, patterns: [] }),
      getSupportedLanguages: vi.fn().mockResolvedValue(["javascript", "python"]),
    };

    mockKnowledgeContextSystem = {
      getContextForFile: vi.fn().mockResolvedValue({ semanticScore: 0.5 }),
      generateKnowledgeNote: vi.fn().mockResolvedValue("knowledge-note.md"),
    };

    (MockLanguageManagerFactoryImpl as any).createStandard = vi.fn().mockReturnValue(mockLanguageManager);
    (MockLanguageManagerFactoryImpl as any).createConcurrent = vi.fn().mockReturnValue(mockLanguageManager);
    MockObsidianVaultManager.mockImplementation(() => mockVaultManager);
    MockTreeSitterParser.mockImplementation(() => mockTreeSitterParser);
    MockUnifiedKnowledgeContextSystem.mockImplementation(() => mockKnowledgeContextSystem);

    server = new ObsidianCortexServer("./tests/mock/vault", 3000, undefined, false);
    vi.clearAllMocks();
  });

  describe("Server Initialization", () => {
    it("should initialize all components successfully", async () => {
      await server.initialize();
      expect(mockLanguageManager.initialize).toHaveBeenCalled();
      expect(mockVaultManager.initialize).toHaveBeenCalled();
    });
  });

  describe("Tool Integration", () => {
    beforeEach(async () => {
      await server.initialize();
    });

    it("should handle analyze_code_enhanced tool call", async () => {
      const message: CortexMessage = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "analyze_code_enhanced",
          arguments: { filePath: "/test/app.js" },
        },
      };
      await server.handleMessage(message);
      expect(mockKnowledgeContextSystem.getContextForFile).toHaveBeenCalledWith("/test/app.js");
    });

    it("should handle parse_syntax tool call", async () => {
        const message: CortexMessage = {
            jsonrpc: "2.0",
            id: 2,
            method: "tools/call",
            params: {
                name: "parse_syntax",
                arguments: { filePath: "/test/app.js" },
            },
        };
        await server.handleMessage(message);
        expect(mockTreeSitterParser.parseFile).toHaveBeenCalledWith("/test/app.js");
    });
  });
});
