// ============================================================================
// Enhanced Concurrent Language Manager - Multi-threaded implementation
// ============================================================================

import * as path from "path";
import { v4 as uuidv4 } from "uuid";
import { BaseLanguageManager } from "./base_language_manager";
import { 
  ConcurrentLanguageManager as IConcurrentLanguageManager, 
  LanguageManagerConfig, 
  LanguageManagerCapabilities,
  LanguagePosition 
} from "./language_manager_interface";
import { LanguageSymbol, WorkerTask, ConcurrentLanguageOptions } from "../../core/domain/types";
import { getThreadPool } from "../../../infrastructure/workers/thread_pool_manager";
import { getCache, ThreadSafeCache } from "../../../infrastructure/cache/thread_safe_cache";
import { ErrorHandler } from "../../../shared/utils/error_handler";
import { DEFAULT_CONFIG } from "../../../shared/utils/constants";

export interface EnhancedConcurrentLanguageConfig extends LanguageManagerConfig {
  maxConcurrency?: number;
  cacheOptions?: {
    maxSize?: number;
    defaultTTL?: number;
  };
}

export class EnhancedConcurrentLanguageManager extends BaseLanguageManager implements IConcurrentLanguageManager {
  private threadPool = getThreadPool();
  private maxConcurrency: number;

  // Thread-safe caches for concurrent operations
  private concurrentSymbolCache: ThreadSafeCache<LanguageSymbol[]>;
  private definitionCache: ThreadSafeCache<any>;
  private referenceCache: ThreadSafeCache<any>;
  private hoverCache: ThreadSafeCache<any>;

  constructor(config: EnhancedConcurrentLanguageConfig = {}) {
    super(config);
    
    this.maxConcurrency = config.maxConcurrency || DEFAULT_CONFIG.THREAD_POOL_MAX_WORKERS;

    // Initialize thread-safe caches with error handling
    try {
      this.concurrentSymbolCache = getCache("lsp-symbols", config.cacheOptions);
      this.definitionCache = getCache("lsp-definitions", config.cacheOptions);
      this.referenceCache = getCache("lsp-references", config.cacheOptions);
      this.hoverCache = getCache("lsp-hover", config.cacheOptions);
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, { 
        operation: 'initialize_concurrent_manager',
        additionalInfo: { maxConcurrency: this.maxConcurrency }
      });
      throw error;
    }
  }

  protected async doInitialize(): Promise<void> {
    this.log("EnhancedConcurrentLanguageManager initialized with multi-threading support");
  }

  getCapabilities(): LanguageManagerCapabilities {
    return {
      supportsSymbols: true,
      supportsHover: true,
      supportsDefinition: true,
      supportsReferences: true,
      supportsCompletion: true,
      supportsConcurrency: true,
      maxConcurrency: this.maxConcurrency,
    };
  }

  // Enhanced getSymbols with caching and threading
  async getSymbols(filePath: string, rootUri?: string): Promise<LanguageSymbol[]> {
    // Check concurrent cache first
    const cached = await this.concurrentSymbolCache.get(filePath);
    if (cached) {
      return cached;
    }

    // Fall back to base implementation
    const symbols = await super.getSymbols(filePath, rootUri);
    
    // Cache the result
    await this.concurrentSymbolCache.set(filePath, symbols);
    
    return symbols;
  }

  // Concurrent symbol extraction for multiple files
  async getSymbolsConcurrent(
    filePaths: string[],
    rootUri?: string
  ): Promise<Map<string, LanguageSymbol[]>> {
    const tasks: WorkerTask[] = filePaths.map((filePath) => ({
      id: uuidv4(),
      type: "analyze_symbols",
      data: { filePath, rootUri },
      priority: 1,
    }));

    const results = await this.threadPool.executeConcurrent(
      tasks,
      this.maxConcurrency
    );
    const symbolMap = new Map<string, LanguageSymbol[]>();

    for (let i = 0; i < filePaths.length; i++) {
      const filePath = filePaths[i];
      const result = results[i] as any;

      if (result && result.symbols) {
        symbolMap.set(filePath, result.symbols as LanguageSymbol[]);
        // Cache the results
        await this.concurrentSymbolCache.set(filePath, result.symbols as LanguageSymbol[]);
      } else {
        // Fallback to regular Language call
        try {
          const symbols = await super.getSymbols(filePath, rootUri);
          symbolMap.set(filePath, symbols);
          await this.concurrentSymbolCache.set(filePath, symbols);
        } catch (error) {
          ErrorHandler.getInstance().handleError(error, {
            operation: 'get_symbols_concurrent_fallback',
            filePath,
            additionalInfo: { rootUri }
          });
          symbolMap.set(filePath, []);
        }
      }
    }

    return symbolMap;
  }

  // Concurrent definition lookup
  async getDefinitionsConcurrent(
    requests: Array<{
      filePath: string;
      position: LanguagePosition;
      rootUri?: string;
    }>
  ): Promise<Map<string, any[]>> {
    const tasks: WorkerTask[] = requests.map((req) => ({
      id: uuidv4(),
      type: "get_definitions",
      data: req,
      priority: 2,
    }));

    const results = await this.threadPool.executeConcurrent(
      tasks,
      this.maxConcurrency
    );
    const definitionMap = new Map<string, any[]>();

    for (let i = 0; i < requests.length; i++) {
      const request = requests[i];
      const result = results[i] as any;
      const key = `${request.filePath}:${request.position.line}:${request.position.character}`;

      if (result && result.definitions) {
        definitionMap.set(key, result.definitions);
        await this.definitionCache.set(key, result.definitions);
      } else {
        // Fallback to regular Language call
        try {
          const definitions = await super.getDefinition(
            request.filePath,
            request.position,
            request.rootUri
          );
          const definitionsArray = Array.isArray(definitions) ? definitions : [definitions];
          definitionMap.set(key, definitionsArray);
          await this.definitionCache.set(key, definitionsArray);
        } catch (error) {
          ErrorHandler.getInstance().handleError(error, {
            operation: 'get_definitions_concurrent_fallback',
            additionalInfo: request
          });
          definitionMap.set(key, []);
        }
      }
    }

    return definitionMap;
  }

  // Concurrent reference finding
  async findReferencesConcurrent(
    requests: Array<{
      filePath: string;
      position: LanguagePosition;
      rootUri?: string;
    }>
  ): Promise<Map<string, any[]>> {
    const tasks: WorkerTask[] = requests.map((req) => ({
      id: uuidv4(),
      type: "find_references",
      data: req,
      priority: 2,
    }));

    const results = await this.threadPool.executeConcurrent(
      tasks,
      this.maxConcurrency
    );
    const referenceMap = new Map<string, any[]>();

    for (let i = 0; i < requests.length; i++) {
      const request = requests[i];
      const result = results[i] as any;
      const key = `${request.filePath}:${request.position.line}:${request.position.character}`;

      if (result && result.references) {
        referenceMap.set(key, result.references);
        await this.referenceCache.set(key, result.references);
      } else {
        // Fallback to regular Language call
        try {
          const references = await super.findReferences(
            request.filePath,
            request.position,
            request.rootUri
          );
          const referencesArray = Array.isArray(references) ? references : [references];
          referenceMap.set(key, referencesArray);
          await this.referenceCache.set(key, referencesArray);
        } catch (error) {
          ErrorHandler.getInstance().handleError(error, {
            operation: 'find_references_concurrent_fallback',
            additionalInfo: request
          });
          referenceMap.set(key, []);
        }
      }
    }

    return referenceMap;
  }

  // Batch processing for multiple files
  async processBatch(
    filePaths: string[],
    rootUri?: string
  ): Promise<{
    symbols: Map<string, LanguageSymbol[]>;
    processed: number;
    errors: string[];
  }> {
    const symbols = new Map<string, LanguageSymbol[]>();
    let processed = 0;
    const errors: string[] = [];
    const batchSize = Math.min(this.maxConcurrency, 10);

    for (let i = 0; i < filePaths.length; i += batchSize) {
      const batch = filePaths.slice(i, i + batchSize);

      try {
        const batchResults = await this.getSymbolsConcurrent(batch, rootUri);

        for (const [filePath, fileSymbols] of batchResults) {
          symbols.set(filePath, fileSymbols);
          processed++;
        }
      } catch (error) {
        ErrorHandler.getInstance().handleError(error, {
          operation: 'batch_processing',
          additionalInfo: { batchIndex: i, batchSize: batch.length, rootUri }
        });
        batch.forEach((filePath) => errors.push(filePath));
      }
    }

    return { symbols, processed, errors };
  }

  // Parallel workspace analysis
  async analyzeWorkspace(workspacePath: string): Promise<{
    totalFiles: number;
    processedFiles: number;
    languages: Record<string, number>;
    symbols: Map<string, LanguageSymbol[]>;
    errors: string[];
  }> {
    const task: WorkerTask = {
      id: uuidv4(),
      type: "process_vault",
      data: { vaultPath: workspacePath },
      priority: 3,
    };

    try {
      const result = await this.threadPool.executeTask(task);

      if (result && result.files) {
        const filePaths = result.files.map((f: any) => f.filePath);
        const batchResult = await this.processBatch(
          filePaths,
          `file://${workspacePath}`
        );

        // Count languages
        const languages: Record<string, number> = {};
        for (const filePath of filePaths) {
          const ext = path.extname(filePath);
          languages[ext] = (languages[ext] || 0) + 1;
        }

        return {
          totalFiles: result.totalFiles || filePaths.length,
          processedFiles: batchResult.processed,
          languages,
          symbols: batchResult.symbols,
          errors: batchResult.errors,
        };
      }
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, {
        operation: 'workspace_analysis',
        additionalInfo: { workspacePath }
      });
    }

    return {
      totalFiles: 0,
      processedFiles: 0,
      languages: {},
      symbols: new Map(),
      errors: ["Workspace analysis failed"],
    };
  }

  // Performance monitoring
  getPerformanceMetrics() {
    return {
      threadPool: this.threadPool.getMetrics(),
      caches: {
        symbols: this.concurrentSymbolCache.getMetrics(),
        definitions: this.definitionCache.getMetrics(),
        references: this.referenceCache.getMetrics(),
        hover: this.hoverCache.getMetrics(),
      },
      lsp: this.getCacheStats(),
    };
  }

  // Enhanced cache management
  async clearCache(): Promise<void> {
    try {
      await Promise.all([
        this.concurrentSymbolCache.clear(),
        this.definitionCache.clear(),
        this.referenceCache.clear(),
        this.hoverCache.clear(),
      ]);
      
      // Clear base cache as well
      super.cache.clear();
      
      this.log("All concurrent Language caches cleared");
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, {
        operation: 'clear_all_caches'
      });
    }
  }

  async warmupCache(filePaths: string[], rootUri?: string): Promise<void> {
    this.log(`Warming up cache for ${filePaths.length} files...`);

    const startTime = Date.now();
    try {
      await this.getSymbolsConcurrent(filePaths, rootUri);
      const duration = Date.now() - startTime;
      this.log(`Cache warmup completed in ${duration}ms`);
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, {
        operation: 'warmup_cache',
        additionalInfo: { fileCount: filePaths.length, rootUri }
      });
    }
  }

  // Graceful shutdown
  async shutdown(): Promise<void> {
    this.log("Shutting down EnhancedConcurrentLanguageManager...");

    try {
      // Clear caches
      await this.clearCache();

      // Shutdown parent Language manager
      await super.shutdown();

      this.log("EnhancedConcurrentLanguageManager shutdown complete");
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, {
        operation: 'concurrent_manager_shutdown'
      });
    }
  }

  // Backward compatibility methods
  async getSymbolsForFile(filePath: string, rootUri?: string) {
    return await this.getSymbols(filePath, rootUri);
  }
}
