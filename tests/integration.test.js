"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const obsidian_cortex_server_1 = require("../src/application/servers/obsidian_cortex_server");
const language_manager_factory_1 = require("../src/core/services/managers/language_manager_factory");
const obsidian_vault_manager_1 = require("../src/infrastructure/obsidian/obsidian_vault_manager");
const ts_parser_1 = require("../src/infrastructure/parsers/ts_parser");
const unified_knowledge_context_system_1 = require("../src/core/services/context/unified_knowledge_context_system");
vitest_1.vi.mock("../src/core/services/managers/language_manager_factory");
vitest_1.vi.mock("../src/infrastructure/obsidian/obsidian_vault_manager");
vitest_1.vi.mock("../src/infrastructure/parsers/ts_parser");
vitest_1.vi.mock("../src/core/services/context/unified_knowledge_context_system");
const MockLanguageManagerFactoryImpl = vitest_1.vi.mocked(language_manager_factory_1.LanguageManagerFactoryImpl);
const MockObsidianVaultManager = vitest_1.vi.mocked(obsidian_vault_manager_1.ObsidianVaultManager);
const MockTreeSitterParser = vitest_1.vi.mocked(ts_parser_1.TreeSitterParser);
const MockUnifiedKnowledgeContextSystem = vitest_1.vi.mocked(unified_knowledge_context_system_1.UnifiedKnowledgeContextSystem);
(0, vitest_1.describe)("ObsidianCortexServer Integration", () => {
    let server;
    let mockLanguageManager;
    let mockVaultManager;
    let mockTreeSitterParser;
    let mockKnowledgeContextSystem;
    (0, vitest_1.beforeEach)(() => {
        mockLanguageManager = {
            initialize: vitest_1.vi.fn(),
            getAvailableLanguages: vitest_1.vi.fn().mockReturnValue(["javascript", "python"]),
            getSymbols: vitest_1.vi.fn().mockResolvedValue([]),
            getCapabilities: vitest_1.vi.fn().mockReturnValue({}),
            getCacheMetrics: vitest_1.vi.fn().mockReturnValue({}),
            getPerformanceMetrics: vitest_1.vi.fn().mockReturnValue({}),
        };
        mockVaultManager = {
            initialize: vitest_1.vi.fn(),
            searchNotes: vitest_1.vi.fn().mockResolvedValue([]),
            createNote: vitest_1.vi.fn().mockResolvedValue("test-note.md"),
        };
        mockTreeSitterParser = {
            parseFile: vitest_1.vi.fn().mockResolvedValue({ complexity: 1, patterns: [] }),
            getSupportedLanguages: vitest_1.vi.fn().mockResolvedValue(["javascript", "python"]),
        };
        mockKnowledgeContextSystem = {
            getContextForFile: vitest_1.vi.fn().mockResolvedValue({ semanticScore: 0.5 }),
            generateKnowledgeNote: vitest_1.vi.fn().mockResolvedValue("knowledge-note.md"),
        };
        MockLanguageManagerFactoryImpl.createStandard = vitest_1.vi.fn().mockReturnValue(mockLanguageManager);
        MockLanguageManagerFactoryImpl.createConcurrent = vitest_1.vi.fn().mockReturnValue(mockLanguageManager);
        MockObsidianVaultManager.mockImplementation(() => mockVaultManager);
        MockTreeSitterParser.mockImplementation(() => mockTreeSitterParser);
        MockUnifiedKnowledgeContextSystem.mockImplementation(() => mockKnowledgeContextSystem);
        server = new obsidian_cortex_server_1.ObsidianCortexServer("./tests/mock/vault", 3000, undefined, false);
        vitest_1.vi.clearAllMocks();
    });
    (0, vitest_1.describe)("Server Initialization", () => {
        (0, vitest_1.it)("should initialize all components successfully", async () => {
            await server.initialize();
            (0, vitest_1.expect)(mockLanguageManager.initialize).toHaveBeenCalled();
            (0, vitest_1.expect)(mockVaultManager.initialize).toHaveBeenCalled();
        });
    });
    (0, vitest_1.describe)("Tool Integration", () => {
        (0, vitest_1.beforeEach)(async () => {
            await server.initialize();
        });
        (0, vitest_1.it)("should handle analyze_code_enhanced tool call", async () => {
            const message = {
                jsonrpc: "2.0",
                id: 1,
                method: "tools/call",
                params: {
                    name: "analyze_code_enhanced",
                    arguments: { filePath: "/test/app.js" },
                },
            };
            await server.handleMessage(message);
            (0, vitest_1.expect)(mockKnowledgeContextSystem.getContextForFile).toHaveBeenCalledWith("/test/app.js");
        });
        (0, vitest_1.it)("should handle parse_syntax tool call", async () => {
            const message = {
                jsonrpc: "2.0",
                id: 2,
                method: "tools/call",
                params: {
                    name: "parse_syntax",
                    arguments: { filePath: "/test/app.js" },
                },
            };
            await server.handleMessage(message);
            (0, vitest_1.expect)(mockTreeSitterParser.parseFile).toHaveBeenCalledWith("/test/app.js");
        });
    });
});
