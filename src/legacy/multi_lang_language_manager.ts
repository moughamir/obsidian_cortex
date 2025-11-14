// ============================================================================
// Multi Language LSP Manager - Refactored with SOLID Principles
// ============================================================================
import * as fs from "fs/promises";
import * as path from "path";
import { createHash } from "crypto";
import { LSPSymbol } from "./core_types";
import { LSPClient } from "./lsp_client";
import { LSP_CONFIGS } from "./lsp_config";
import { BaseManager, ManagerConfig } from "./abstractions/base_manager";
import { documentLifecycle } from "./utils/document_lifecycle";
import { ErrorHandler, AppError, ErrorType } from "./utils/error_handler";
import { DEFAULT_CONFIG } from "./utils/constants";

export interface LSPManagerConfig extends ManagerConfig {
  requestTimeout?: number;
  maxRetries?: number;
}

export class MultiLanguageLSPManager extends BaseManager<LSPSymbol[]> {
  private lspClients: Map<string, LSPClient> = new Map();
  private fileExtensionMap: Map<string, string> = new Map();

  constructor(config: LSPManagerConfig = {}) {
    super({
      enableCaching: true,
      cacheSize: DEFAULT_CONFIG.CACHE_MAX_SIZE,
      enableLogging: true,
      ...config,
    });
  }

  // Template method implementation - SOLID Open/Closed Principle
  protected async doInitialize(): Promise<void> {
    this.buildFileExtensionMap();
    this.setupEventHandlers();
  }

  private buildFileExtensionMap(): void {
    for (const [langId, config] of Object.entries(LSP_CONFIGS)) {
      for (const ext of config.fileExtensions) {
        this.fileExtensionMap.set(ext, langId);
      }
    }
  }

  private setupEventHandlers(): void {
    this.on('error', (error) => {
      this.log(`LSP Manager error: ${error.message}`);
    });
  }

  // Helper method to get language from file path
  private getLanguageFromPath(filePath: string): string {
    const ext = path.extname(filePath);
    return this.fileExtensionMap.get(ext) || 'unknown';
  }

  async getOrCreateLSPClient(filePath: string, rootUri?: string): Promise<LSPClient | null> {
    const ext = path.extname(filePath);
    const languageId = this.fileExtensionMap.get(ext);

    if (!languageId) {
      this.log(`No LSP configuration found for extension: ${ext}`);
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

    return await this.createLSPClient(languageId, rootUri);
  }

  private async createLSPClient(languageId: string, rootUri?: string): Promise<LSPClient | null> {
    const config = LSP_CONFIGS[languageId];
    if (!config) {
      ErrorHandler.getInstance().handleError(
        new AppError(
          `No LSP configuration found for language: ${languageId}`, 
          ErrorType.VALIDATION_ERROR,
          { operation: 'create_lsp_client', languageId }
        ),
        { operation: 'create_lsp_client', languageId }
      );
      return null;
    }

    try {
      const client = new LSPClient(config);
      
      // Set up error handling
      client.on('serverExit', () => {
        this.log(`LSP server for ${languageId} exited, removing from cache`);
        this.lspClients.delete(languageId);
      });
      
      this.lspClients.set(languageId, client);
      
      // Initialize the client
      const workspaceRoot = rootUri || `file://${process.cwd()}`;
      await client.initialize(workspaceRoot);
      
      this.log(`Successfully initialized LSP client for ${languageId}`);
      return client;
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, { operation: 'create_lsp_client', languageId });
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

    const fileHash = await this.getFileHash(filePath);
    const cacheKey = `${filePath}:symbols`;

    // Use inherited caching mechanism - DRY principle
    return await this.getCachedOrCompute(
      cacheKey,
      async () => {
        return await documentLifecycle.withDocument(
          client,
          filePath,
          async (fileUri) => {
            try {
              return await client.getSymbols(fileUri);
            } catch (error) {
              ErrorHandler.getInstance().handleError(error, { 
                filePath, 
                operation: 'get_symbols',
                languageId: this.getLanguageFromPath(filePath)
              });
              return [];
            }
          }
        );
      },
      fileHash
    );
  }

  // Alias method for backward compatibility with tests
  async getSymbolsForFile(filePath: string, rootUri?: string): Promise<LSPSymbol[]> {
    return await this.getSymbols(filePath, rootUri);
  }

  async getHover(filePath: string, position: any, rootUri?: string): Promise<any> {
    const client = await this.getOrCreateLSPClient(filePath, rootUri);
    if (!client) {
      return null;
    }

    return await documentLifecycle.withDocument(
      client,
      filePath,
      async (fileUri) => {
        try {
          return await client.getHover(fileUri, position);
        } catch (error) {
          ErrorHandler.getInstance().handleError(error, { filePath, operation: 'get_hover' });
          return null;
        }
      }
    );
  }

  async getDefinition(filePath: string, position: any, rootUri?: string): Promise<any> {
    const client = await this.getOrCreateLSPClient(filePath, rootUri);
    if (!client) {
      return null;
    }

    return await documentLifecycle.withDocument(
      client,
      filePath,
      async (fileUri) => {
        try {
          return await client.getDefinition(fileUri, position);
        } catch (error) {
          ErrorHandler.getInstance().handleError(error, { filePath, operation: 'get_definition' });
          return null;
        }
      }
    );
  }

  async findReferences(filePath: string, position: any, rootUri?: string): Promise<any> {
    const client = await this.getOrCreateLSPClient(filePath, rootUri);
    if (!client) {
      return null;
    }

    return await documentLifecycle.withDocument(
      client,
      filePath,
      async (fileUri) => {
        try {
          return await client.findReferences(fileUri, position);
        } catch (error) {
          ErrorHandler.getInstance().handleError(error, { filePath, operation: 'find_references' });
          return null;
        }
      }
    );
  }

  async getCompletion(filePath: string, position: any, rootUri?: string): Promise<any[]> {
    const client = await this.getOrCreateLSPClient(filePath, rootUri);
    if (!client) {
      return [];
    }

    return await documentLifecycle.withDocument(
      client,
      filePath,
      async (fileUri) => {
        try {
          return await client.getCompletion(fileUri, position);
        } catch (error) {
          ErrorHandler.getInstance().handleError(error, { filePath, operation: 'get_completion' });
          return [];
        }
      }
    );
  }

  getAvailableLanguages(): string[] {
    return Object.keys(LSP_CONFIGS);
  }

  async shutdownAll(): Promise<void> {
    const shutdownPromises = Array.from(this.lspClients.values()).map(client => 
      client.shutdown().catch(error => 
        this.log(`Error shutting down LSP client: ${error.message}`)
      )
    );
      
    await Promise.all(shutdownPromises);
    this.lspClients.clear();
    this.log('All LSP clients shut down');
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
    try {
      const source = await fs.readFile(filePath, "utf-8");
      return createHash("sha256").update(source).digest("hex");
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, { filePath, operation: 'get_file_hash' });
      return '';
    }
  }

  getCacheStats(): any {
    const runningClients = Array.from(this.lspClients.entries())
      .filter(([_, client]) => client.isServerRunning())
      .map(([lang, _]) => lang);
      
    return {
      symbolCacheSize: this.cache.size,
      totalClients: this.lspClients.size,
      runningClients: runningClients.length,
      runningLanguages: runningClients,
      cacheMetrics: this.getCacheMetrics(),
    };
  }
}
