"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const obsidian_vault_manager_1 = require("../src/infrastructure/obsidian/obsidian_vault_manager");
const fs = __importStar(require("fs/promises"));
const path = __importStar(require("path"));
// Mock fs module
vitest_1.vi.mock("fs/promises");
const mockFs = vitest_1.vi.mocked(fs);
(0, vitest_1.describe)("ObsidianVaultManager", () => {
    let vaultManager;
    const mockVaultPath = "./tests/mock/vault";
    (0, vitest_1.beforeEach)(() => {
        vaultManager = new obsidian_vault_manager_1.ObsidianVaultManager(mockVaultPath);
        vitest_1.vi.clearAllMocks();
    });
    (0, vitest_1.afterEach)(() => {
        vitest_1.vi.resetAllMocks();
    });
    (0, vitest_1.describe)("Initialization", () => {
        (0, vitest_1.it)("should initialize and scan vault successfully", async () => {
            // Mock directory structure
            mockFs.readdir.mockResolvedValueOnce([
                {
                    name: "note1.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
                {
                    name: "folder1",
                    isDirectory: () => true,
                    isFile: () => false,
                },
            ]);
            mockFs.readdir.mockResolvedValueOnce([
                {
                    name: "note2.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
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
            });
            await vaultManager.initialize();
            (0, vitest_1.expect)(mockFs.readdir).toHaveBeenCalledTimes(2);
            (0, vitest_1.expect)(mockFs.readFile).toHaveBeenCalledTimes(2);
        });
        (0, vitest_1.it)("should handle empty vault", async () => {
            mockFs.readdir.mockResolvedValue([]);
            await vaultManager.initialize();
            (0, vitest_1.expect)(mockFs.readdir).toHaveBeenCalledWith(mockVaultPath, {
                withFileTypes: true,
            });
        });
    });
    (0, vitest_1.describe)("Note Parsing", () => {
        (0, vitest_1.it)("should parse note with frontmatter correctly", async () => {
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
                },
            ]);
            mockFs.readFile.mockResolvedValue(noteContent);
            mockFs.stat.mockResolvedValue({ mtime: new Date() });
            await vaultManager.initialize();
            // Note should be parsed and stored
            const results = await vaultManager.searchNotes("test");
            (0, vitest_1.expect)(results).toHaveLength(1);
            (0, vitest_1.expect)(results[0].tags).toContain("hashtag");
            (0, vitest_1.expect)(results[0].links).toContain("wikilink");
        });
        (0, vitest_1.it)("should parse note without frontmatter", async () => {
            const noteContent = `# Simple Note

Just a simple note with #tag1 and #tag2.

Links to [[Other Note]].`;
            mockFs.readdir.mockResolvedValue([
                {
                    name: "simple.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
            ]);
            mockFs.readFile.mockResolvedValue(noteContent);
            mockFs.stat.mockResolvedValue({ mtime: new Date() });
            await vaultManager.initialize();
            const results = await vaultManager.searchNotes("simple");
            (0, vitest_1.expect)(results).toHaveLength(1);
            (0, vitest_1.expect)(results[0].tags).toEqual(["tag1", "tag2"]);
            (0, vitest_1.expect)(results[0].links).toEqual(["Other Note"]);
            (0, vitest_1.expect)(results[0].frontmatter).toEqual({});
        });
    });
    (0, vitest_1.describe)("Search Functionality", () => {
        (0, vitest_1.beforeEach)(async () => {
            // Setup mock vault with multiple notes
            mockFs.readdir.mockResolvedValue([
                {
                    name: "javascript.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
                {
                    name: "python.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
                {
                    name: "general.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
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
            mockFs.stat.mockResolvedValue({ mtime: new Date() });
            await vaultManager.initialize();
        });
        (0, vitest_1.it)("should search notes by content", async () => {
            const results = await vaultManager.searchNotes("JavaScript");
            (0, vitest_1.expect)(results).toHaveLength(1);
            (0, vitest_1.expect)(results[0].path).toBe("javascript.md");
        });
        (0, vitest_1.it)("should search notes by tags", async () => {
            const results = await vaultManager.searchNotes("programming", [
                "programming",
            ]);
            (0, vitest_1.expect)(results).toHaveLength(2); // Both JS and Python notes have #programming
        });
        (0, vitest_1.it)("should filter by specific tags", async () => {
            const results = await vaultManager.searchNotes("", ["javascript"]);
            (0, vitest_1.expect)(results).toHaveLength(1);
            (0, vitest_1.expect)(results[0].path).toBe("javascript.md");
        });
        (0, vitest_1.it)("should return empty array for no matches", async () => {
            const results = await vaultManager.searchNotes("nonexistent");
            (0, vitest_1.expect)(results).toHaveLength(0);
        });
        (0, vitest_1.it)("should be case insensitive", async () => {
            const results = await vaultManager.searchNotes("JAVASCRIPT");
            (0, vitest_1.expect)(results).toHaveLength(1);
        });
    });
    (0, vitest_1.describe)("Related Notes", () => {
        (0, vitest_1.beforeEach)(async () => {
            mockFs.readdir.mockResolvedValue([
                {
                    name: "note1.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
                {
                    name: "note2.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
                {
                    name: "note3.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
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
            mockFs.stat.mockResolvedValue({ mtime: new Date() });
            await vaultManager.initialize();
        });
        (0, vitest_1.it)("should find related notes based on shared tags", async () => {
            const related = await vaultManager.getRelatedNotes("note1.md");
            (0, vitest_1.expect)(related).toHaveLength(2); // note2.md and note3.md both have shared content/tags
            (0, vitest_1.expect)(related.some((note) => note.path === "note2.md")).toBe(true);
        });
        (0, vitest_1.it)("should limit results to maxResults", async () => {
            const related = await vaultManager.getRelatedNotes("note1.md", 1);
            (0, vitest_1.expect)(related).toHaveLength(1);
        });
        (0, vitest_1.it)("should return empty array for non-existent note", async () => {
            const related = await vaultManager.getRelatedNotes("nonexistent.md");
            (0, vitest_1.expect)(related).toHaveLength(0);
        });
    });
    (0, vitest_1.describe)("Note Creation", () => {
        (0, vitest_1.it)("should create new note with tags", async () => {
            mockFs.writeFile.mockResolvedValue(undefined);
            mockFs.stat.mockResolvedValue({ mtime: new Date() });
            const fileName = await vaultManager.createNote("New Test Note", "This is the content of the new note.", ["test", "example"]);
            (0, vitest_1.expect)(fileName).toBe("New-Test-Note.md");
            (0, vitest_1.expect)(mockFs.writeFile).toHaveBeenCalledWith(path.join(mockVaultPath, "New-Test-Note.md"), vitest_1.expect.stringContaining('tags: ["test", "example"]'));
            (0, vitest_1.expect)(mockFs.writeFile).toHaveBeenCalledWith(path.join(mockVaultPath, "New-Test-Note.md"), vitest_1.expect.stringContaining("This is the content of the new note."));
        });
        (0, vitest_1.it)("should create note without tags", async () => {
            mockFs.writeFile.mockResolvedValue(undefined);
            mockFs.stat.mockResolvedValue({ mtime: new Date() });
            const fileName = await vaultManager.createNote("Simple Note", "Simple content.");
            (0, vitest_1.expect)(fileName).toBe("Simple-Note.md");
            (0, vitest_1.expect)(mockFs.writeFile).toHaveBeenCalledWith(path.join(mockVaultPath, "Simple-Note.md"), "Simple content.");
        });
        (0, vitest_1.it)("should sanitize file names", async () => {
            mockFs.writeFile.mockResolvedValue(undefined);
            mockFs.stat.mockResolvedValue({ mtime: new Date() });
            const fileName = await vaultManager.createNote("Note with Special @#$% Characters!", "Content here.");
            (0, vitest_1.expect)(fileName).toBe("Note-with-Special-Characters.md");
        });
    });
    (0, vitest_1.describe)("Error Handling", () => {
        (0, vitest_1.it)("should handle file read errors during initialization", async () => {
            mockFs.readdir.mockResolvedValue([
                {
                    name: "error.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
            ]);
            mockFs.readFile.mockRejectedValue(new Error("Permission denied"));
            // Should not throw, but handle gracefully
            await (0, vitest_1.expect)(vaultManager.initialize()).resolves.not.toThrow();
        });
        (0, vitest_1.it)("should handle directory read errors", async () => {
            mockFs.readdir.mockRejectedValue(new Error("Directory not found"));
            await (0, vitest_1.expect)(vaultManager.initialize()).rejects.toThrow("Directory not found");
        });
        (0, vitest_1.it)("should handle file write errors during note creation", async () => {
            mockFs.writeFile.mockRejectedValue(new Error("Disk full"));
            await (0, vitest_1.expect)(vaultManager.createNote("Test", "Content")).rejects.toThrow("Disk full");
        });
    });
    (0, vitest_1.describe)("Index Building", () => {
        (0, vitest_1.it)("should build tag and link indices correctly", async () => {
            mockFs.readdir.mockResolvedValue([
                {
                    name: "source.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
                {
                    name: "target.md",
                    isDirectory: () => false,
                    isFile: () => true,
                },
            ]);
            const sourceContent = `# Source Note
Links to [[target]] note.
#source #shared`;
            const targetContent = `# Target Note
Referenced by source.
#target #shared`;
            mockFs.readFile.mockResolvedValueOnce(sourceContent);
            mockFs.readFile.mockResolvedValueOnce(targetContent);
            mockFs.stat.mockResolvedValue({ mtime: new Date() });
            await vaultManager.initialize();
            // Test that backlinks are properly established
            const results = await vaultManager.searchNotes("", ["shared"]);
            (0, vitest_1.expect)(results).toHaveLength(2);
        });
    });
});
