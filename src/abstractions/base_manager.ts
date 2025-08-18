// ============================================================================
// Base Manager Abstract Class - SOLID Single Responsibility Principle
// ============================================================================

import { EventEmitter } from "events";
import { createHash } from "crypto";
import * as fs from "fs/promises";

export interface CacheEntry<T> {
  hash: string;
  data: T;
  timestamp: number;
}

export interface ManagerConfig {
  enableCaching?: boolean;
  cacheSize?: number;
  enableLogging?: boolean;
}

export abstract class BaseManager<T = any> extends EventEmitter {
  protected cache: Map<string, CacheEntry<T>> = new Map();
  protected config: ManagerConfig;
  protected isInitialized: boolean = false;

  constructor(config: ManagerConfig = {}) {
    super();
    this.config = {
      enableCaching: true,
      cacheSize: 1000,
      enableLogging: true,
      ...config,
    };
  }

  // Template method pattern - SOLID Open/Closed Principle
  async initialize(): Promise<void> {
    if (this.isInitialized) return;
    
    try {
      await this.doInitialize();
      this.isInitialized = true;
      this.log("Manager initialized successfully");
      this.emit("initialized");
    } catch (error) {
      this.handleError("Initialization failed", error);
      throw error;
    }
  }

  // Abstract methods to be implemented by subclasses
  protected abstract doInitialize(): Promise<void>;
  
  // DRY - Common caching logic
  protected async getCachedOrCompute<R>(
    key: string,
    computeFn: () => Promise<R>,
    contentHash?: string
  ): Promise<R> {
    if (!this.config.enableCaching) {
      return await computeFn();
    }

    const cached = this.cache.get(key);
    if (cached && (!contentHash || cached.hash === contentHash)) {
      this.log(`Cache hit for ${key}`);
      return cached.data as unknown as R;
    }

    const result = await computeFn();
    
    if (this.cache.size >= this.config.cacheSize!) {
      this.evictOldestEntry();
    }

    this.cache.set(key, {
      hash: contentHash || this.generateHash(JSON.stringify(result)),
      data: result as unknown as T,
      timestamp: Date.now(),
    });

    this.log(`Computed and cached ${key}`);
    return result;
  }

  // DRY - Common file hash generation
  protected async getFileHash(filePath: string): Promise<string> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return this.generateHash(content);
    } catch (error) {
      this.handleError(`Failed to read file ${filePath}`, error);
      throw error;
    }
  }

  protected generateHash(content: string): string {
    return createHash("sha256").update(content).digest("hex");
  }

  // DRY - Common error handling
  protected handleError(message: string, error: any): void {
    const errorMessage = `${this.constructor.name}: ${message}`;
    
    if (this.config.enableLogging) {
      console.error(errorMessage, error);
    }
    
    this.emit("error", { message: errorMessage, error });
  }

  // DRY - Common logging
  protected log(message: string): void {
    if (this.config.enableLogging) {
      console.log(`${this.constructor.name}: ${message}`);
    }
  }

  // Cache management
  private evictOldestEntry(): void {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.timestamp < oldestTime) {
        oldestTime = entry.timestamp;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
      this.log(`Evicted cache entry: ${oldestKey}`);
    }
  }

  // Cleanup resources
  async shutdown(): Promise<void> {
    this.cache.clear();
    this.removeAllListeners();
    this.log("Manager shutdown complete");
  }

  // Metrics
  getCacheMetrics() {
    return {
      size: this.cache.size,
      maxSize: this.config.cacheSize,
      hitRate: this.calculateHitRate(),
    };
  }

  private calculateHitRate(): number {
    // Implementation would track hits/misses
    return 0; // Placeholder
  }
}
