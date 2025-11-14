import { describe, it, expect, beforeEach, vi } from "vitest";
import { CortexServer } from "../src/application/servers/cortex_server";
import { LanguageManager } from "../src/core/services/managers/language_manager_interface";

describe("CortexServer", () => {
  let server: CortexServer;
  let mockLanguageManager: LanguageManager;

  beforeEach(() => {
    mockLanguageManager = {
      getAvailableLanguages: vi.fn(),
      getCapabilities: vi.fn(),
      getLanguageCapabilities: vi.fn(),
      initialize: vi.fn(),
      shutdown: vi.fn(),
      getSymbols: vi.fn(),
      getHover: vi.fn(),
      getDefinition: vi.fn(),
      findReferences: vi.fn(),
      getCompletion: vi.fn(),
      getCacheStats: vi.fn(),
      clearCache: vi.fn(),
      updateConfig: vi.fn(),
    };
    server = new CortexServer(mockLanguageManager);
  });

  it("should initialize correctly", () => {
    expect(server).toBeInstanceOf(CortexServer);
  });

  it("should register and call a tool", async () => {
    const toolHandler = vi.fn().mockResolvedValue({ success: true });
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

    expect(toolHandler).toHaveBeenCalledWith({ arg1: "value1" });
    expect(result.result).toEqual({ success: true });
  });

  it("should handle unknown tool calls", async () => {
    const result = await server.handleRequest({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "unknown_tool",
        arguments: {},
      },
    });

    expect(result.error).toBeDefined();
    expect(result.error?.message).toContain("Tool unknown_tool not found");
  });

  it("should handle initialize request", async () => {
    const result = await server.handleRequest({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {},
    });

    expect(result.result.serverInfo.name).toBe("obsidian-cortex-server");
  });
});
