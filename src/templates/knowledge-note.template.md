# Code Analysis: {{fileName}}

## Overview

This note contains comprehensive analysis for `{{fileName}}` using LSP + Tree-sitter.

## LSP Symbols (Semantic Analysis)

{{lspSymbols}}

{{#if syntaxAnalysis}}

## Tree-sitter Analysis (Structural Analysis)

### Functions ({{syntaxAnalysis.functionsCount}})

{{syntaxAnalysis.functions}}

### Classes/Types ({{syntaxAnalysis.classesCount}})

{{syntaxAnalysis.classes}}

### Variables ({{syntaxAnalysis.variablesCount}})

{{syntaxAnalysis.variables}}

### Complexity Score

{{syntaxAnalysis.complexity}} - Cyclomatic complexity measure

### Code Patterns

{{syntaxAnalysis.patterns}}

### Comments Coverage

{{syntaxAnalysis.commentsCount}} comments for {{syntaxAnalysis.functionsCount}} functions
{{/if}}

## Dependencies

{{dependencies}}

## Related Documentation

{{relatedNotes}}

## Quality Metrics

- **Semantic Score**: {{qualityMetrics.semanticScore}}%
- **Documentation Coverage**: {{qualityMetrics.documentationCoverage}}%
- **Structural Complexity**: {{qualityMetrics.structuralComplexity}}

## Recommendations

{{recommendations}}

---

Generated automatically by MCP-LSP-Tree-sitter-Obsidian integration.
