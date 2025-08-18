// ============================================================================
// Multi Language LSP Manager
// ============================================================================
import { EventEmitter } from "events";
import * as fs from "fs/promises";
import * as path from "path";
import { createHash } from "crypto";
import { LSPSymbol } from "./core_types";
import { LSPClient } from "./lsp_client";
import { LSP_CONFIGS } from "./lsp_config";

export class MultiLanguageLSPManager {
  private lspClients: Map<string, LSPClient> = new Map();
  private fileExtensionMap: Map<string, string> = new Map();
  private symbolCache: Map<string, { hash: string; symbols: LSPSymbol[] }> =
    new Map();

  constructor() {
    this.buildFileExtensionMap();
  }

  private buildFileExtensionMap() {
    for (const [langId, config] of Object.entries(LSP_CONFIGS)) {
      for (const ext of config.fileExtensions) {
        this.fileExtensionMap.set(ext, langId);
      }
    }
  }

  async getOrCreateLSPClient(filePath: string): Promise<LSPClient | null> {
    const ext = path.extname(filePath);
    const languageId = this.fileExtensionMap.get(ext);

    if (!languageId) {
      console.warn(`No LSP configuration found for extension: ${ext}`);
      return null;
    }

    if (this.lspClients.has(languageId)) {
      return this.lspClients.get(languageId)!;
    }

    const config = LSP_CONFIGS[languageId];
    if (!config) {
      console.warn(`LSP config not found for language: ${languageId}`);
      return null;
    }

    const client = new LSPClient(config);
    this.lspClients.set(languageId, client); // Add client to map immediately

    try {
      // Use the directory of the file for initialization
      await client.initialize("file://" + path.dirname(filePath));
      return client;
    } catch (error) {
      console.error(`Failed to initialize LSP for ${languageId}:`, error);
      this.lspClients.delete(languageId); // Remove if initialization fails
      return null;
    }
  }

  // Method to get LSP client without creating if not exists
  getLspClient(languageId: string): LSPClient | undefined {
    return this.lspClients.get(languageId);
  }

  async getSymbolsForFile(filePath: string): Promise<LSPSymbol[]> {
    try {
      // Read file content and generate hash
      const source = await fs.readFile(filePath, "utf-8");
      const contentHash = createHash("sha256").update(source).digest("hex");

      // Check cache first
      const cached = this.symbolCache.get(filePath);
      if (cached && cached.hash === contentHash) {
        console.log(`LSP cache hit for ${filePath}`);
        return cached.symbols;
      }

      // Get symbols from LSP if not cached or content changed
      const client = await this.getOrCreateLSPClient(filePath);
      if (!client) return [];

      const symbols = await client.getSymbols(`file://${filePath}`);

      // Cache the result
      this.symbolCache.set(filePath, { hash: contentHash, symbols });
      console.log(`LSP symbols fetched and cached for ${filePath}`);

      return symbols;
    } catch (error) {
      console.error(`Failed to get symbols for ${filePath}:`, error);
      return [];
    }
  }

  async getAllSupportedLanguages(): Promise<string[]> {
    return Object.keys(LSP_CONFIGS);
  }

  async getLanguageCapabilities(languageId: string): Promise<any> {
    const client = this.lspClients.get(languageId);
    if (client) {
      return client.getCapabilities();
    }
    // Fallback to config if client not initialized yet
    return (
      LSP_CONFIGS[languageId]?.initializationOptions ||
      LSP_CONFIGS[languageId]?.settings ||
      {}
    );
  }

  /**
   * Clear the LSP symbol cache
   */
  clearSymbolCache(): void {
    this.symbolCache.clear();
    console.log("LSP symbol cache cleared");
  }

  /**
   * Get LSP cache statistics
   */
  getSymbolCacheStats(): { size: number; entries: string[] } {
    return {
      size: this.symbolCache.size,
      entries: Array.from(this.symbolCache.keys()),
    };
  }
}
