"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const enhanced_concurrent_language_manager_1 = require("../src/core/services/managers/enhanced_concurrent_language_manager");
const language_server_client_1 = require("../src/infrastructure/lsp/language_server_client");
const thread_pool_manager_1 = require("../src/infrastructure/workers/thread_pool_manager");
vitest_1.vi.mock("../src/infrastructure/lsp/language_server_client");
vitest_1.vi.mock("../src/infrastructure/workers/thread_pool_manager");
(0, vitest_1.describe)("EnhancedConcurrentLanguageManager", () => {
    let manager;
    let mockLspClient;
    let mockThreadPool;
    (0, vitest_1.beforeEach)(() => {
        mockThreadPool = {
            executeConcurrent: vitest_1.vi.fn(),
            executeTask: vitest_1.vi.fn(),
        };
        vitest_1.vi.mocked(thread_pool_manager_1.getThreadPool).mockReturnValue(mockThreadPool);
        manager = new enhanced_concurrent_language_manager_1.EnhancedConcurrentLanguageManager({ maxConcurrency: 2 });
        mockLspClient = {
            initialize: vitest_1.vi.fn(),
            getSymbols: vitest_1.vi.fn(),
            shutdown: vitest_1.vi.fn(),
            isServerRunning: vitest_1.vi.fn().mockReturnValue(true),
            on: vitest_1.vi.fn(),
        };
        vitest_1.vi.mocked(language_server_client_1.LanguageClient).mockImplementation(() => mockLspClient);
    });
    (0, vitest_1.it)("should initialize correctly", async () => {
        await manager.initialize();
        const capabilities = manager.getCapabilities();
        (0, vitest_1.expect)(capabilities.supportsConcurrency).toBe(true);
        (0, vitest_1.expect)(capabilities.maxConcurrency).toBe(2);
    });
    (0, vitest_1.it)("should get symbols concurrently", async () => {
        const filePaths = ["/test/app.ts", "/test/utils.ts"];
        const mockSymbols1 = [{ name: "MyClass", kind: 5 }];
        const mockSymbols2 = [{ name: "myFunction", kind: 12 }];
        mockThreadPool.executeConcurrent.mockResolvedValue([
            { symbols: mockSymbols1 },
            { symbols: mockSymbols2 },
        ]);
        const symbolMap = await manager.getSymbolsConcurrent(filePaths);
        (0, vitest_1.expect)(symbolMap.get("/test/app.ts")).toEqual(mockSymbols1);
        (0, vitest_1.expect)(symbolMap.get("/test/utils.ts")).toEqual(mockSymbols2);
        (0, vitest_1.expect)(mockThreadPool.executeConcurrent).toHaveBeenCalled();
    });
    (0, vitest_1.it)("should fallback to single-threaded getSymbols when concurrent fails", async () => {
        const filePath = "/test/app.ts";
        const mockSymbols = [{ name: "MyClass", kind: 5 }];
        mockThreadPool.executeTask.mockRejectedValue(new Error("Worker failed"));
        mockLspClient.getSymbols.mockResolvedValue(mockSymbols);
        const symbols = await manager.getSymbols(filePath);
        (0, vitest_1.expect)(symbols).toEqual(mockSymbols);
        (0, vitest_1.expect)(mockLspClient.getSymbols).toHaveBeenCalled();
    });
});
