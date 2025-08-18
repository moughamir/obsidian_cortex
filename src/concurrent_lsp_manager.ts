// ============================================================================
// Concurrent LSP Manager - Multi-threaded LSP operations
// ============================================================================

import { MultiLanguageLSPManager } from "./multi_lang_lsp_manager";
import { getThreadPool } from "./thread_pool_manager";
import { getCache, ThreadSafeCache } from "./thread_safe_cache";
import {
  LSPSymbol,
  LSPPosition,
  ConcurrentLSPOptions,
  WorkerTask,
} from "./core_types";
import * as path from "path";
import { v4 as uuidv4 } from "uuid";

export class ConcurrentLSPManager extends MultiLanguageLSPManager {
  private threadPool = getThreadPool();
  private maxConcurrency: number;

  // Thread-safe caches for LSP operations
  private concurrentSymbolCache: ThreadSafeCache<LSPSymbol[]>;
  private definitionCache: ThreadSafeCache<any>;
  private referenceCache: ThreadSafeCache<any>;
  private hoverCache: ThreadSafeCache<any>;

  constructor(options: ConcurrentLSPOptions = {}) {
    super();

    this.maxConcurrency = options.maxConcurrency || 4;

    // Initialize thread-safe caches
    this.concurrentSymbolCache = getCache("lsp-symbols", options.cacheOptions);
    this.definitionCache = getCache("lsp-definitions", options.cacheOptions);
    this.referenceCache = getCache("lsp-references", options.cacheOptions);
    this.hoverCache = getCache("lsp-hover", options.cacheOptions);

    console.log(
      "ConcurrentLSPManager initialized with multi-threading support"
    );
  }

  // Concurrent symbol extraction for multiple files
  async getSymbolsConcurrent(
    filePaths: string[],
    rootUri?: string
  ): Promise<Map<string, LSPSymbol[]>> {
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
    const symbolMap = new Map<string, LSPSymbol[]>();

    for (let i = 0; i < filePaths.length; i++) {
      const filePath = filePaths[i];
      const result = results[i] as any; // Type assertion for worker result

      if (result && result.symbols) {
        symbolMap.set(filePath, result.symbols as LSPSymbol[]);
        // Cache the results
        await this.concurrentSymbolCache.set(filePath, result.symbols as LSPSymbol[]);
      } else {
        // Fallback to regular LSP call
        try {
          const symbols = await super.getSymbols(filePath, rootUri);
          symbolMap.set(filePath, symbols);
          await this.concurrentSymbolCache.set(filePath, symbols);
        } catch (error) {
          console.warn(`Failed to get symbols for ${filePath}:`, error);
          symbolMap.set(filePath, []);
        }
      }
    }

    return symbolMap;
  }

  // Enhanced getSymbols with caching and threading
  async getSymbols(filePath: string, rootUri?: string): Promise<LSPSymbol[]> {
    // Check cache first
    const cached = await this.concurrentSymbolCache.get(filePath);
    if (cached) {
      return cached;
    }

    // Use thread pool for symbol analysis
    try {
      const task: WorkerTask = {
        id: uuidv4(),
        type: "analyze_symbols",
        data: { filePath, rootUri },
        priority: 2,
      };

      const result = await this.threadPool.executeTask(task);

      if (result && result.symbols) {
        await this.concurrentSymbolCache.set(filePath, result.symbols);
        return result.symbols;
      }
    } catch (error) {
      console.warn(
        `Thread pool symbol analysis failed for ${filePath}, falling back to LSP:`,
        error
      );
    }

    // Fallback to regular LSP call
    const symbols = await super.getSymbols(filePath, rootUri);
    await this.concurrentSymbolCache.set(filePath, symbols);
    return symbols;
  }

  // Concurrent definition lookup
  async getDefinitionsConcurrent(
    requests: Array<{
      filePath: string;
      position: LSPPosition;
      rootUri?: string;
    }>
  ): Promise<Map<string, any[]>> {
    const promises = requests.map(async (req) => {
      const cacheKey = `${req.filePath}:${req.position.line}:${req.position.character}`;

      // Check cache first
      const cached = await this.definitionCache.get(cacheKey);
      if (cached) {
        return { key: cacheKey, result: cached };
      }

      // Execute LSP request
      try {
        const result = await super.getDefinition(
          req.filePath,
          req.position,
          req.rootUri
        );
        await this.definitionCache.set(cacheKey, result);
        return { key: cacheKey, result };
      } catch (error) {
        console.warn(`Failed to get definition for ${req.filePath}:`, error);
        return { key: cacheKey, result: [] };
      }
    });

    const results = await Promise.all(promises);
    const definitionMap = new Map<string, any[]>();

    results.forEach(({ key, result }) => {
      definitionMap.set(key, result);
    });

    return definitionMap;
  }

  // Concurrent reference finding
  async findReferencesConcurrent(
    requests: Array<{
      filePath: string;
      position: LSPPosition;
      rootUri?: string;
    }>
  ): Promise<Map<string, any[]>> {
    const promises = requests.map(async (req) => {
      const cacheKey = `${req.filePath}:${req.position.line}:${req.position.character}`;

      // Check cache first
      const cached = await this.referenceCache.get(cacheKey);
      if (cached) {
        return { key: cacheKey, result: cached };
      }

      // Execute LSP request
      try {
        const result = await super.findReferences(
          req.filePath,
          req.position,
          req.rootUri
        );
        await this.referenceCache.set(cacheKey, result);
        return { key: cacheKey, result };
      } catch (error) {
        console.warn(`Failed to find references for ${req.filePath}:`, error);
        return { key: cacheKey, result: [] };
      }
    });

    const results = await Promise.all(promises);
    const referenceMap = new Map<string, any[]>();

    results.forEach(({ key, result }) => {
      referenceMap.set(key, result);
    });

    return referenceMap;
  }

  // Batch processing for multiple files
  async processBatch(
    filePaths: string[],
    rootUri?: string
  ): Promise<{
    symbols: Map<string, LSPSymbol[]>;
    processed: number;
    errors: string[];
  }> {
    const errors: string[] = [];
    let processed = 0;

    // Process files in batches to avoid overwhelming the system
    const batchSize = this.maxConcurrency;
    const symbols = new Map<string, LSPSymbol[]>();

    for (let i = 0; i < filePaths.length; i += batchSize) {
      const batch = filePaths.slice(i, i + batchSize);

      try {
        const batchResults = await this.getSymbolsConcurrent(batch, rootUri);

        for (const [filePath, fileSymbols] of batchResults) {
          symbols.set(filePath, fileSymbols);
          processed++;
        }
      } catch (error) {
        console.error(
          `Batch processing failed for batch starting at index ${i}:`,
          error
        );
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
    symbols: Map<string, LSPSymbol[]>;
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
      console.error("Workspace analysis failed:", error);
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
      lsp: super.getCacheStats(),
    };
  }

  // Enhanced cache management
  async clearAllCaches(): Promise<void> {
    await Promise.all([
      this.concurrentSymbolCache.clear(),
      this.definitionCache.clear(),
      this.referenceCache.clear(),
      this.hoverCache.clear(),
    ]);
    console.log("All concurrent LSP caches cleared");
  }

  async warmupCache(filePaths: string[], rootUri?: string): Promise<void> {
    console.log(`Warming up cache for ${filePaths.length} files...`);

    const startTime = Date.now();
    await this.getSymbolsConcurrent(filePaths, rootUri);
    const duration = Date.now() - startTime;

    console.log(`Cache warmup completed in ${duration}ms`);
  }

  // Graceful shutdown
  async shutdown(): Promise<void> {
    console.log("Shutting down ConcurrentLSPManager...");

    // Clear caches
    await this.clearAllCaches();

    // Shutdown parent LSP manager
    await super.shutdownAll();

    console.log("ConcurrentLSPManager shutdown complete");
  }
}
