// ============================================================================
// Integrated Knowledge Context System
// ============================================================================
import { EventEmitter } from 'events';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createHash } from 'crypto';
import { KnowledgeContext, LSPSymbol, ObsidianNote } from './core_types';
import { LSPClient } from './lsp_client';
import { ObsidianVaultManager } from './obsidian_vault_manager';
import { TemplateEngine } from './template-engine';

export class KnowledgeContextSystem {
	constructor(
		private lspClient: LSPClient,
		protected obsidianVault: ObsidianVaultManager
	) {}

	async getContextForFile(filePath: string): Promise<KnowledgeContext> {
		const fileUri = `file://${filePath}`;

		// Get code symbols from LSP
		const symbols = await this.lspClient.getSymbols(fileUri);

		// Search for related notes based on file name and symbols
		const fileName = path.basename(filePath, path.extname(filePath));
		const symbolNames = symbols.map((s) => s.name);
		const searchQuery = [fileName, ...symbolNames].join(' ');

		const relatedNotes = await this.obsidianVault.searchNotes(searchQuery);

		// Calculate semantic score based on relevance
		const semanticScore = this.calculateSemanticScore(symbols, relatedNotes);

		return {
			codeSymbols: symbols,
			relatedNotes: relatedNotes.slice(0, 5), // Top 5 most relevant
			dependencies: await this.extractDependencies(filePath),
			semanticScore
		};
	}

	private calculateSemanticScore(
		symbols: LSPSymbol[],
		notes: ObsidianNote[]
	): number {
		// Simple scoring algorithm - would be more sophisticated in production
		let score = 0;
		score += symbols.length * 0.1; // More symbols = more complex = higher score
		score += notes.length * 0.2; // More related notes = better documented = higher score
		return Math.min(score, 1.0);
	}

	private async extractDependencies(filePath: string): Promise<string[]> {
		try {
			const content = await fs.readFile(filePath, 'utf-8');
			const importMatches =
				content.match(/import.*from\s+['"]([^'"]+)['"]/g) || [];
			const requireMatches =
				content.match(/require\(['"]([^'"]+)['"]\)/g) || [];

			const dependencies = [
				...importMatches.map(
					(match) => match.match(/from\s+['"]([^'"]+)['"]/)?.[1] || ''
				),
				...requireMatches.map(
					(match) => match.match(/require\(['"]([^'"]+)['"]\)/)?.[1] || ''
				)
			].filter((dep) => dep && !dep.startsWith('.'));

			return [...new Set(dependencies)];
		} catch {
			return [];
		}
	}

	async generateKnowledgeNote(
		context: KnowledgeContext,
		filePath: string
	): Promise<string> {
		const fileName = path.basename(filePath);
		
		// Prepare template data
		const templateData = {
			fileName,
			symbols: context.codeSymbols
				.map((symbol) => `- **${symbol.name}** (${symbol.kind})`)
				.join('\n'),
			dependencies: context.dependencies.map((dep) => `- ${dep}`).join('\n'),
			relatedNotes: context.relatedNotes
				.map((note) => `- [[${note.path.replace('.md', '')}]]`)
				.join('\n'),
			semanticScore: (context.semanticScore * 100).toFixed(1)
		};

		// Process template
		const templatePath = path.join(__dirname, 'templates', 'basic-knowledge-note.template.md');
		const content = await TemplateEngine.processTemplate(templatePath, templateData);

		// Generate unique note ID using file path and content hash
		const noteId = this.generateNoteId(filePath, content);
		const notePath = await this.obsidianVault.createNote(noteId, content, [
			'code-analysis',
			'auto-generated'
		]);

		return notePath;
	}

	/**
	 * Generate unique note ID using file path and content hash
	 */
	private generateNoteId(filePath: string, content: string): string {
		const fileName = path.basename(filePath, path.extname(filePath));
		const pathHash = createHash('sha256').update(filePath).digest('hex').substring(0, 8);
		const contentHash = createHash('sha256').update(content).digest('hex').substring(0, 8);
		return `analysis-${fileName}-${pathHash}-${contentHash}`;
	}
}
