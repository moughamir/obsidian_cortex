import { describe, it, expect, beforeEach, vi } from "vitest";
import { StandardLanguageManager } from "../src/core/services/managers/standard_language_manager";
import { LanguageClient } from "../src/infrastructure/lsp/language_server_client";

vi.mock("../src/infrastructure/lsp/language_server_client");

describe("StandardLanguageManager", () => {
  let manager: StandardLanguageManager;
  let mockLspClient: any;

  beforeEach(() => {
    manager = new StandardLanguageManager();
    mockLspClient = {
      initialize: vi.fn(),
      getSymbols: vi.fn(),
      getHover: vi.fn(),
      getDefinition: vi.fn(),
      findReferences: vi.fn(),
      getCompletion: vi.fn(),
      shutdown: vi.fn(),
      isServerRunning: vi.fn().mockReturnValue(true),
      on: vi.fn(),
    };
    vi.mocked(LanguageClient).mockImplementation(() => mockLspClient);
  });

  it("should initialize correctly", async () => {
    await manager.initialize();
    expect(manager.getCapabilities().supportsConcurrency).toBe(false);
  });

  it("should create and initialize a new LSP client", async () => {
    const filePath = "/test/app.ts";
    const client = await manager["getOrCreateLanguageClient"](filePath);
    expect(client).toBeDefined();
    expect(mockLspClient.initialize).toHaveBeenCalled();
  });

  it("should get symbols for a file", async () => {
    const filePath = "/test/app.ts";
    const mockSymbols = [{ name: "MyClass", kind: 5 }];
    mockLspClient.getSymbols.mockResolvedValue(mockSymbols);

    const symbols = await manager.getSymbols(filePath);
    expect(symbols).toEqual(mockSymbols);
    expect(mockLspClient.getSymbols).toHaveBeenCalled();
  });

  it("should get hover for a file", async () => {
    const filePath = "/test/app.ts";
    const position = { line: 1, character: 1 };
    const mockHover = { contents: "class MyClass" };
    mockLspClient.getHover.mockResolvedValue(mockHover);

    const hover = await manager.getHover(filePath, position);
    expect(hover).toEqual(mockHover);
    expect(mockLspClient.getHover).toHaveBeenCalled();
  });

  it("should get definition for a file", async () => {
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
    expect(definition).toEqual(mockDefinition);
    expect(mockLspClient.getDefinition).toHaveBeenCalled();
  });

  it("should find references for a file", async () => {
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
    expect(references).toEqual(mockReferences);
    expect(mockLspClient.findReferences).toHaveBeenCalled();
  });

  it("should get completion for a file", async () => {
    const filePath = "/test/app.ts";
    const position = { line: 1, character: 1 };
    const mockCompletion = [{ label: "MyClass", kind: 7 }];
    mockLspClient.getCompletion.mockResolvedValue(mockCompletion);

    const completion = await manager.getCompletion(filePath, position);
    expect(completion).toEqual(mockCompletion);
    expect(mockLspClient.getCompletion).toHaveBeenCalled();
  });

  it("should shutdown all clients", async () => {
    await manager["getOrCreateLanguageClient"]("/test/app.ts");
    await manager.shutdown();
    expect(mockLspClient.shutdown).toHaveBeenCalled();
  });
});
