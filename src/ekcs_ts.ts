// Enhanced Knowledge Context System with Tree-sitter + LSP
import { EventEmitter } from 'events';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createHash } from 'crypto';
import {
	KnowledgeContext,
	LSPSymbol,
	ObsidianNote,
	SyntaxAnalysis
} from './contracts';
import { KnowledgeContextSystem } from './ikcs';
import { MultiLanguageLSPManager } from './ml_lsp_manager';
import { ObsidianVaultManager } from './ovm';
import Parser from 'tree-sitter';
import TreeSitterJavaScript from 'tree-sitter-javascript';
import { TreeSitterParser, TREE_SITTER_CONFIGS } from './ts_parser';

export class EnhancedKnowledgeContextSystem extends KnowledgeContextSystem {
	private lspManager: MultiLanguageLSPManager;
	private treeSitterParser: TreeSitterParser;

	constructor(
		lspManager: MultiLanguageLSPManager,
		obsidianVault: ObsidianVaultManager,
		treeSitterParser: TreeSitterParser
	) {
		// Pass null or a mock for the LSPClient in the super constructor if it's not used directly here
		super(null as any, obsidianVault);
		this.lspManager = lspManager;
		this.treeSitterParser = treeSitterParser;
	}

	async getContextForFile(filePath: string): Promise<KnowledgeContext> {
		// Get code symbols from LSP (semantic analysis)
		const symbols = await this.lspManager.getSymbolsForFile(filePath);

		// Get syntax analysis from Tree-sitter (structural analysis)
		const syntaxAnalysis = await this.treeSitterParser.parseFile(filePath);

		// Detect language and add language-specific context
		const ext = path.extname(filePath);
		const languageId = this.getLanguageFromExtension(ext);

		// Enhanced search using both LSP symbols and Tree-sitter patterns
		const fileName = path.basename(filePath, path.extname(filePath)); // Corrected extname usage
		const symbolNames = symbols.map((s) => s.name);
		const astPatterns = syntaxAnalysis?.patterns || [];
		const searchTerms = [fileName, languageId, ...symbolNames, ...astPatterns];
		const searchQuery = searchTerms.filter((term) => term).join(' ');

		const relatedNotes = await this.obsidianVault.searchNotes(searchQuery, [
			languageId,
			'code',
			'patterns'
		]);

		// Calculate enhanced semantic score with Tree-sitter data
		const semanticScore = this.calculateEnhancedSemanticScore(
			symbols,
			relatedNotes,
			languageId,
			syntaxAnalysis
		);

		return {
			codeSymbols: symbols,
			relatedNotes: relatedNotes.slice(0, 5),
			dependencies: await this.extractLanguageSpecificDependencies(
				filePath,
				languageId
			),
			semanticScore,
			syntaxAnalysis,
			astPatterns
		};
	}

	private calculateEnhancedSemanticScore(
		symbols: LSPSymbol[],
		notes: ObsidianNote[],
		languageId: string | null,
		syntaxAnalysis: SyntaxAnalysis | null
	): number {
		let score = 0;

		// Base scoring from LSP
		score += symbols.length * 0.05;
		score += notes.length * 0.15;

		// Tree-sitter enhanced scoring
		if (syntaxAnalysis) {
			// Complexity bonus/penalty
			const complexityFactor = Math.min(syntaxAnalysis.complexity / 10, 1.0);
			score += complexityFactor * 0.1;

			// Pattern diversity bonus
			score += syntaxAnalysis.patterns.length * 0.05;

			// Documentation coverage (functions with comments)
			const totalFunctions = syntaxAnalysis.functions.length;
			const totalComments = syntaxAnalysis.comments.length;
			if (totalFunctions > 0) {
				const documentationRatio = Math.min(
					totalComments / totalFunctions,
					1.0
				);
				score += documentationRatio * 0.2;
			}

			// Code structure bonus
			const structuralElements =
				syntaxAnalysis.classes.length + syntaxAnalysis.functions.length;
			score += Math.min(structuralElements / 20, 0.15);
		}

		// Language-specific bonuses
		if (languageId) {
			const hasLanguageNotes = notes.some(
				(note) =>
					note.tags.includes(languageId) ||
					note.content.toLowerCase().includes(languageId)
			);
			if (hasLanguageNotes) score += 0.2;
		}

		return Math.min(score, 1.0);
	}

	async generateEnhancedKnowledgeNote(
		context: KnowledgeContext,
		filePath: string
	): Promise<string> {
		const fileName = path.basename(filePath);
		const { syntaxAnalysis, astPatterns } = context;

		let content = `# Code Analysis: ${fileName}

## Overview
This note contains comprehensive analysis for \`${fileName}\` using LSP + Tree-sitter.

## LSP Symbols (Semantic Analysis)
${context.codeSymbols
	.map((symbol) => `- **${symbol.name}** (${symbol.kind})`)
	.join('\n')}`;

		if (syntaxAnalysis) {
			content += `
## Tree-sitter Analysis (Structural Analysis)
### Functions (${syntaxAnalysis.functions.length})
${syntaxAnalysis.functions
	.slice(0, 10)
	.map((func) => `- \`${func.text?.substring(0, 50) || func.type}\``)
	.join('\n')}

### Classes/Types (${syntaxAnalysis.classes.length})
${syntaxAnalysis.classes
	.slice(0, 10)
	.map((cls) => `- \`${cls.text?.substring(0, 50) || cls.type}\``)
	.join('\n')}

### Variables (${syntaxAnalysis.variables.length})
${syntaxAnalysis.variables
	.slice(0, 10)
	.map((v) => `- \`${v.text?.substring(0, 30) || v.type}\``)
	.join('\n')}

### Complexity Score
**${syntaxAnalysis.complexity}** - Cyclomatic complexity measure

### Code Patterns
${
	astPatterns?.map((pattern) => `- \`${pattern}\``).join('\n') ||
	'None detected'
}

### Comments Coverage
${syntaxAnalysis.comments.length} comments for ${
				syntaxAnalysis.functions.length
			} functions`;
		}

		content += `

## Dependencies
${context.dependencies.map((dep) => `- ${dep}`).join('\n')}

## Related Documentation
${context.relatedNotes
	.map((note) => `- [[${note.path.replace('.md', '')}]]`)
	.join('\n')}

## Quality Metrics
- **Semantic Score**: ${(context.semanticScore * 100).toFixed(1)}%
- **Documentation Coverage**: ${
			syntaxAnalysis
				? (
						(syntaxAnalysis.comments.length /
							Math.max(syntaxAnalysis.functions.length, 1)) *
						100
				  ).toFixed(1)
				: 'N/A'
		}%
- **Structural Complexity**: ${syntaxAnalysis?.complexity || 'N/A'}

## Recommendations
${this.generateRecommendations(context)}

---
*Generated automatically by MCP-LSP-Tree-sitter-Obsidian integration*
`;

		const noteTitle = `enhanced-analysis-${fileName.replace(/\./g, '-')}`;
		const notePath = await this.obsidianVault.createNote(noteTitle, content, [
			'code-analysis',
			'tree-sitter',
			'lsp',
			'auto-generated'
		]);

		return notePath;
	}

	private generateRecommendations(context: KnowledgeContext): string {
		const recommendations: string[] = [];
		const { syntaxAnalysis, codeSymbols, relatedNotes } = context;

		if (syntaxAnalysis) {
			// Documentation recommendations
			const docCoverage = this.calculateDocumentationCoverage(context);
			if (docCoverage < 0.6) {
				recommendations.push('📝 Consider adding more documentation comments');
			}

			// Complexity recommendations
			if (syntaxAnalysis.complexity > 20) {
				recommendations.push(
					'🔧 High complexity detected - consider refactoring'
				);
			}

			// Structure suggestions
			if (
				syntaxAnalysis.functions.length > 15 &&
				syntaxAnalysis.classes.length === 0
			) {
				recommendations.push(
					'🏗️ Many functions detected - consider organizing into classes'
				);
			}

			// Pattern-based suggestions
			if (
				syntaxAnalysis.patterns.includes('async-await') &&
				!syntaxAnalysis.patterns.includes('error-handling')
			) {
				recommendations.push(
					'⚠️ Add Error Handling for Async Code: Async/await patterns detected without proper error handling.'
				);
			}
		}

		// Knowledge integration suggestions
		if (relatedNotes.length === 0) {
			recommendations.push(
				'📚 No related documentation found - consider creating knowledge base entries'
			);
		}

		return recommendations.length > 0
			? recommendations.join('\n- ')
			: '✅ Code appears well-structured and documented';
	}

	private async extractLanguageSpecificDependencies(
		filePath: string,
		languageId: string | null
	): Promise<string[]> {
		try {
			const content = await fs.readFile(filePath, 'utf-8');
			const dependencies: string[] = [];

			switch (languageId) {
				case 'typescript':
				case 'javascript':
					dependencies.push(...this.extractJSImports(content));
					break;
				case 'python':
					dependencies.push(...this.extractPythonImports(content));
					break;
				case 'rust':
					dependencies.push(...this.extractRustDependencies(content));
					break;
				case 'go':
					dependencies.push(...this.extractGoImports(content));
					break;
				case 'java':
					dependencies.push(...this.extractJavaImports(content));
					break;
				default:
					dependencies.push(...this.extractGenericImports(content));
			}

			return [...new Set(dependencies)];
		} catch {
			return [];
		}
	}

	private extractJSImports(content: string): string[] {
		const patterns = [
			/import.*from\s+['"]([^'"]+)['"]/g,
			/require\(['"]([^'"]+)['"]\)/g,
			/import\(['"]([^'"]+)['"]\)/g
		];

		return this.extractWithPatterns(content, patterns);
	}

	private extractPythonImports(content: string): string[] {
		const patterns = [/from\s+(\S+)\s+import/g, /import\s+(\S+)/g];

		return this.extractWithPatterns(content, patterns);
	}

	private extractRustDependencies(content: string): string[] {
		const patterns = [/use\s+([^:;\s]+)/g, /extern\s+crate\s+(\w+)/g];

		return this.extractWithPatterns(content, patterns);
	}

	private extractGoImports(content: string): string[] {
		const importBlock = content.match(/import\s*\(\s*([\s\S]*?)\s*\)/);
		if (importBlock) {
			const imports = importBlock[1].match(/"([^"]+)"/g) || [];
			return imports.map((imp) => imp.slice(1, -1));
		}

		const singleImports = content.match(/import\s+"([^"]+)"/g) || [];
		return singleImports.map((imp) => imp.match(/"([^"]+)"/)?.[1] || '');
	}

	private extractJavaImports(content: string): string[] {
		const patterns = [/import\s+([\w.]+)/g];
		return this.extractWithPatterns(content, patterns);
	}

	private extractGenericImports(content: string): string[] {
		// Generic patterns that might work across languages
		const patterns = [
			/#include\s+[<"]([^>"]+)[>"]/g, // C/C++
			/using\s+([\w.]+)/g, // C#
			/require\s+'([^']+)'/g // Ruby
		];

		return this.extractWithPatterns(content, patterns);
	}

	private extractWithPatterns(content: string, patterns: RegExp[]): string[] {
		const results: string[] = [];

		for (const pattern of patterns) {
			const matches = content.matchAll(pattern);
			for (const match of matches) {
				if (match[1] && !match[1].startsWith('.')) {
					results.push(match[1]);
				}
			}
		}

		return results;
	}

	// Helper to get language ID from extension
	private getLanguageFromExtension(ext: string): string | null {
		return (
			Object.keys(TREE_SITTER_CONFIGS).find((lang) =>
				TREE_SITTER_CONFIGS[lang].fileExtensions.includes(ext)
			) || null
		);
	}
}
