// ============================================================================
// Thread-Safe Cache - Concurrent access safe caching for multi-threading
// ============================================================================

import { EventEmitter } from 'events';
import { createHash } from 'crypto';

export interface CacheEntry<T> {
  value: T;
  timestamp: number;
  accessCount: number;
  lastAccessed: number;
  ttl?: number;
}

export interface CacheOptions {
  maxSize?: number;
  defaultTTL?: number;
  cleanupInterval?: number;
  enableMetrics?: boolean;
}

export class ThreadSafeCache<T> extends EventEmitter {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private locks: Map<string, Promise<void>> = new Map();
  private maxSize: number;
  private defaultTTL: number;
  private cleanupInterval: number;
  private enableMetrics: boolean;
  private cleanupTimer?: NodeJS.Timeout;
  
  // Metrics
  private metrics = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    evictions: 0,
    cleanups: 0,
  };

  constructor(options: CacheOptions = {}) {
    super();
    
    this.maxSize = options.maxSize || 1000;
    this.defaultTTL = options.defaultTTL || 0; // 0 = no expiration
    this.cleanupInterval = options.cleanupInterval || 300000; // 5 minutes
    this.enableMetrics = options.enableMetrics ?? true;
    
    if (this.cleanupInterval > 0) {
      this.startCleanupTimer();
    }
  }

  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.cleanupInterval);
  }

  private async acquireLock(key: string): Promise<void> {
    const existingLock = this.locks.get(key);
    if (existingLock) {
      await existingLock;
    }
    
    let resolveLock: () => void;
    const lockPromise = new Promise<void>(resolve => {
      resolveLock = resolve;
    });
    
    this.locks.set(key, lockPromise);
    
    return new Promise(resolve => {
      // Simulate async lock acquisition
      setImmediate(() => {
        resolve();
        // Release lock after operation
        setImmediate(() => {
          this.locks.delete(key);
          resolveLock();
        });
      });
    });
  }

  async get(key: string): Promise<T | undefined> {
    await this.acquireLock(key);
    
    const entry = this.cache.get(key);
    
    if (!entry) {
      if (this.enableMetrics) this.metrics.misses++;
      return undefined;
    }
    
    // Check TTL
    if (entry.ttl && entry.ttl > 0) {
      const now = Date.now();
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
        if (this.enableMetrics) {
          this.metrics.misses++;
          this.metrics.evictions++;
        }
        return undefined;
      }
    }
    
    // Update access statistics
    entry.accessCount++;
    entry.lastAccessed = Date.now();
    
    if (this.enableMetrics) this.metrics.hits++;
    
    this.emit('hit', key, entry.value);
    return entry.value;
  }

  async set(key: string, value: T, ttl?: number): Promise<void> {
    await this.acquireLock(key);
    
    const now = Date.now();
    const entry: CacheEntry<T> = {
      value,
      timestamp: now,
      accessCount: 0,
      lastAccessed: now,
      ttl: ttl || this.defaultTTL,
    };
    
    // Check if we need to evict entries
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      await this.evictLRU();
    }
    
    this.cache.set(key, entry);
    
    if (this.enableMetrics) this.metrics.sets++;
    
    this.emit('set', key, value);
  }

  async delete(key: string): Promise<boolean> {
    await this.acquireLock(key);
    
    const deleted = this.cache.delete(key);
    
    if (deleted && this.enableMetrics) {
      this.metrics.deletes++;
    }
    
    if (deleted) {
      this.emit('delete', key);
    }
    
    return deleted;
  }

  async has(key: string): Promise<boolean> {
    await this.acquireLock(key);
    return this.cache.has(key);
  }

  async clear(): Promise<void> {
    // Acquire locks for all keys
    const lockPromises = Array.from(this.cache.keys()).map(key => this.acquireLock(key));
    await Promise.all(lockPromises);
    
    const size = this.cache.size;
    this.cache.clear();
    
    this.emit('clear', size);
  }

  async size(): Promise<number> {
    return this.cache.size;
  }

  async keys(): Promise<string[]> {
    return Array.from(this.cache.keys());
  }

  async values(): Promise<T[]> {
    return Array.from(this.cache.values()).map(entry => entry.value);
  }

  async entries(): Promise<Array<[string, T]>> {
    return Array.from(this.cache.entries()).map(([key, entry]) => [key, entry.value]);
  }

  private async evictLRU(): Promise<void> {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();
    
    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }
    
    if (oldestKey) {
      this.cache.delete(oldestKey);
      if (this.enableMetrics) this.metrics.evictions++;
      this.emit('evict', oldestKey);
    }
  }

  private cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];
    
    for (const [key, entry] of this.cache.entries()) {
      if (entry.ttl && entry.ttl > 0) {
        if (now - entry.timestamp > entry.ttl) {
          keysToDelete.push(key);
        }
      }
    }
    
    for (const key of keysToDelete) {
      this.cache.delete(key);
    }
    
    if (this.enableMetrics) {
      this.metrics.cleanups++;
      this.metrics.evictions += keysToDelete.length;
    }
    
    if (keysToDelete.length > 0) {
      this.emit('cleanup', keysToDelete.length);
    }
  }

  getMetrics() {
    const totalRequests = this.metrics.hits + this.metrics.misses;
    const hitRate = totalRequests > 0 ? this.metrics.hits / totalRequests : 0;
    
    return {
      ...this.metrics,
      size: this.cache.size,
      hitRate,
      totalRequests,
    };
  }

  getStats() {
    const entries = Array.from(this.cache.values());
    const now = Date.now();
    
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      averageAccessCount: entries.length > 0 
        ? entries.reduce((sum, entry) => sum + entry.accessCount, 0) / entries.length 
        : 0,
      oldestEntry: entries.length > 0 
        ? Math.min(...entries.map(entry => entry.timestamp)) 
        : 0,
      newestEntry: entries.length > 0 
        ? Math.max(...entries.map(entry => entry.timestamp)) 
        : 0,
      metrics: this.getMetrics(),
    };
  }

  // Batch operations for better performance
  async getMultiple(keys: string[]): Promise<Map<string, T>> {
    const results = new Map<string, T>();
    
    // Process in parallel for better performance
    const promises = keys.map(async (key) => {
      const value = await this.get(key);
      if (value !== undefined) {
        results.set(key, value);
      }
    });
    
    await Promise.all(promises);
    return results;
  }

  async setMultiple(entries: Array<[string, T]>, ttl?: number): Promise<void> {
    const promises = entries.map(([key, value]) => this.set(key, value, ttl));
    await Promise.all(promises);
  }

  async deleteMultiple(keys: string[]): Promise<number> {
    const promises = keys.map(key => this.delete(key));
    const results = await Promise.all(promises);
    return results.filter(Boolean).length;
  }

  // Hash-based key generation for complex objects
  generateKey(obj: any): string {
    const str = typeof obj === 'string' ? obj : JSON.stringify(obj);
    return createHash('sha256').update(str).digest('hex');
  }

  // Namespace support for logical separation
  namespaced(namespace: string): NamespacedCache<T> {
    return new NamespacedCache(this, namespace);
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    this.cache.clear();
    this.locks.clear();
    this.removeAllListeners();
  }
}

// Namespaced cache wrapper
export class NamespacedCache<T> {
  private cache: ThreadSafeCache<T>;
  private namespace: string;

  constructor(cache: ThreadSafeCache<T>, namespace: string) {
    this.cache = cache;
    this.namespace = namespace;
  }

  private getNamespacedKey(key: string): string {
    return `${this.namespace}:${key}`;
  }

  async get(key: string): Promise<T | undefined> {
    return this.cache.get(this.getNamespacedKey(key));
  }

  async set(key: string, value: T, ttl?: number): Promise<void> {
    return this.cache.set(this.getNamespacedKey(key), value, ttl);
  }

  async delete(key: string): Promise<boolean> {
    return this.cache.delete(this.getNamespacedKey(key));
  }

  async has(key: string): Promise<boolean> {
    return this.cache.has(this.getNamespacedKey(key));
  }

  async clear(): Promise<void> {
    const keys = await this.cache.keys();
    const namespacedKeys = keys.filter(key => key.startsWith(`${this.namespace}:`));
    await this.cache.deleteMultiple(namespacedKeys);
  }
}

// Global cache instances
const globalCaches = new Map<string, ThreadSafeCache<any>>();

export function getCache<T>(name: string, options?: CacheOptions): ThreadSafeCache<T> {
  if (!globalCaches.has(name)) {
    globalCaches.set(name, new ThreadSafeCache<T>(options));
  }
  return globalCaches.get(name)!;
}

export function destroyCache(name: string): void {
  const cache = globalCaches.get(name);
  if (cache) {
    cache.destroy();
    globalCaches.delete(name);
  }
}

export function destroyAllCaches(): void {
  for (const [name, cache] of globalCaches.entries()) {
    cache.destroy();
  }
  globalCaches.clear();
}
