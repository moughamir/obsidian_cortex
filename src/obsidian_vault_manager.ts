import * as fs from "fs/promises";
import * as path from "path";
import { createHash } from "crypto";
import { ObsidianNote } from "./core_types";

export class ObsidianVaultManager {
  private notes: Map<string, ObsidianNote> = new Map();
  private tagIndex: Map<string, Set<string>> = new Map();
  private linkIndex: Map<string, Set<string>> = new Map();

  constructor(private vaultPath: string) {}

  async initialize() {
    await this.scanVault();
    this.buildIndices();
  }

  private async scanVault() {
    const files = await this.getAllMarkdownFiles(this.vaultPath);

    for (const file of files) {
      try {
        const content = await fs.readFile(file, "utf-8");
        const note = await this.parseNote(file, content);
        this.notes.set(note.path, note);
      } catch (error) {
        // Log the error but continue processing other files
        console.warn(`Failed to read file ${file}:`, error);
        continue;
      }
    }
  }

  private async getAllMarkdownFiles(dir: string): Promise<string[]> {
    const files: string[] = [];
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...(await this.getAllMarkdownFiles(fullPath)));
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        files.push(fullPath);
      }
    }

    return files;
  }

  private async parseNote(
    filePath: string,
    content: string
  ): Promise<ObsidianNote> {
    const relativePath = path.relative(this.vaultPath, filePath);
    const stats = await fs.stat(filePath);

    // Parse frontmatter
    let frontmatter: Record<string, any> = {};
    let bodyContent = content;

    if (content.startsWith("---\n")) {
      const endIndex = content.indexOf("\n---\n", 4);
      if (endIndex !== -1) {
        const frontmatterText = content.substring(4, endIndex);
        bodyContent = content.substring(endIndex + 5);
        // Simple YAML parsing (would use proper YAML parser in production)
        frontmatterText.split("\n").forEach((line) => {
          const [key, ...valueParts] = line.split(":");
          if (key && valueParts.length > 0) {
            frontmatter[key.trim()] = valueParts.join(":").trim();
          }
        });
      }
    }

    // Extract tags
    const tagMatches = bodyContent.match(/#[\w-]+/g) || [];
    const tags = tagMatches.map((tag) => tag.substring(1));

    // Extract wikilinks
    const linkMatches = bodyContent.match(/\[\[([^\]]+)\]\]/g) || [];
    const links = linkMatches.map((link) => link.slice(2, -2));

    return {
      path: relativePath,
      content: bodyContent,
      frontmatter,
      tags,
      links,
      backlinks: [], // Will be populated during index building
      lastModified: stats.mtime,
    };
  }

  private buildIndices() {
    // Build tag index
    for (const [notePath, note] of this.notes) {
      for (const tag of note.tags) {
        if (!this.tagIndex.has(tag)) {
          this.tagIndex.set(tag, new Set());
        }
        this.tagIndex.get(tag)!.add(notePath);
      }
    }

    // Build link and backlink indices
    for (const [notePath, note] of this.notes) {
      for (const link of note.links) {
        if (!this.linkIndex.has(link)) {
          this.linkIndex.set(link, new Set());
        }
        this.linkIndex.get(link)!.add(notePath);

        // Add backlink to target note
        const targetNote = this.findNoteByTitle(link);
        if (targetNote) {
          targetNote.backlinks.push(notePath);
        }
      }
    }
  }

  private findNoteByTitle(title: string): ObsidianNote | undefined {
    for (const note of this.notes.values()) {
      const noteTitle = path.basename(note.path, ".md");
      if (noteTitle === title) {
        return note;
      }
    }
    return undefined;
  }

  async searchNotes(query: string, tags?: string[]): Promise<ObsidianNote[]> {
    const results: ObsidianNote[] = [];
    const queryLower = query.toLowerCase();

    for (const note of this.notes.values()) {
      let matches = false;

      // Text search
      if (note.content.toLowerCase().includes(queryLower)) {
        matches = true;
      }

      // Tag filter
      if (tags && tags.length > 0) {
        const hasAllTags = tags.every((tag) => note.tags.includes(tag));
        if (!hasAllTags) {
          matches = false;
        }
      }

      if (matches) {
        results.push(note);
      }
    }

    return results;
  }

  async getRelatedNotes(
    notePath: string,
    maxResults: number = 10
  ): Promise<ObsidianNote[]> {
    const note = this.notes.get(notePath);
    if (!note) return [];

    const related: { note: ObsidianNote; score: number }[] = [];

    for (const [path, otherNote] of this.notes) {
      if (path === notePath) continue;

      let score = 0;

      // Score based on shared tags
      const sharedTags = note.tags.filter((tag) =>
        otherNote.tags.includes(tag)
      );
      score += sharedTags.length * 2;

      // Score based on links
      if (
        note.links.includes(path.replace(".md", "")) ||
        otherNote.links.includes(notePath.replace(".md", ""))
      ) {
        score += 5;
      }

      // Score based on content similarity (simplified)
      const noteWords = new Set(note.content.toLowerCase().split(/\s+/));
      const otherWords = new Set(otherNote.content.toLowerCase().split(/\s+/));
      const commonWords = new Set(
        [...noteWords].filter((word) => otherWords.has(word))
      );
      score += Math.min(commonWords.size / 10, 3);

      if (score > 0) {
        related.push({ note: otherNote, score });
      }
    }

    return related
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults)
      .map((item) => item.note);
  }

  async createNote(
    title: string,
    content: string,
    tags: string[] = []
  ): Promise<string> {
    const fileName = `${title
      .replace(/[^a-zA-Z0-9\s-]/g, "")
      .replace(/\s+/g, "-")}.md`;
    const filePath = path.join(this.vaultPath, fileName);

    let fullContent = "";
    if (tags.length > 0) {
      fullContent += "---\n";
      fullContent += `tags: [${tags.map((tag) => `"${tag}"`).join(", ")}]\n`;
      fullContent += "---\n\n";
    }
    fullContent += content;

    await fs.writeFile(filePath, fullContent);

    // Update internal cache
    const note = await this.parseNote(filePath, fullContent);
    this.notes.set(path.relative(this.vaultPath, filePath), note);
    this.buildIndices();

    return fileName;
  }
}
