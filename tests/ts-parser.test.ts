import { describe, it, expect, beforeEach, vi } from "vitest";

import * as fs from "fs/promises";
import { TREE_SITTER_CONFIGS } from "../src/shared/config";
import { TreeSitterParser } from "@infrastructure/parsers/ts_parser";

// Mock fs module
vi.mock("fs/promises");
const mockFs = vi.mocked(fs);

describe("TreeSitterParser", () => {
  let parser: TreeSitterParser;

  beforeEach(() => {
    parser = new TreeSitterParser();
    vi.clearAllMocks();
  });

  describe("Configuration", () => {
    it("should have configurations for all supported languages", () => {
      const expectedLanguages = [
        "javascript",
        "typescript",
        "python",
        "rust",
        "go",
        "java",
        "cpp",
        "php",
        "ruby",
      ];

      expectedLanguages.forEach((lang) => {
        expect(TREE_SITTER_CONFIGS[lang]).toBeDefined();
        expect(TREE_SITTER_CONFIGS[lang].languageId).toBe(lang);
        expect(TREE_SITTER_CONFIGS[lang].fileExtensions).toBeInstanceOf(Array);
        expect(TREE_SITTER_CONFIGS[lang].queries).toBeDefined();
      });
    });

    it("should have proper file extension mappings", () => {
      expect(parser.isFileSupported("test.js")).toBe(true);
      expect(parser.isFileSupported("test.ts")).toBe(true);
      expect(parser.isFileSupported("test.py")).toBe(true);
      expect(parser.isFileSupported("test.rs")).toBe(true);
      expect(parser.isFileSupported("test.go")).toBe(true);
      expect(parser.isFileSupported("test.java")).toBe(true);
      expect(parser.isFileSupported("test.cpp")).toBe(true);
      expect(parser.isFileSupported("test.php")).toBe(true);
      expect(parser.isFileSupported("test.rb")).toBe(true);
      expect(parser.isFileSupported("test.xyz")).toBe(false);
    });
  });

  describe("Language Detection", () => {
    it("should correctly detect language from file extension", () => {
      expect(parser.getLanguageFromFile("app.js")).toBe("javascript");
      expect(parser.getLanguageFromFile("component.tsx")).toBe("typescript");
      expect(parser.getLanguageFromFile("script.py")).toBe("python");
      expect(parser.getLanguageFromFile("main.rs")).toBe("rust");
      expect(parser.getLanguageFromFile("server.go")).toBe("go");
      expect(parser.getLanguageFromFile("App.java")).toBe("java");
      expect(parser.getLanguageFromFile("main.cpp")).toBe("cpp");
      expect(parser.getLanguageFromFile("index.php")).toBe("php");
      expect(parser.getLanguageFromFile("app.rb")).toBe("ruby");
      expect(parser.getLanguageFromFile("unknown.xyz")).toBe(null);
    });

    it("should return all supported extensions", () => {
      const extensions = parser.getSupportedExtensions();
      expect(extensions).toContain(".js");
      expect(extensions).toContain(".ts");
      expect(extensions).toContain(".py");
      expect(extensions).toContain(".rs");
      expect(extensions).toContain(".go");
      expect(extensions).toContain(".java");
      expect(extensions).toContain(".cpp");
      expect(extensions).toContain(".php");
      expect(extensions).toContain(".rb");
    });
  });

  describe("File Parsing", () => {
    it("should parse JavaScript file and return syntax analysis", async () => {
      const mockContent = `
        function hello(name) {
          return \`Hello, \${name}!\`;
        }
        
        class Greeter {
          constructor(greeting) {
            this.greeting = greeting;
          }
        }
      `;

      mockFs.readFile.mockResolvedValue(mockContent);

      const result = await parser.parseFile("/test/app.js");

      expect(result).toBeDefined();
      expect(result?.ast).toBeDefined();
      expect(result?.functions).toBeInstanceOf(Array);
      expect(result?.classes).toBeInstanceOf(Array);
      expect(result?.variables).toBeInstanceOf(Array);
      expect(result?.imports).toBeInstanceOf(Array);
      expect(result?.comments).toBeInstanceOf(Array);
      expect(typeof result?.complexity).toBe("number");
      expect(result?.patterns).toBeInstanceOf(Array);
    });

    it("should return null for unsupported file types", async () => {
      const result = await parser.parseFile("/test/unknown.xyz");
      expect(result).toBe(null);
    });

    it("should handle file read errors gracefully", async () => {
      mockFs.readFile.mockRejectedValue(new Error("File not found"));

      const result = await parser.parseFile("/test/nonexistent.js");
      expect(result).toBe(null);
    });
  });

  describe("Pattern Detection", () => {
    it("should detect JavaScript/TypeScript patterns", async () => {
      const mockContent = `
        async function fetchData() {
          const data = await fetch('/api/data');
          return data.json();
        }
        
        const arrow = () => console.log('arrow function');
        
        class Component extends React.Component {
          render() {
            return <div>Hello</div>;
          }
        }
      `;

      mockFs.readFile.mockResolvedValue(mockContent);

      const result = await parser.parseFile("/test/app.js");

      expect(result?.patterns).toContain("async-await");
      expect(result?.patterns).toContain("arrow-functions");
      expect(result?.patterns).toContain("react");
      expect(result?.patterns).toContain("es6-classes");
    });

    it("should detect Python patterns", async () => {
      const mockContent = `
        def hello_world():
            print("Hello, World!")
            
        class MyClass:
            def __init__(self):
                self.value = 42
                
        @decorator
        def decorated_function():
            pass
            
        with open('file.txt') as f:
            content = f.read()
            
        lambda x: x * 2
      `;

      mockFs.readFile.mockResolvedValue(mockContent);

      const result = await parser.parseFile("/test/app.py");

      expect(result?.patterns).toContain("function-definitions");
      expect(result?.patterns).toContain("class-definitions");
      expect(result?.patterns).toContain("decorators");
      expect(result?.patterns).toContain("context-managers");
      expect(result?.patterns).toContain("lambda-functions");
      expect(result?.patterns).toContain("constructors");
    });

    it("should detect error handling patterns", async () => {
      const mockContent = `
        try {
          riskyOperation();
        } catch (error) {
          console.error(error);
        }
      `;

      mockFs.readFile.mockResolvedValue(mockContent);

      const result = await parser.parseFile("/test/app.js");

      expect(result?.patterns).toContain("error-handling");
    });
  });

  describe("Caching", () => {
    it("should cache parsing results", async () => {
      const mockContent = 'function test() { return "hello"; }';
      mockFs.readFile.mockResolvedValue(mockContent);

      // First call
      await parser.parseFile("/test/app.js");
      expect(mockFs.readFile).toHaveBeenCalledTimes(1);

      // Second call should use cache
      await parser.parseFile("/test/app.js");
      expect(mockFs.readFile).toHaveBeenCalledTimes(2); // Called again to check content hash
    });

    it("should invalidate cache when content changes", async () => {
      const mockContent1 = 'function test1() { return "hello"; }';
      const mockContent2 = 'function test2() { return "world"; }';

      mockFs.readFile.mockResolvedValueOnce(mockContent1);
      await parser.parseFile("/test/app.js");

      mockFs.readFile.mockResolvedValueOnce(mockContent2);
      const result = await parser.parseFile("/test/app.js");

      expect(result).toBeDefined();
      expect(mockFs.readFile).toHaveBeenCalledTimes(2);
    });

    it("should provide cache statistics", () => {
      const stats = parser.getCacheStats();
      expect(stats).toHaveProperty("size");
      expect(stats).toHaveProperty("entries");
      expect(typeof stats.size).toBe("number");
      expect(Array.isArray(stats.entries)).toBe(true);
    });

    it("should clear cache", () => {
      parser.clearCache();
      const stats = parser.getCacheStats();
      expect(stats.size).toBe(0);
      expect(stats.entries).toHaveLength(0);
    });
  });

  describe("Complexity Calculation", () => {
    it("should calculate complexity for simple code", async () => {
      const mockContent = "function simple() { return 42; }";
      mockFs.readFile.mockResolvedValue(mockContent);

      const result = await parser.parseFile("/test/simple.js");
      expect(result?.complexity).toBeGreaterThan(0);
    });

    it("should calculate higher complexity for complex code", async () => {
      const mockContent = `
        function complex(x) {
          if (x > 0) {
            for (let i = 0; i < x; i++) {
              if (i % 2 === 0) {
                try {
                  processEven(i);
                } catch (error) {
                  handleError(error);
                }
              } else {
                processOdd(i);
              }
            }
          } else {
            return null;
          }
        }
      `;
      mockFs.readFile.mockResolvedValue(mockContent);

      const result = await parser.parseFile("/test/complex.js");
      expect(result?.complexity).toBeGreaterThan(5);
    });
  });

  describe("Parser Statistics", () => {
    it("should provide comprehensive parser statistics", () => {
      const stats = parser.getParserStats();

      expect(stats).toHaveProperty("loadedParsers");
      expect(stats).toHaveProperty("cacheSize");
      expect(stats).toHaveProperty("supportedLanguages");
      expect(stats).toHaveProperty("supportedExtensions");

      expect(Array.isArray(stats.loadedParsers)).toBe(true);
      expect(typeof stats.cacheSize).toBe("number");
      expect(typeof stats.supportedLanguages).toBe("number");
      expect(typeof stats.supportedExtensions).toBe("number");

      expect(stats.supportedLanguages).toBe(9); // 9 languages configured
    });
  });

  describe("Language Support", () => {
    it("should return all supported languages", async () => {
      const languages = await parser.getSupportedLanguages();
      expect(languages).toContain("javascript");
      expect(languages).toContain("typescript");
      expect(languages).toContain("python");
      expect(languages).toContain("rust");
      expect(languages).toContain("go");
      expect(languages).toContain("java");
      expect(languages).toContain("cpp");
      expect(languages).toContain("php");
      expect(languages).toContain("ruby");
    });

    it("should return language info for supported languages", async () => {
      const jsInfo = await parser.getLanguageInfo("javascript");
      expect(jsInfo).toBeDefined();
      expect(jsInfo?.languageId).toBe("javascript");
      expect(jsInfo?.fileExtensions).toContain(".js");
      expect(jsInfo?.queries).toBeDefined();
    });

    it("should return null for unsupported languages", async () => {
      const info = await parser.getLanguageInfo("unsupported");
      expect(info).toBe(null);
    });
  });
});
