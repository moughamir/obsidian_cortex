// ============================================================================
// Language Manager Interface - Clean abstraction for Language Server operations
// ============================================================================

import { LanguageSymbol } from "../../core/domain/types";

export interface LanguageManagerConfig {
  enableCaching?: boolean;
  cacheSize?: number;
  enableLogging?: boolean;
  requestTimeout?: number;
  maxRetries?: number;
}

export interface LanguagePosition {
  line: number;
  character: number;
}

export interface LanguageManagerCapabilities {
  supportsSymbols: boolean;
  supportsHover: boolean;
  supportsDefinition: boolean;
  supportsReferences: boolean;
  supportsCompletion: boolean;
  supportsConcurrency: boolean;
  maxConcurrency?: number;
}

export interface LanguageManagerStats {
  totalClients: number;
  runningClients: number;
  runningLanguages: string[];
  cacheMetrics?: any;
}

export interface LanguageManager {
  // Lifecycle management
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
  
  // Core Language operations
  getSymbols(filePath: string, rootUri?: string): Promise<LanguageSymbol[]>;
  getHover(filePath: string, position: LanguagePosition, rootUri?: string): Promise<any>;
  getDefinition(filePath: string, position: LanguagePosition, rootUri?: string): Promise<any>;
  findReferences(filePath: string, position: LanguagePosition, rootUri?: string): Promise<any>;
  getCompletion(filePath: string, position: LanguagePosition, rootUri?: string): Promise<any[]>;
  
  // Language management
  getAvailableLanguages(): string[];
  getLanguageCapabilities(languageId: string): Promise<any>;
  
  // Cache management
  getCacheStats(): LanguageManagerStats;
  clearCache?(): Promise<void>;
  
  // Configuration
  getCapabilities(): LanguageManagerCapabilities;
  updateConfig?(config: Partial<LanguageManagerConfig>): void;
}

export interface ConcurrentLanguageManager extends LanguageManager {
  // Concurrent operations
  getSymbolsConcurrent(filePaths: string[], rootUri?: string): Promise<Map<string, LanguageSymbol[]>>;
  getDefinitionsConcurrent(
    requests: Array<{
      filePath: string;
      position: LanguagePosition;
      rootUri?: string;
    }>
  ): Promise<Map<string, any[]>>;
  findReferencesConcurrent(
    requests: Array<{
      filePath: string;
      position: LanguagePosition;
      rootUri?: string;
    }>
  ): Promise<Map<string, any[]>>;
  
  // Batch operations
  processBatch(filePaths: string[], rootUri?: string): Promise<{
    symbols: Map<string, LanguageSymbol[]>;
    processed: number;
    errors: string[];
  }>;
  
  // Workspace analysis
  analyzeWorkspace(workspacePath: string): Promise<{
    totalFiles: number;
    processedFiles: number;
    languages: Record<string, number>;
    symbols: Map<string, LanguageSymbol[]>;
    errors: string[];
  }>;
  
  // Performance monitoring
  getPerformanceMetrics(): any;
  warmupCache?(filePaths: string[], rootUri?: string): Promise<void>;
}

export enum LanguageManagerType {
  STANDARD = 'standard',
  CONCURRENT = 'concurrent'
}

export interface LanguageManagerFactory {
  createManager(type: LanguageManagerType, config?: LanguageManagerConfig): LanguageManager;
}
