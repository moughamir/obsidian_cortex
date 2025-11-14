// ============================================================================
// Base Language Manager - Shared implementation for all Language Server managers
// ============================================================================

import * as fs from "fs/promises";
import * as path from "path";
import { createHash } from "crypto";
import { LanguageSymbol } from "../../core/domain/types";
import { 
  LanguageManager, 
  LanguageManagerConfig, 
  LanguagePosition, 
  LanguageManagerCapabilities,
  LanguageManagerStats 
} from "./language_manager_interface";
import { LanguageClient } from "../../../infrastructure/lsp/language_server_client";
import { Language_CONFIGS } from "../../../infrastructure/lsp/language_server_config";
import { BaseManager } from "../../abstractions/base_manager";
import { documentLifecycle } from "../../../shared/utils/document_lifecycle";
import { ErrorHandler, AppError, ErrorType } from "../../../shared/utils/error_handler";
import { DEFAULT_CONFIG } from "../../../shared/utils/constants";

export abstract class BaseLanguageManager extends BaseManager<LanguageSymbol[]> implements LanguageManager {
  protected lspClients: Map<string, LanguageClient> = new Map();
  protected fileExtensionMap: Map<string, string> = new Map();
  protected config: LanguageManagerConfig;

  constructor(config: LanguageManagerConfig = {}) {
    super({
      enableCaching: config.enableCaching ?? true,
      cacheSize: config.cacheSize ?? DEFAULT_CONFIG.CACHE_MAX_SIZE,
      enableLogging: config.enableLogging ?? true,
    });
    
    this.config = {
      requestTimeout: DEFAULT_CONFIG.Language_REQUEST_TIMEOUT,
      maxRetries: DEFAULT_CONFIG.Language_MAX_RETRIES,
      ...config,
    };
  }

  async initialize(): Promise<void> {
    await super.initialize();
    this.buildFileExtensionMap();
    this.setupEventHandlers();
    await this.doInitialize();
  }

  protected abstract doInitialize(): Promise<void>;

  private buildFileExtensionMap(): void {
    for (const [langId, config] of Object.entries(Language_CONFIGS)) {
      for (const ext of config.fileExtensions) {
        this.fileExtensionMap.set(ext, langId);
      }
    }
  }

  private setupEventHandlers(): void {
    this.on('error', (error) => {
      this.log(`Language Manager error: ${error.message}`);
    });
  }

  // Core Language operations
  async getSymbols(filePath: string, rootUri?: string): Promise<LanguageSymbol[]> {
    const cacheKey = `symbols:${filePath}`;
    const fileHash = await this.getFileHash(filePath);

    // Try cache first
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return cached;
    }

    // Execute and cache result
    const client = await this.getOrCreateLanguageClient(filePath, rootUri);
    if (!client) {
      return [];
    }

    const result = await documentLifecycle.withDocument(
      client,
      filePath,
      async (fileUri) => {
        try {
          return await client.getSymbols(fileUri);
        } catch (error) {
          ErrorHandler.getInstance().handleError(error, { 
            filePath, 
            operation: 'get_symbols' 
          });
          return [];
        }
      }
    );

    // Cache the result
    this.cache.set(cacheKey, result);
    return result;
  }

  async getHover(filePath: string, position: LanguagePosition, rootUri?: string): Promise<any> {
    const client = await this.getOrCreateLanguageClient(filePath, rootUri);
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
          ErrorHandler.getInstance().handleError(error, { 
            filePath, 
            operation: 'get_hover' 
          });
          return null;
        }
      }
    );
  }

  async getDefinition(filePath: string, position: LanguagePosition, rootUri?: string): Promise<any> {
    const client = await this.getOrCreateLanguageClient(filePath, rootUri);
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
          ErrorHandler.getInstance().handleError(error, { 
            filePath, 
            operation: 'get_definition' 
          });
          return null;
        }
      }
    );
  }

  async findReferences(filePath: string, position: LanguagePosition, rootUri?: string): Promise<any> {
    const client = await this.getOrCreateLanguageClient(filePath, rootUri);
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
          ErrorHandler.getInstance().handleError(error, { 
            filePath, 
            operation: 'find_references' 
          });
          return null;
        }
      }
    );
  }

  async getCompletion(filePath: string, position: LanguagePosition, rootUri?: string): Promise<any[]> {
    const client = await this.getOrCreateLanguageClient(filePath, rootUri);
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
          ErrorHandler.getInstance().handleError(error, { 
            filePath, 
            operation: 'get_completion' 
          });
          return [];
        }
      }
    );
  }

  // Language management
  getAvailableLanguages(): string[] {
    return Object.keys(Language_CONFIGS);
  }

  async getLanguageCapabilities(languageId: string): Promise<any> {
    const client = this.lspClients.get(languageId);
    if (client) {
      return client.getCapabilities();
    }
    // Fallback to config if client not initialized yet
    return (
      Language_CONFIGS[languageId]?.initializationOptions ||
      Language_CONFIGS[languageId]?.settings ||
      {}
    );
  }

  // Cache and stats
  getCacheStats(): LanguageManagerStats {
    const runningClients = Array.from(this.lspClients.entries())
      .filter(([_, client]) => client.isServerRunning())
      .map(([lang, _]) => lang);
      
    return {
      totalClients: this.lspClients.size,
      runningClients: runningClients.length,
      runningLanguages: runningClients,
      cacheMetrics: this.getCacheMetrics(),
    };
  }

  async shutdown(): Promise<void> {
    const shutdownPromises = Array.from(this.lspClients.values()).map(client => 
      client.shutdown().catch(error => 
        this.log(`Error shutting down Language client: ${error.message}`)
      )
    );
      
    await Promise.all(shutdownPromises);
    this.lspClients.clear();
    this.log('All Language clients shut down');
  }

  // Configuration
  abstract getCapabilities(): LanguageManagerCapabilities;

  updateConfig(config: Partial<LanguageManagerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  // Protected helper methods
  protected getLanguageFromPath(filePath: string): string {
    const ext = path.extname(filePath);
    return this.fileExtensionMap.get(ext) || 'unknown';
  }

  protected async getOrCreateLanguageClient(filePath: string, rootUri?: string): Promise<LanguageClient | null> {
    const ext = path.extname(filePath);
    const languageId = this.fileExtensionMap.get(ext);

    if (!languageId) {
      this.log(`No Language configuration found for extension: ${ext}`);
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

    return await this.createLanguageClient(languageId, rootUri);
  }

  protected async createLanguageClient(languageId: string, rootUri?: string): Promise<LanguageClient | null> {
    const config = Language_CONFIGS[languageId];
    if (!config) {
      ErrorHandler.getInstance().handleError(
        new AppError(
          `No Language configuration found for language: ${languageId}`, 
          ErrorType.VALIDATION_ERROR,
          { operation: 'create_lsp_client', languageId }
        ),
        { operation: 'create_lsp_client', languageId }
      );
      return null;
    }

    try {
      const client = new LanguageClient(config);
      
      // Set up error handling
      client.on('serverExit', () => {
        this.log(`Language server for ${languageId} exited, removing from cache`);
        this.lspClients.delete(languageId);
      });
      
      this.lspClients.set(languageId, client);
      
      // Initialize the client
      const workspaceRoot = rootUri || `file://${process.cwd()}`;
      await client.initialize(workspaceRoot);
      
      this.log(`Successfully initialized Language client for ${languageId}`);
      return client;
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, { 
        operation: 'create_lsp_client', 
        languageId 
      });
      this.lspClients.delete(languageId);
      return null;
    }
  }

  protected getLspClient(languageId: string): LanguageClient | undefined {
    return this.lspClients.get(languageId);
  }

  protected async getFileHash(filePath: string): Promise<string> {
    try {
      const source = await fs.readFile(filePath, "utf-8");
      return createHash("sha256").update(source).digest("hex");
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, { 
        filePath, 
        operation: 'get_file_hash' 
      });
      return '';
    }
  }
}
