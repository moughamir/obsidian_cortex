"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const standard_language_manager_1 = require("../src/core/services/managers/standard_language_manager");
const language_server_client_1 = require("../src/infrastructure/lsp/language_server_client");
vitest_1.vi.mock("../src/infrastructure/lsp/language_server_client");
(0, vitest_1.describe)("StandardLanguageManager", () => {
    let manager;
    let mockLspClient;
    (0, vitest_1.beforeEach)(() => {
        manager = new standard_language_manager_1.StandardLanguageManager();
        mockLspClient = {
            initialize: vitest_1.vi.fn(),
            getSymbols: vitest_1.vi.fn(),
            getHover: vitest_1.vi.fn(),
            getDefinition: vitest_1.vi.fn(),
            findReferences: vitest_1.vi.fn(),
            getCompletion: vitest_1.vi.fn(),
            shutdown: vitest_1.vi.fn(),
            isServerRunning: vitest_1.vi.fn().mockReturnValue(true),
            on: vitest_1.vi.fn(),
        };
        vitest_1.vi.mocked(language_server_client_1.LanguageClient).mockImplementation(() => mockLspClient);
    });
    (0, vitest_1.it)("should initialize correctly", async () => {
        await manager.initialize();
        (0, vitest_1.expect)(manager.getCapabilities().supportsConcurrency).toBe(false);
    });
    (0, vitest_1.it)("should create and initialize a new LSP client", async () => {
        const filePath = "/test/app.ts";
        const client = await manager["getOrCreateLanguageClient"](filePath);
        (0, vitest_1.expect)(client).toBeDefined();
        (0, vitest_1.expect)(mockLspClient.initialize).toHaveBeenCalled();
    });
    (0, vitest_1.it)("should get symbols for a file", async () => {
        const filePath = "/test/app.ts";
        const mockSymbols = [{ name: "MyClass", kind: 5 }];
        mockLspClient.getSymbols.mockResolvedValue(mockSymbols);
        const symbols = await manager.getSymbols(filePath);
        (0, vitest_1.expect)(symbols).toEqual(mockSymbols);
        (0, vitest_1.expect)(mockLspClient.getSymbols).toHaveBeenCalled();
    });
    (0, vitest_1.it)("should get hover for a file", async () => {
        const filePath = "/test/app.ts";
        const position = { line: 1, character: 1 };
        const mockHover = { contents: "class MyClass" };
        mockLspClient.getHover.mockResolvedValue(mockHover);
        const hover = await manager.getHover(filePath, position);
        (0, vitest_1.expect)(hover).toEqual(mockHover);
        (0, vitest_1.expect)(mockLspClient.getHover).toHaveBeenCalled();
    });
    (0, vitest_1.it)("should get definition for a file", async () => {
        const filePath = "/test/app.ts";
        const position = { line: 1, character: 1 };
        const mockDefinition = [
            {
                uri: "file:///test/app.ts",
                range: {
                    start: { line: 0, character: 0 },
                    end: { line: 0, character: 5 },
                },
            },
        ];
        mockLspClient.getDefinition.mockResolvedValue(mockDefinition);
        const definition = await manager.getDefinition(filePath, position);
        (0, vitest_1.expect)(definition).toEqual(mockDefinition);
        (0, vitest_1.expect)(mockLspClient.getDefinition).toHaveBeenCalled();
    });
    (0, vitest_1.it)("should find references for a file", async () => {
        const filePath = "/test/app.ts";
        const position = { line: 1, character: 1 };
        const mockReferences = [
            {
                uri: "file:///test/app.ts",
                range: {
                    start: { line: 1, character: 1 },
                    end: { line: 1, character: 6 },
                },
            },
        ];
        mockLspClient.findReferences.mockResolvedValue(mockReferences);
        const references = await manager.findReferences(filePath, position);
        (0, vitest_1.expect)(references).toEqual(mockReferences);
        (0, vitest_1.expect)(mockLspClient.findReferences).toHaveBeenCalled();
    });
    (0, vitest_1.it)("should get completion for a file", async () => {
        const filePath = "/test/app.ts";
        const position = { line: 1, character: 1 };
        const mockCompletion = [{ label: "MyClass", kind: 7 }];
        mockLspClient.getCompletion.mockResolvedValue(mockCompletion);
        const completion = await manager.getCompletion(filePath, position);
        (0, vitest_1.expect)(completion).toEqual(mockCompletion);
        (0, vitest_1.expect)(mockLspClient.getCompletion).toHaveBeenCalled();
    });
    (0, vitest_1.it)("should shutdown all clients", async () => {
        await manager["getOrCreateLanguageClient"]("/test/app.ts");
        await manager.shutdown();
        (0, vitest_1.expect)(mockLspClient.shutdown).toHaveBeenCalled();
    });
});
