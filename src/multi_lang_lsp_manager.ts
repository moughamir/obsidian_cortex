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

  async getOrCreateLSPClient(filePath: string, rootUri?: string): Promise<LSPClient | null> {
    const ext = path.extname(filePath);
    const languageId = this.fileExtensionMap.get(ext);

    if (!languageId) {
      console.warn(`No LSP configuration found for extension: ${ext}`);
      return null;
    }

    if (this.lspClients.has(languageId)) {
      const existingClient = this.lspClients.get(languageId)!;
      if (existingClient.isServerRunning()) {
        return existingClient;
      } else {
        // Remove dead client and create a new one
        this.lspClients.delete(languageId);
      }
    }

    const config = LSP_CONFIGS[languageId];
    if (!config) {
      console.warn(`LSP config not found for language: ${languageId}`);
      return null;
    }

    try {
      const client = new LSPClient(config);
      
      // Set up error handling
      client.on('serverExit', () => {
        console.warn(`LSP server for ${languageId} exited, removing from cache`);
        this.lspClients.delete(languageId);
      });
      
      this.lspClients.set(languageId, client);
      
      // Initialize the client
      const workspaceRoot = rootUri || `file://${process.cwd()}`;
      await client.initialize(workspaceRoot);
      
      console.log(`Successfully initialized LSP client for ${languageId}`);
      return client;
    } catch (error) {
      console.error(`Failed to initialize LSP client for ${languageId}:`, error);
      this.lspClients.delete(languageId);
      return null;
    }
  }

  // Method to get LSP client without creating if not exists
  getLspClient(languageId: string): LSPClient | undefined {
    return this.lspClients.get(languageId);
  }

  async getSymbols(filePath: string, rootUri?: string): Promise<LSPSymbol[]> {
    const client = await this.getOrCreateLSPClient(filePath, rootUri);
    if (!client) {
      return [];
    }

    const fileUri = `file://${path.resolve(filePath)}`;
    const fileHash = await this.getFileHash(filePath);
    const cacheKey = `${fileUri}:symbols`;

    // Check cache first
    const cached = this.symbolCache.get(cacheKey);
    if (cached && cached.hash === fileHash) {
      return cached.symbols;
    }

    try {
      // Open the document first
      const content = await fs.readFile(filePath, 'utf-8');
      await client.openDocument(fileUri, content);
      
      const symbols = await client.getSymbols(fileUri);
      this.symbolCache.set(cacheKey, { hash: fileHash, symbols });
      
      // Close the document after getting symbols
      await client.closeDocument(fileUri);
      
      return symbols;
    } catch (error) {
      console.error(`Failed to get symbols for ${filePath}:`, error);
      return [];
    }
  }

  async getHover(filePath: string, position: any, rootUri?: string): Promise<any> {
    const client = await this.getOrCreateLSPClient(filePath, rootUri);
    if (!client) {
      return null;
    }

    const fileUri = `file://${path.resolve(filePath)}`;
    try {
      // Open the document first
      const content = await fs.readFile(filePath, 'utf-8');
      await client.openDocument(fileUri, content);
      
      const hover = await client.getHover(fileUri, position);
      
      // Close the document after getting hover
      await client.closeDocument(fileUri);
      
      return hover;
    } catch (error) {
      console.error(`Failed to get hover in ${filePath}:`, error);
      return null;
    }
  }

  async getDefinition(filePath: string, position: any, rootUri?: string): Promise<any> {
    const client = await this.getOrCreateLSPClient(filePath, rootUri);
    if (!client) {
      return null;
    }

    const fileUri = `file://${path.resolve(filePath)}`;
    try {
      // Open the document first
      const content = await fs.readFile(filePath, 'utf-8');
      await client.openDocument(fileUri, content);
      
      const definition = await client.getDefinition(fileUri, position);
      
      // Close the document after getting definition
      await client.closeDocument(fileUri);
      
      return definition;
    } catch (error) {
      console.error(`Failed to get definition in ${filePath}:`, error);
      return null;
    }
  }

  async findReferences(filePath: string, position: any, rootUri?: string): Promise<any> {
    const client = await this.getOrCreateLSPClient(filePath, rootUri);
    if (!client) {
      return null;
    }

    const fileUri = `file://${path.resolve(filePath)}`;
    try {
      // Open the document first
      const content = await fs.readFile(filePath, 'utf-8');
      await client.openDocument(fileUri, content);
      
      const references = await client.findReferences(fileUri, position);
      
      // Close the document after getting references
      await client.closeDocument(fileUri);
      
      return references;
    } catch (error) {
      console.error(`Failed to find references in ${filePath}:`, error);
      return null;
    }
  }

  async getCompletion(filePath: string, position: any, rootUri?: string): Promise<any[]> {
    const client = await this.getOrCreateLSPClient(filePath, rootUri);
    if (!client) {
      return [];
    }

    const fileUri = `file://${path.resolve(filePath)}`;
    try {
      // Open the document first
      const content = await fs.readFile(filePath, 'utf-8');
      await client.openDocument(fileUri, content);
      
      const completion = await client.getCompletion(fileUri, position);
      
      // Close the document after getting completion
      await client.closeDocument(fileUri);
      
      return completion;
    } catch (error) {
      console.error(`Failed to get completion in ${filePath}:`, error);
      return [];
    }
  }

  getAvailableLanguages(): string[] {
    return Object.keys(LSP_CONFIGS);
  }

  async shutdownAll(): Promise<void> {
    const shutdownPromises = Array.from(this.lspClients.values()).map(client => 
      client.shutdown().catch(error => 
        console.warn('Error shutting down LSP client:', error)
      )
    );
    
    await Promise.all(shutdownPromises);
    this.lspClients.clear();
    console.log('All LSP clients shut down');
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

  async getFileHash(filePath: string): Promise<string> {
    const source = await fs.readFile(filePath, "utf-8");
    return createHash("sha256").update(source).digest("hex");
  }

  getCacheStats(): any {
    const runningClients = Array.from(this.lspClients.entries())
      .filter(([_, client]) => client.isServerRunning())
      .map(([lang, _]) => lang);
      
    return {
      symbolCacheSize: this.symbolCache.size,
      totalClients: this.lspClients.size,
      runningClients: runningClients.length,
      runningLanguages: runningClients,
      availableLanguages: this.getAvailableLanguages(),
    };
  }
}
