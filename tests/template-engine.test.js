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
const template_engine_1 = require("../src/shared/templates/template-engine");
const fs = __importStar(require("fs/promises"));
// Mock fs module
vitest_1.vi.mock("fs/promises");
const mockFs = vitest_1.vi.mocked(fs);
(0, vitest_1.describe)("TemplateEngine", () => {
    (0, vitest_1.beforeEach)(() => {
        vitest_1.vi.clearAllMocks();
        // Clear the template cache before each test
        template_engine_1.TemplateEngine.clearCache();
    });
    (0, vitest_1.describe)("Variable Substitution", () => {
        (0, vitest_1.it)("should substitute simple variables", async () => {
            const template = "Hello {{name}}, welcome to {{place}}!";
            const data = { name: "Folan", place: "Wonderland" };
            mockFs.readFile.mockResolvedValue(template);
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toBe("Hello Folan, welcome to Wonderland!");
        });
        (0, vitest_1.it)("should handle nested object properties", async () => {
            const template = "User: {{user.name}} ({{user.email}})";
            const data = {
                user: {
                    name: "Jane Doe",
                    email: "jane@example.com",
                },
            };
            mockFs.readFile.mockResolvedValue(template);
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toBe("User: Jane Doe (jane@example.com)");
        });
        (0, vitest_1.it)("should handle missing variables gracefully", async () => {
            const template = "Hello {{name}}, your score is {{score}}!";
            const data = { name: "Folan" }; // score is missing
            mockFs.readFile.mockResolvedValue(template);
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toBe("Hello Folan, your score is !");
        });
        (0, vitest_1.it)("should handle undefined nested properties", async () => {
            const template = "Email: {{user.email}}";
            const data = { user: {} }; // email is missing
            mockFs.readFile.mockResolvedValue(template);
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toBe("Email: ");
        });
    });
    (0, vitest_1.describe)("Conditional Blocks", () => {
        (0, vitest_1.it)("should render conditional blocks when condition is true", async () => {
            const template = `
{{#if hasData}}
This content should appear.
{{/if}}
      `.trim();
            const data = { hasData: true };
            mockFs.readFile.mockResolvedValue(template);
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result.trim()).toBe("This content should appear.");
        });
        (0, vitest_1.it)("should not render conditional blocks when condition is false", async () => {
            const template = `
{{#if hasData}}
This content should NOT appear.
{{/if}}
      `.trim();
            const data = { hasData: false };
            mockFs.readFile.mockResolvedValue(template);
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result.trim()).toBe("");
        });
        (0, vitest_1.it)("should handle nested conditionals", async () => {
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
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toContain("User exists: Admin User");
            (0, vitest_1.expect)(result).toContain("User is admin!");
        });
        (0, vitest_1.it)("should handle array truthiness", async () => {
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
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toContain("Items exist");
            (0, vitest_1.expect)(result).not.toContain("Empty items exist");
        });
    });
    (0, vitest_1.describe)("Complex Templates", () => {
        (0, vitest_1.it)("should handle mixed variable substitution and conditionals", async () => {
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
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toContain("# Test Document");
            (0, vitest_1.expect)(result).toContain("By: Folan Doe");
            (0, vitest_1.expect)(result).toContain("## Sections");
            (0, vitest_1.expect)(result).toContain("Introduction");
            (0, vitest_1.expect)(result).toContain("Score: 85%");
        });
        (0, vitest_1.it)("should handle knowledge note template structure", async () => {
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
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toContain("# Analysis: app.js");
            (0, vitest_1.expect)(result).toContain("- calculateSum (Function)");
            (0, vitest_1.expect)(result).toContain("- Functions: 2");
            (0, vitest_1.expect)(result).toContain("- Classes: 1");
            (0, vitest_1.expect)(result).toContain("- Complexity: 5");
            (0, vitest_1.expect)(result).toContain("- Semantic Score: 75.0%");
            (0, vitest_1.expect)(result).toContain("✅ Code appears well-structured");
        });
    });
    (0, vitest_1.describe)("Caching", () => {
        (0, vitest_1.it)("should cache processed templates", async () => {
            const template = "Hello {{name}}!";
            const data = { name: "World" };
            mockFs.readFile.mockResolvedValue(template);
            // First call
            await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(mockFs.readFile).toHaveBeenCalledTimes(1);
            // Second call should use cache
            await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(mockFs.readFile).toHaveBeenCalledTimes(1); // Still only called once
        });
        (0, vitest_1.it)("should provide cache statistics", () => {
            const stats = template_engine_1.TemplateEngine.getCacheStats();
            (0, vitest_1.expect)(stats).toHaveProperty("size");
            (0, vitest_1.expect)(stats).toHaveProperty("entries");
            (0, vitest_1.expect)(typeof stats.size).toBe("number");
            (0, vitest_1.expect)(Array.isArray(stats.entries)).toBe(true);
        });
        (0, vitest_1.it)("should clear cache", () => {
            template_engine_1.TemplateEngine.clearCache();
            const stats = template_engine_1.TemplateEngine.getCacheStats();
            (0, vitest_1.expect)(stats.size).toBe(0);
            (0, vitest_1.expect)(stats.entries).toHaveLength(0);
        });
    });
    (0, vitest_1.describe)("Error Handling", () => {
        (0, vitest_1.it)("should handle file read errors", async () => {
            mockFs.readFile.mockRejectedValue(new Error("File not found"));
            await (0, vitest_1.expect)(template_engine_1.TemplateEngine.processTemplate("/nonexistent.md", {})).rejects.toThrow("File not found");
        });
        (0, vitest_1.it)("should handle malformed template syntax gracefully", async () => {
            const template = "Hello {{name} - missing closing brace";
            const data = { name: "World" };
            mockFs.readFile.mockResolvedValue(template);
            // Should not throw, but handle gracefully
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toBe(template); // Returns original if can't parse
        });
        (0, vitest_1.it)("should handle circular references in data", async () => {
            const template = "Hello {{user.name}}!";
            const data = { user: { name: "Folan" } };
            data.user.self = data.user; // Circular reference
            mockFs.readFile.mockResolvedValue(template);
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toBe("Hello Folan!");
        });
    });
    (0, vitest_1.describe)("Edge Cases", () => {
        (0, vitest_1.it)("should handle empty template", async () => {
            mockFs.readFile.mockResolvedValue("");
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/empty.md", {});
            (0, vitest_1.expect)(result).toBe("");
        });
        (0, vitest_1.it)("should handle empty data object", async () => {
            const template = "Static content only";
            mockFs.readFile.mockResolvedValue(template);
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", {});
            (0, vitest_1.expect)(result).toBe("Static content only");
        });
        (0, vitest_1.it)("should handle special characters in variables", async () => {
            const template = "Code: {{code}}";
            const data = { code: 'function test() { return "hello"; }' };
            mockFs.readFile.mockResolvedValue(template);
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toBe('Code: function test() { return "hello"; }');
        });
        (0, vitest_1.it)("should handle multiline content", async () => {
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
            const result = await template_engine_1.TemplateEngine.processTemplate("./tests/mock/vault/template.md", data);
            (0, vitest_1.expect)(result).toContain("Line 1: First line");
            (0, vitest_1.expect)(result).toContain("Line 2: Second line");
            (0, vitest_1.expect)(result).toContain("Line A\nLine B\nLine C");
        });
    });
});
