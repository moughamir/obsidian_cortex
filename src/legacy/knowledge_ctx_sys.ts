import * as fs from "fs/promises";
import * as path from "path";
import { createHash } from "crypto";
import { KnowledgeContext, LSPSymbol, ObsidianNote } from "./core_types";
import { LSPClient } from "./lsp_client";
import { ObsidianVaultManager } from "./obsidian_vault_manager";
import { TemplateEngine } from "./template-engine";

export class KnowledgeContextSystem {
  constructor(
    private lspClient: LSPClient,
    protected obsidianVault: ObsidianVaultManager
  ) {}

  async getContextForFile(filePath: string): Promise<KnowledgeContext> {
    const fileUri = `file://${filePath}`;

    const symbols = await this.lspClient.getSymbols(fileUri);

    const fileName = path.basename(filePath, path.extname(filePath));
    const symbolNames = symbols.map((s) => s.name);
    const searchQuery = [fileName, ...symbolNames].join(" ");

    const relatedNotes = await this.obsidianVault.searchNotes(searchQuery);

    const semanticScore = this.calculateSemanticScore(symbols, relatedNotes);

    return {
      codeSymbols: symbols,
      relatedNotes: relatedNotes.slice(0, 5),
      dependencies: await this.extractDependencies(filePath),
      semanticScore,
    };
  }

  private calculateSemanticScore(
    symbols: LSPSymbol[],
    notes: ObsidianNote[]
  ): number {
    let score = 0;
    score += symbols.length * 0.1;
    score += notes.length * 0.2;
    return Math.min(score, 1.0);
  }

  private async extractDependencies(filePath: string): Promise<string[]> {
    try {
      const content = await fs.readFile(filePath, "utf-8");
      const importMatches =
        content.match(/import.*from\s+['"]([^'"]+)['"]/g) || [];
      const requireMatches =
        content.match(/require\(['"]([^'"]+)['"]\)/g) || [];

      const dependencies = [
        ...importMatches.map(
          (match) => match.match(/from\s+['"]([^'"]+)['"]/)?.[1] || ""
        ),
        ...requireMatches.map(
          (match) => match.match(/require\(['"]([^'"]+)['"]\)/)?.[1] || ""
        ),
      ].filter((dep) => dep && !dep.startsWith("."));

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

    const templateData = {
      fileName,
      symbols: context.codeSymbols
        .map((symbol) => `- **${symbol.name}** (${symbol.kind})`)
        .join("\n"),
      dependencies: context.dependencies.map((dep) => `- ${dep}`).join("\n"),
      relatedNotes: context.relatedNotes
        .map((note) => `- [[${note.path.replace(".md", "")}]]`)
        .join("\n"),
      semanticScore: (context.semanticScore * 100).toFixed(1),
    };

    const templatePath = path.join(
      __dirname,
      "templates",
      "basic-knowledge-note.template.md"
    );
    const content = await TemplateEngine.processTemplate(
      templatePath,
      templateData
    );

    const noteId = this.generateNoteId(filePath, content);
    const notePath = await this.obsidianVault.createNote(noteId, content, [
      "code-analysis",
      "auto-generated",
    ]);

    return notePath;
  }

  private generateNoteId(filePath: string, content: string): string {
    const fileName = path.basename(filePath, path.extname(filePath));
    const pathHash = createHash("sha256")
      .update(filePath)
      .digest("hex")
      .substring(0, 8);
    const contentHash = createHash("sha256")
      .update(content)
      .digest("hex")
      .substring(0, 8);
    return `analysis-${fileName}-${pathHash}-${contentHash}`;
  }
}
