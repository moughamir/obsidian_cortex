import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { ObsidianVaultManager } from "../src/infrastructure/obsidian/obsidian_vault_manager";
import * as fs from "fs/promises";
import * as path from "path";

// Mock fs module
vi.mock("fs/promises");
const mockFs = vi.mocked(fs);

describe("ObsidianVaultManager", () => {
  let vaultManager: ObsidianVaultManager;
  const mockVaultPath = "./tests/mock/vault";

  beforeEach(() => {
    vaultManager = new ObsidianVaultManager(mockVaultPath);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe("Initialization", () => {
    it("should initialize and scan vault successfully", async () => {
      // Mock directory structure
      mockFs.readdir.mockResolvedValueOnce([
        {
          name: "note1.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
        {
          name: "folder1",
          isDirectory: () => true,
          isFile: () => false,
        } as any,
      ]);

      mockFs.readdir.mockResolvedValueOnce([
        {
          name: "note2.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
      ]);

      // Mock file contents
      const note1Content = `---
tags: ["javascript", "tutorial"]
---

# JavaScript Basics

This is a note about JavaScript fundamentals.

## Functions
Functions are first-class citizens in JavaScript.

#programming #webdev`;

      const note2Content = `# Advanced Topics

This note covers [[JavaScript Basics]] and other topics.

#advanced #programming`;

      mockFs.readFile.mockResolvedValueOnce(note1Content);
      mockFs.readFile.mockResolvedValueOnce(note2Content);

      // Mock file stats
      mockFs.stat.mockResolvedValue({
        mtime: new Date("2023-01-01"),
      } as any);

      await vaultManager.initialize();

      expect(mockFs.readdir).toHaveBeenCalledTimes(2);
      expect(mockFs.readFile).toHaveBeenCalledTimes(2);
    });

    it("should handle empty vault", async () => {
      mockFs.readdir.mockResolvedValue([]);

      await vaultManager.initialize();

      expect(mockFs.readdir).toHaveBeenCalledWith(mockVaultPath, {
        withFileTypes: true,
      });
    });
  });

  describe("Note Parsing", () => {
    it("should parse note with frontmatter correctly", async () => {
      const noteContent = `---
title: Test Note
tags: ["test", "example"]
author: John Doe
---

# Test Note

This is a test note with #hashtag and [[wikilink]].

## Section 1
Content here.`;

      mockFs.readdir.mockResolvedValue([
        {
          name: "test.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
      ]);
      mockFs.readFile.mockResolvedValue(noteContent);
      mockFs.stat.mockResolvedValue({ mtime: new Date() } as any);

      await vaultManager.initialize();

      // Note should be parsed and stored
      const results = await vaultManager.searchNotes("test");
      expect(results).toHaveLength(1);
      expect(results[0].tags).toContain("hashtag");
      expect(results[0].links).toContain("wikilink");
    });

    it("should parse note without frontmatter", async () => {
      const noteContent = `# Simple Note

Just a simple note with #tag1 and #tag2.

Links to [[Other Note]].`;

      mockFs.readdir.mockResolvedValue([
        {
          name: "simple.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
      ]);
      mockFs.readFile.mockResolvedValue(noteContent);
      mockFs.stat.mockResolvedValue({ mtime: new Date() } as any);

      await vaultManager.initialize();

      const results = await vaultManager.searchNotes("simple");
      expect(results).toHaveLength(1);
      expect(results[0].tags).toEqual(["tag1", "tag2"]);
      expect(results[0].links).toEqual(["Other Note"]);
      expect(results[0].frontmatter).toEqual({});
    });
  });

  describe("Search Functionality", () => {
    beforeEach(async () => {
      // Setup mock vault with multiple notes
      mockFs.readdir.mockResolvedValue([
        {
          name: "javascript.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
        {
          name: "python.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
        {
          name: "general.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
      ]);

      const jsContent = `# JavaScript Guide
Learn JavaScript programming.
#javascript #programming #webdev`;

      const pyContent = `# Python Tutorial
Python programming basics.
#python #programming #datascience`;

      const generalContent = `# General Notes
Random thoughts and ideas.
#general #misc`;

      mockFs.readFile.mockResolvedValueOnce(jsContent);
      mockFs.readFile.mockResolvedValueOnce(pyContent);
      mockFs.readFile.mockResolvedValueOnce(generalContent);
      mockFs.stat.mockResolvedValue({ mtime: new Date() } as any);

      await vaultManager.initialize();
    });

    it("should search notes by content", async () => {
      const results = await vaultManager.searchNotes("JavaScript");
      expect(results).toHaveLength(1);
      expect(results[0].path).toBe("javascript.md");
    });

    it("should search notes by tags", async () => {
      const results = await vaultManager.searchNotes("programming", [
        "programming",
      ]);
      expect(results).toHaveLength(2); // Both JS and Python notes have #programming
    });

    it("should filter by specific tags", async () => {
      const results = await vaultManager.searchNotes("", ["javascript"]);
      expect(results).toHaveLength(1);
      expect(results[0].path).toBe("javascript.md");
    });

    it("should return empty array for no matches", async () => {
      const results = await vaultManager.searchNotes("nonexistent");
      expect(results).toHaveLength(0);
    });

    it("should be case insensitive", async () => {
      const results = await vaultManager.searchNotes("JAVASCRIPT");
      expect(results).toHaveLength(1);
    });
  });

  describe("Related Notes", () => {
    beforeEach(async () => {
      mockFs.readdir.mockResolvedValue([
        {
          name: "note1.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
        {
          name: "note2.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
        {
          name: "note3.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
      ]);

      const note1Content = `# Note 1
Content about JavaScript and programming.
Links to [[note2]].
#javascript #programming`;

      const note2Content = `# Note 2
More JavaScript content.
References [[note1]].
#javascript #tutorial`;

      const note3Content = `# Note 3
Unrelated content about cooking.
#cooking #recipes`;

      mockFs.readFile.mockResolvedValueOnce(note1Content);
      mockFs.readFile.mockResolvedValueOnce(note2Content);
      mockFs.readFile.mockResolvedValueOnce(note3Content);
      mockFs.stat.mockResolvedValue({ mtime: new Date() } as any);

      await vaultManager.initialize();
    });

    it("should find related notes based on shared tags", async () => {
      const related = await vaultManager.getRelatedNotes("note1.md");
      expect(related).toHaveLength(2); // note2.md and note3.md both have shared content/tags
      expect(related.some((note) => note.path === "note2.md")).toBe(true);
    });

    it("should limit results to maxResults", async () => {
      const related = await vaultManager.getRelatedNotes("note1.md", 1);
      expect(related).toHaveLength(1);
    });

    it("should return empty array for non-existent note", async () => {
      const related = await vaultManager.getRelatedNotes("nonexistent.md");
      expect(related).toHaveLength(0);
    });
  });

  describe("Note Creation", () => {
    it("should create new note with tags", async () => {
      mockFs.writeFile.mockResolvedValue(undefined);
      mockFs.stat.mockResolvedValue({ mtime: new Date() } as any);

      const fileName = await vaultManager.createNote(
        "New Test Note",
        "This is the content of the new note.",
        ["test", "example"]
      );

      expect(fileName).toBe("New-Test-Note.md");
      expect(mockFs.writeFile).toHaveBeenCalledWith(
        path.join(mockVaultPath, "New-Test-Note.md"),
        expect.stringContaining('tags: ["test", "example"]')
      );
      expect(mockFs.writeFile).toHaveBeenCalledWith(
        path.join(mockVaultPath, "New-Test-Note.md"),
        expect.stringContaining("This is the content of the new note.")
      );
    });

    it("should create note without tags", async () => {
      mockFs.writeFile.mockResolvedValue(undefined);
      mockFs.stat.mockResolvedValue({ mtime: new Date() } as any);

      const fileName = await vaultManager.createNote(
        "Simple Note",
        "Simple content."
      );

      expect(fileName).toBe("Simple-Note.md");
      expect(mockFs.writeFile).toHaveBeenCalledWith(
        path.join(mockVaultPath, "Simple-Note.md"),
        "Simple content."
      );
    });

    it("should sanitize file names", async () => {
      mockFs.writeFile.mockResolvedValue(undefined);
      mockFs.stat.mockResolvedValue({ mtime: new Date() } as any);

      const fileName = await vaultManager.createNote(
        "Note with Special @#$% Characters!",
        "Content here."
      );

      expect(fileName).toBe("Note-with-Special-Characters.md");
    });
  });

  describe("Error Handling", () => {
    it("should handle file read errors during initialization", async () => {
      mockFs.readdir.mockResolvedValue([
        {
          name: "error.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
      ]);
      mockFs.readFile.mockRejectedValue(new Error("Permission denied"));

      // Should not throw, but handle gracefully
      await expect(vaultManager.initialize()).resolves.not.toThrow();
    });

    it("should handle directory read errors", async () => {
      mockFs.readdir.mockRejectedValue(new Error("Directory not found"));

      await expect(vaultManager.initialize()).rejects.toThrow(
        "Directory not found"
      );
    });

    it("should handle file write errors during note creation", async () => {
      mockFs.writeFile.mockRejectedValue(new Error("Disk full"));

      await expect(vaultManager.createNote("Test", "Content")).rejects.toThrow(
        "Disk full"
      );
    });
  });

  describe("Index Building", () => {
    it("should build tag and link indices correctly", async () => {
      mockFs.readdir.mockResolvedValue([
        {
          name: "source.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
        {
          name: "target.md",
          isDirectory: () => false,
          isFile: () => true,
        } as any,
      ]);

      const sourceContent = `# Source Note
Links to [[target]] note.
#source #shared`;

      const targetContent = `# Target Note
Referenced by source.
#target #shared`;

      mockFs.readFile.mockResolvedValueOnce(sourceContent);
      mockFs.readFile.mockResolvedValueOnce(targetContent);
      mockFs.stat.mockResolvedValue({ mtime: new Date() } as any);

      await vaultManager.initialize();

      // Test that backlinks are properly established
      const results = await vaultManager.searchNotes("", ["shared"]);
      expect(results).toHaveLength(2);
    });
  });
});
