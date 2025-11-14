"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const cortex_server_1 = require("../src/application/servers/cortex_server");
(0, vitest_1.describe)("CortexServer", () => {
    let server;
    let mockLanguageManager;
    (0, vitest_1.beforeEach)(() => {
        mockLanguageManager = {
            getAvailableLanguages: vitest_1.vi.fn(),
            getCapabilities: vitest_1.vi.fn(),
            getLanguageCapabilities: vitest_1.vi.fn(),
            initialize: vitest_1.vi.fn(),
            shutdown: vitest_1.vi.fn(),
            getSymbols: vitest_1.vi.fn(),
            getHover: vitest_1.vi.fn(),
            getDefinition: vitest_1.vi.fn(),
            findReferences: vitest_1.vi.fn(),
            getCompletion: vitest_1.vi.fn(),
            getCacheStats: vitest_1.vi.fn(),
            clearCache: vitest_1.vi.fn(),
            updateConfig: vitest_1.vi.fn(),
        };
        server = new cortex_server_1.CortexServer(mockLanguageManager);
    });
    (0, vitest_1.it)("should initialize correctly", () => {
        (0, vitest_1.expect)(server).toBeInstanceOf(cortex_server_1.CortexServer);
    });
    (0, vitest_1.it)("should register and call a tool", async () => {
        const toolHandler = vitest_1.vi.fn().mockResolvedValue({ success: true });
        server.registerTool("my_tool", toolHandler, {});
        const result = await server.handleRequest({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: {
                name: "my_tool",
                arguments: { arg1: "value1" },
            },
        });
        (0, vitest_1.expect)(toolHandler).toHaveBeenCalledWith({ arg1: "value1" });
        (0, vitest_1.expect)(result.result).toEqual({ success: true });
    });
    (0, vitest_1.it)("should handle unknown tool calls", async () => {
        const result = await server.handleRequest({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: {
                name: "unknown_tool",
                arguments: {},
            },
        });
        (0, vitest_1.expect)(result.error).toBeDefined();
        (0, vitest_1.expect)(result.error?.message).toContain("Tool unknown_tool not found");
    });
    (0, vitest_1.it)("should handle initialize request", async () => {
        const result = await server.handleRequest({
            jsonrpc: "2.0",
            id: 1,
            method: "initialize",
            params: {},
        });
        (0, vitest_1.expect)(result.result.serverInfo.name).toBe("obsidian-cortex-server");
    });
});
