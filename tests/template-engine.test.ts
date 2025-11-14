import { describe, it, expect, beforeEach, vi } from "vitest";
import { TemplateEngine } from "../src/shared/templates/template-engine";
import * as fs from "fs/promises";

// Mock fs module
vi.mock("fs/promises");
const mockFs = vi.mocked(fs);

describe("TemplateEngine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Clear the template cache before each test
    TemplateEngine.clearCache();
  });

  describe("Variable Substitution", () => {
    it("should substitute simple variables", async () => {
      const template = "Hello {{name}}, welcome to {{place}}!";
      const data = { name: "Folan", place: "Wonderland" };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toBe("Hello Folan, welcome to Wonderland!");
    });

    it("should handle nested object properties", async () => {
      const template = "User: {{user.name}} ({{user.email}})";
      const data = {
        user: {
          name: "Jane Doe",
          email: "jane@example.com",
        },
      };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toBe("User: Jane Doe (jane@example.com)");
    });

    it("should handle missing variables gracefully", async () => {
      const template = "Hello {{name}}, your score is {{score}}!";
      const data = { name: "Folan" }; // score is missing

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toBe("Hello Folan, your score is !");
    });

    it("should handle undefined nested properties", async () => {
      const template = "Email: {{user.email}}";
      const data = { user: {} }; // email is missing

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toBe("Email: ");
    });
  });

  describe("Conditional Blocks", () => {
    it("should render conditional blocks when condition is true", async () => {
      const template = `
{{#if hasData}}
This content should appear.
{{/if}}
      `.trim();
      const data = { hasData: true };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result.trim()).toBe("This content should appear.");
    });

    it("should not render conditional blocks when condition is false", async () => {
      const template = `
{{#if hasData}}
This content should NOT appear.
{{/if}}
      `.trim();
      const data = { hasData: false };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result.trim()).toBe("");
    });

    it("should handle nested conditionals", async () => {
      const template = `
{{#if user}}
User exists: {{user.name}}
{{#if user.isAdmin}}
User is admin!
{{/if}}
{{/if}}
      `.trim();
      const data = {
        user: {
          name: "Admin User",
          isAdmin: true,
        },
      };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toContain("User exists: Admin User");
      expect(result).toContain("User is admin!");
    });

    it("should handle array truthiness", async () => {
      const template = `
{{#if items}}
Items exist
{{/if}}
{{#if emptyItems}}
Empty items exist
{{/if}}
      `.trim();
      const data = {
        items: ["item1", "item2"],
        emptyItems: [],
      };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toContain("Items exist");
      expect(result).not.toContain("Empty items exist");
    });
  });

  describe("Complex Templates", () => {
    it("should handle mixed variable substitution and conditionals", async () => {
      const template = `
# {{title}}

{{#if author}}
By: {{author.name}}
{{/if}}

{{#if sections}}
## Sections
{{sections}}
{{/if}}

Score: {{score}}%
      `.trim();

      const data = {
        title: "Test Document",
        author: { name: "Folan Doe" },
        sections: "Introduction\nBody\nConclusion",
        score: 85,
      };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );

      expect(result).toContain("# Test Document");
      expect(result).toContain("By: Folan Doe");
      expect(result).toContain("## Sections");
      expect(result).toContain("Introduction");
      expect(result).toContain("Score: 85%");
    });

    it("should handle knowledge note template structure", async () => {
      const template = `
# Analysis: {{fileName}}

## LSP Symbols
{{lspSymbols}}

{{#if syntaxAnalysis}}
## Syntax Analysis
- Functions: {{syntaxAnalysis.functionsCount}}
- Classes: {{syntaxAnalysis.classesCount}}
- Complexity: {{syntaxAnalysis.complexity}}

### Functions
{{syntaxAnalysis.functions}}

### Classes
{{syntaxAnalysis.classes}}
{{/if}}

## Quality Metrics
- Semantic Score: {{qualityMetrics.semanticScore}}%
- Documentation Coverage: {{qualityMetrics.documentationCoverage}}%

## Recommendations
{{recommendations}}
      `.trim();

      const data = {
        fileName: "app.js",
        lspSymbols: "- calculateSum (Function)\n- Calculator (Class)",
        syntaxAnalysis: {
          functionsCount: 2,
          classesCount: 1,
          complexity: 5,
          functions: "- `calculateSum(a, b)`\n- `add(x, y)`",
          classes: "- `Calculator`",
        },
        qualityMetrics: {
          semanticScore: "75.0",
          documentationCoverage: "50.0",
        },
        recommendations: "✅ Code appears well-structured",
      };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );

      expect(result).toContain("# Analysis: app.js");
      expect(result).toContain("- calculateSum (Function)");
      expect(result).toContain("- Functions: 2");
      expect(result).toContain("- Classes: 1");
      expect(result).toContain("- Complexity: 5");
      expect(result).toContain("- Semantic Score: 75.0%");
      expect(result).toContain("✅ Code appears well-structured");
    });
  });

  describe("Caching", () => {
    it("should cache processed templates", async () => {
      const template = "Hello {{name}}!";
      const data = { name: "World" };

      mockFs.readFile.mockResolvedValue(template);

      // First call
      await TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
      expect(mockFs.readFile).toHaveBeenCalledTimes(1);

      // Second call should use cache
      await TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
      expect(mockFs.readFile).toHaveBeenCalledTimes(1); // Still only called once
    });

    it("should provide cache statistics", () => {
      const stats = TemplateEngine.getCacheStats();
      expect(stats).toHaveProperty("size");
      expect(stats).toHaveProperty("entries");
      expect(typeof stats.size).toBe("number");
      expect(Array.isArray(stats.entries)).toBe(true);
    });

    it("should clear cache", () => {
      TemplateEngine.clearCache();
      const stats = TemplateEngine.getCacheStats();
      expect(stats.size).toBe(0);
      expect(stats.entries).toHaveLength(0);
    });
  });

  describe("Error Handling", () => {
    it("should handle file read errors", async () => {
      mockFs.readFile.mockRejectedValue(new Error("File not found"));

      await expect(
        TemplateEngine.processTemplate("/nonexistent.md", {})
      ).rejects.toThrow("File not found");
    });

    it("should handle malformed template syntax gracefully", async () => {
      const template = "Hello {{name} - missing closing brace";
      const data = { name: "World" };

      mockFs.readFile.mockResolvedValue(template);

      // Should not throw, but handle gracefully
      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toBe(template); // Returns original if can't parse
    });

    it("should handle circular references in data", async () => {
      const template = "Hello {{user.name}}!";
      const data: any = { user: { name: "Folan" } };
      data.user.self = data.user; // Circular reference

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toBe("Hello Folan!");
    });
  });

  describe("Edge Cases", () => {
    it("should handle empty template", async () => {
      mockFs.readFile.mockResolvedValue("");

      const result = await TemplateEngine.processTemplate("./tests/mock/vault/empty.md", {});
      expect(result).toBe("");
    });

    it("should handle empty data object", async () => {
      const template = "Static content only";
      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        {}
      );
      expect(result).toBe("Static content only");
    });

    it("should handle special characters in variables", async () => {
      const template = "Code: {{code}}";
      const data = { code: 'function test() { return "hello"; }' };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toBe('Code: function test() { return "hello"; }');
    });

    it("should handle multiline content", async () => {
      const template = `
Line 1: {{line1}}
Line 2: {{line2}}
{{#if multiline}}
{{multiline}}
{{/if}}
      `.trim();

      const data = {
        line1: "First line",
        line2: "Second line",
        multiline: "Line A\nLine B\nLine C",
      };

      mockFs.readFile.mockResolvedValue(template);

      const result = await TemplateEngine.processTemplate(
        "./tests/mock/vault/template.md",
        data
      );
      expect(result).toContain("Line 1: First line");
      expect(result).toContain("Line 2: Second line");
      expect(result).toContain("Line A\nLine B\nLine C");
    });
  });
});
