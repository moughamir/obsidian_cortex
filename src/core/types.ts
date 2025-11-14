// ============================================================================
// Core Types - Consolidated type definitions
// ============================================================================

// Re-export existing types from the main core_types file
export * from "../core_types";

// Additional types for the unified context system
export interface CacheOptions {
  maxSize?: number;
  defaultTTL?: number;
}

export interface ConcurrentLSPOptions {
  maxConcurrency?: number;
  enableCaching?: boolean;
  cacheOptions?: CacheOptions;
}

export interface WorkerTask {
  id: string;
  type: string;
  data: any;
  priority: number;
}

export interface LSPPosition {
  line: number;
  character: number;
}
