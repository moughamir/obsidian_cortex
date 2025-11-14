// ============================================================================
// Knowledge Context Strategy Interface - Strategy Pattern Implementation
// ============================================================================

import { KnowledgeContext, LSPSymbol, ObsidianNote, SyntaxAnalysis } from "../../core_types";

export enum AnalysisLevel {
  BASIC = 'basic',
  ENHANCED = 'enhanced',
  FULL = 'full'
}

export interface KnowledgeContextConfig {
  analysisLevel: AnalysisLevel;
  enableCaching: boolean;
  enableSyntaxAnalysis: boolean;
  enableDependencyExtraction: boolean;
  maxRelatedNotes: number;
  cacheOptions?: {
    maxSize?: number;
    defaultTTL?: number;
  };
}

export interface DependencyExtractor {
  extractDependencies(filePath: string, content: string, languageId?: string): Promise<string[]>;
}

export interface SemanticAnalyzer {
  calculateSemanticScore(
    symbols: LSPSymbol[],
    notes: ObsidianNote[],
    languageId?: string,
    syntaxAnalysis?: SyntaxAnalysis
  ): number;
}

export interface KnowledgeContextStrategy {
  getContextForFile(filePath: string): Promise<KnowledgeContext>;
  generateKnowledgeNote(context: KnowledgeContext, filePath: string): Promise<string>;
  clearCache?(): void;
  getCacheStats?(): any;
}

export const DEFAULT_CONTEXT_CONFIG: KnowledgeContextConfig = {
  analysisLevel: AnalysisLevel.ENHANCED,
  enableCaching: true,
  enableSyntaxAnalysis: true,
  enableDependencyExtraction: true,
  maxRelatedNotes: 5,
  cacheOptions: {
    maxSize: 1000,
    defaultTTL: 300000, // 5 minutes
  },
};
