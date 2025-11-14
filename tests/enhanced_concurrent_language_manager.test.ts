import { describe, it, expect, beforeEach, vi } from "vitest";
import { EnhancedConcurrentLanguageManager } from "../src/core/services/managers/enhanced_concurrent_language_manager";
import { LanguageClient } from "../src/infrastructure/lsp/language_server_client";
import { getThreadPool } from "../src/infrastructure/workers/thread_pool_manager";

vi.mock("../src/infrastructure/lsp/language_server_client");
vi.mock("../src/infrastructure/workers/thread_pool_manager");

describe("EnhancedConcurrentLanguageManager", () => {
  let manager: EnhancedConcurrentLanguageManager;
  let mockLspClient: any;
  let mockThreadPool: any;

  beforeEach(() => {
    mockThreadPool = {
      executeConcurrent: vi.fn(),
      executeTask: vi.fn(),
    };
    vi.mocked(getThreadPool).mockReturnValue(mockThreadPool);

    manager = new EnhancedConcurrentLanguageManager({ maxConcurrency: 2 });

    mockLspClient = {
      initialize: vi.fn(),
      getSymbols: vi.fn(),
      shutdown: vi.fn(),
      isServerRunning: vi.fn().mockReturnValue(true),
      on: vi.fn(),
    };
    vi.mocked(LanguageClient).mockImplementation(() => mockLspClient);
  });

  it("should initialize correctly", async () => {
    await manager.initialize();
    const capabilities = manager.getCapabilities();
    expect(capabilities.supportsConcurrency).toBe(true);
    expect(capabilities.maxConcurrency).toBe(2);
  });

  it("should get symbols concurrently", async () => {
    const filePaths = ["/test/app.ts", "/test/utils.ts"];
    const mockSymbols1 = [{ name: "MyClass", kind: 5 }];
    const mockSymbols2 = [{ name: "myFunction", kind: 12 }];
    
    mockThreadPool.executeConcurrent.mockResolvedValue([
      { symbols: mockSymbols1 },
      { symbols: mockSymbols2 },
    ]);

    const symbolMap = await manager.getSymbolsConcurrent(filePaths);
    
    expect(symbolMap.get("/test/app.ts")).toEqual(mockSymbols1);
    expect(symbolMap.get("/test/utils.ts")).toEqual(mockSymbols2);
    expect(mockThreadPool.executeConcurrent).toHaveBeenCalled();
  });

  it("should fallback to single-threaded getSymbols when concurrent fails", async () => {
    const filePath = "/test/app.ts";
    const mockSymbols = [{ name: "MyClass", kind: 5 }];

    mockThreadPool.executeTask.mockRejectedValue(new Error("Worker failed"));
    mockLspClient.getSymbols.mockResolvedValue(mockSymbols);

    const symbols = await manager.getSymbols(filePath);
    expect(symbols).toEqual(mockSymbols);
    expect(mockLspClient.getSymbols).toHaveBeenCalled();
  });
});
