"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const unified_knowledge_context_system_1 = require("../src/core/services/context/unified_knowledge_context_system");
const fs = __importStar(require("fs/promises"));
const knowledge_context_strategy_1 = require("../src/core/services/context/knowledge_context_strategy");
// Mock dependencies
vitest_1.vi.mock("fs/promises");
vitest_1.vi.mock("../src/core/services/managers/language_manager_interface");
vitest_1.vi.mock("../src/infrastructure/obsidian/obsidian_vault_manager");
vitest_1.vi.mock("../src/infrastructure/parsers/ts_parser");
const mockFs = vitest_1.vi.mocked(fs);
(0, vitest_1.describe)("UnifiedKnowledgeContextSystem", () => {
    let unifiedSystem;
    let mockLanguageManager;
    let mockVaultManager;
    let mockTreeSitterParser;
    (0, vitest_1.beforeEach)(() => {
        mockLanguageManager = {
            getSymbols: vitest_1.vi.fn(),
            getAvailableLanguages: vitest_1.vi.fn(),
        };
        mockVaultManager = {
            searchNotes: vitest_1.vi.fn(),
            createNote: vitest_1.vi.fn(),
        };
        mockTreeSitterParser = {
            parseFile: vitest_1.vi.fn(),
            getLanguageFromPath: vitest_1.vi.fn().mockReturnValue('javascript'),
        };
        unifiedSystem = new unified_knowledge_context_system_1.UnifiedKnowledgeContextSystem(mockLanguageManager, mockVaultManager, mockTreeSitterParser, { analysisLevel: knowledge_context_strategy_1.AnalysisLevel.FULL });
        vitest_1.vi.clearAllMocks();
    });
    (0, vitest_1.describe)("Context Generation", () => {
        (0, vitest_1.it)("should generate comprehensive context for a file", async () => {
            const filePath = "/test/app.js";
            const mockContent = `function hello() {}`;
            mockFs.readFile.mockResolvedValue(mockContent);
            const mockSymbols = [{ name: "hello", kind: 12, location: { uri: 'file:///test/app.js', range: { start: { line: 1, character: 9 }, end: { line: 1, character: 14 } } } }];
            const mockSyntaxAnalysis = {
                ast: { type: "program", text: mockContent, startPosition: { row: 0, column: 0 }, endPosition: { row: 1, column: 0 }, children: [], isNamed: true, parent: undefined },
                functions: [{ type: "function_declaration", text: "function hello()", startPosition: { row: 1, column: 0 }, endPosition: { row: 1, column: 17 }, children: [], isNamed: true, parent: undefined }],
                classes: [], variables: [], imports: [], comments: [], complexity: 1, patterns: ["functions"],
            };
            const mockRelatedNotes = [{ path: "js.md", content: "...", tags: ["javascript"], links: [], backlinks: [], lastModified: new Date() }];
            mockLanguageManager.getSymbols.mockResolvedValue(mockSymbols);
            mockTreeSitterParser.parseFile.mockResolvedValue(mockSyntaxAnalysis);
            unifiedSystem.getLanguageFromPath = vitest_1.vi.fn().mockReturnValue('javascript');
            mockVaultManager.searchNotes.mockResolvedValue(mockRelatedNotes);
            const context = await unifiedSystem.getContextForFile(filePath);
            (0, vitest_1.expect)(context).toBeDefined();
            (0, vitest_1.expect)(context.codeSymbols).toEqual(mockSymbols);
            (0, vitest_1.expect)(context.syntaxAnalysis).toEqual(mockSyntaxAnalysis);
            (0, vitest_1.expect)(context.relatedNotes).toEqual(mockRelatedNotes.slice(0, 5));
            (0, vitest_1.expect)(context.astPatterns).toEqual(["functions"]);
            (0, vitest_1.expect)(typeof context.semanticScore).toBe("number");
            (0, vitest_1.expect)(context.semanticScore).toBeGreaterThan(0);
        });
    });
});
