// ============================================================================
// Unified Semantic Analyzer - Consolidated scoring logic
// ============================================================================

import { LSPSymbol, ObsidianNote, SyntaxAnalysis } from "../../core_types";
import { SemanticAnalyzer, AnalysisLevel } from "./knowledge_context_strategy";

export class UnifiedSemanticAnalyzer implements SemanticAnalyzer {
  constructor(private analysisLevel: AnalysisLevel = AnalysisLevel.ENHANCED) {}

  calculateSemanticScore(
    symbols: LSPSymbol[],
    notes: ObsidianNote[],
    languageId?: string,
    syntaxAnalysis?: SyntaxAnalysis
  ): number {
    switch (this.analysisLevel) {
      case AnalysisLevel.BASIC:
        return this.calculateBasicScore(symbols, notes);
      case AnalysisLevel.ENHANCED:
        return this.calculateEnhancedScore(symbols, notes, languageId, syntaxAnalysis);
      case AnalysisLevel.FULL:
        return this.calculateFullScore(symbols, notes, languageId, syntaxAnalysis);
      default:
        return this.calculateEnhancedScore(symbols, notes, languageId, syntaxAnalysis);
    }
  }

  private calculateBasicScore(symbols: LSPSymbol[], notes: ObsidianNote[]): number {
    let score = 0;
    score += symbols.length * 0.1;
    score += notes.length * 0.2;
    return Math.min(score, 1.0);
  }

  private calculateEnhancedScore(
    symbols: LSPSymbol[],
    notes: ObsidianNote[],
    languageId?: string,
    syntaxAnalysis?: SyntaxAnalysis
  ): number {
    let score = 0;

    // Base scoring
    score += symbols.length * 0.05;
    score += notes.length * 0.15;

    // Language-specific bonus
    if (languageId && languageId !== 'unknown') {
      score += 0.1;
    }

    // Syntax analysis scoring
    if (syntaxAnalysis) {
      const complexityFactor = Math.min(syntaxAnalysis.complexity / 10, 1.0);
      score += complexityFactor * 0.1;

      score += syntaxAnalysis.patterns.length * 0.05;
      
      // Documentation coverage
      const totalFunctions = syntaxAnalysis.functions.length;
      const totalComments = syntaxAnalysis.comments.length;
      if (totalFunctions > 0) {
        const documentationRatio = Math.min(totalComments / totalFunctions, 1.0);
        score += documentationRatio * 0.2;
      }

      // Pattern diversity bonus
      const uniquePatterns = new Set(syntaxAnalysis.patterns).size;
      score += Math.min(uniquePatterns / 10, 0.1);
    }

    // Symbol diversity scoring
    const symbolTypes = new Set(symbols.map(s => s.kind)).size;
    score += Math.min(symbolTypes / 10, 0.1);

    return Math.min(score, 1.0);
  }

  private calculateFullScore(
    symbols: LSPSymbol[],
    notes: ObsidianNote[],
    languageId?: string,
    syntaxAnalysis?: SyntaxAnalysis
  ): number {
    let score = this.calculateEnhancedScore(symbols, notes, languageId, syntaxAnalysis);

    // Additional full analysis factors
    if (syntaxAnalysis) {
      // Code quality metrics
      const qualityScore = this.calculateCodeQualityScore(syntaxAnalysis);
      score += qualityScore * 0.15;

      // Maintainability index
      const maintainabilityScore = this.calculateMaintainabilityScore(syntaxAnalysis);
      score += maintainabilityScore * 0.1;
    }

    // Knowledge integration score
    const knowledgeScore = this.calculateKnowledgeIntegrationScore(symbols, notes);
    score += knowledgeScore * 0.1;

    return Math.min(score, 1.0);
  }

  private calculateCodeQualityScore(syntaxAnalysis: SyntaxAnalysis): number {
    let qualityScore = 0;

    // Complexity penalty
    if (syntaxAnalysis.complexity > 20) {
      qualityScore -= 0.3;
    } else if (syntaxAnalysis.complexity > 10) {
      qualityScore -= 0.1;
    } else {
      qualityScore += 0.2;
    }

    // Function size analysis
    const avgFunctionSize = syntaxAnalysis.functions.length > 0 
      ? syntaxAnalysis.functions.reduce((sum: number, fn: any) => sum + (fn.endLine - fn.startLine), 0) / syntaxAnalysis.functions.length
      : 0;

    if (avgFunctionSize < 20) {
      qualityScore += 0.2;
    } else if (avgFunctionSize > 50) {
      qualityScore -= 0.2;
    }

    // Pattern quality
    const hasErrorHandling = syntaxAnalysis.patterns.includes('error-handling');
    const hasAsyncPatterns = syntaxAnalysis.patterns.includes('async-await');
    
    if (hasAsyncPatterns && hasErrorHandling) {
      qualityScore += 0.3;
    } else if (hasAsyncPatterns && !hasErrorHandling) {
      qualityScore -= 0.2;
    }

    return Math.max(0, Math.min(qualityScore, 1.0));
  }

  private calculateMaintainabilityScore(syntaxAnalysis: SyntaxAnalysis): number {
    let maintainabilityScore = 0;

    // Documentation ratio
    const docRatio = syntaxAnalysis.functions.length > 0 
      ? syntaxAnalysis.comments.length / syntaxAnalysis.functions.length 
      : 1;
    maintainabilityScore += Math.min(docRatio, 1.0) * 0.4;

    // Class organization
    if (syntaxAnalysis.classes.length > 0 && syntaxAnalysis.functions.length > 0) {
      const organizationRatio = syntaxAnalysis.classes.length / (syntaxAnalysis.functions.length + syntaxAnalysis.classes.length);
      maintainabilityScore += organizationRatio * 0.3;
    }

    // Naming conventions (simplified heuristic)
    const totalSymbols = syntaxAnalysis.functions.length + syntaxAnalysis.classes.length;
    if (totalSymbols > 0) {
      // Assume good naming if we have descriptive patterns
      const hasDescriptivePatterns = syntaxAnalysis.patterns.some((p: string) => 
        p.includes('camelCase') || p.includes('snake_case') || p.includes('descriptive')
      );
      if (hasDescriptivePatterns) {
        maintainabilityScore += 0.3;
      }
    }

    return Math.max(0, Math.min(maintainabilityScore, 1.0));
  }

  private calculateKnowledgeIntegrationScore(symbols: LSPSymbol[], notes: ObsidianNote[]): number {
    let integrationScore = 0;

    // Symbol-note correlation
    const symbolNames = symbols.map(s => s.name.toLowerCase());
    const noteReferences = notes.reduce((count, note) => {
      const noteContent = (note.content || '').toLowerCase();
      return count + symbolNames.filter(name => noteContent.includes(name)).length;
    }, 0);

    if (symbols.length > 0) {
      integrationScore += Math.min(noteReferences / symbols.length, 1.0) * 0.5;
    }

    // Note diversity
    const noteTypes = new Set(notes.map(n => n.tags || []).flat()).size;
    integrationScore += Math.min(noteTypes / 5, 0.3);

    // Cross-references
    const crossRefs = notes.filter(n => (n.content || '').includes('[[') || (n.content || '').includes(']('));
    integrationScore += Math.min(crossRefs.length / notes.length, 0.2);

    return Math.max(0, Math.min(integrationScore, 1.0));
  }

  generateRecommendations(
    context: { 
      codeSymbols: LSPSymbol[], 
      relatedNotes: ObsidianNote[], 
      syntaxAnalysis?: SyntaxAnalysis 
    }
  ): string {
    const recommendations: string[] = [];
    const { codeSymbols, relatedNotes, syntaxAnalysis } = context;

    if (syntaxAnalysis) {
      if (syntaxAnalysis.complexity > 20) {
        recommendations.push("🔧 High complexity detected - consider refactoring");
      }

      if (syntaxAnalysis.functions.length > 15 && syntaxAnalysis.classes.length === 0) {
        recommendations.push("🏗️ Many functions detected - consider organizing into classes");
      }

      if (syntaxAnalysis.patterns.includes("async-await") && !syntaxAnalysis.patterns.includes("error-handling")) {
        recommendations.push("⚠️ Add Error Handling for Async Code");
      }

      const docCoverage = syntaxAnalysis.functions.length > 0 
        ? syntaxAnalysis.comments.length / syntaxAnalysis.functions.length 
        : 1;
      
      if (docCoverage < 0.6) {
        recommendations.push(`📝 Improve documentation coverage (${(docCoverage * 100).toFixed(1)}%)`);
      }
    }

    if (relatedNotes.length === 0) {
      recommendations.push("📚 No related documentation found - consider creating knowledge base entries");
    }

    if (codeSymbols.length > 20) {
      recommendations.push("🎯 Large number of symbols - consider modularization");
    }

    return recommendations.length > 0
      ? recommendations.join("\n- ")
      : "✅ Code appears well-structured and documented";
  }
}
