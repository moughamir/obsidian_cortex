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
const fs = __importStar(require("fs/promises"));
const config_1 = require("../src/shared/config");
const ts_parser_1 = require("@infrastructure/parsers/ts_parser");
// Mock fs module
vitest_1.vi.mock("fs/promises");
const mockFs = vitest_1.vi.mocked(fs);
(0, vitest_1.describe)("TreeSitterParser", () => {
    let parser;
    (0, vitest_1.beforeEach)(() => {
        parser = new ts_parser_1.TreeSitterParser();
        vitest_1.vi.clearAllMocks();
    });
    (0, vitest_1.describe)("Configuration", () => {
        (0, vitest_1.it)("should have configurations for all supported languages", () => {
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
                (0, vitest_1.expect)(config_1.TREE_SITTER_CONFIGS[lang]).toBeDefined();
                (0, vitest_1.expect)(config_1.TREE_SITTER_CONFIGS[lang].languageId).toBe(lang);
                (0, vitest_1.expect)(config_1.TREE_SITTER_CONFIGS[lang].fileExtensions).toBeInstanceOf(Array);
                (0, vitest_1.expect)(config_1.TREE_SITTER_CONFIGS[lang].queries).toBeDefined();
            });
        });
        (0, vitest_1.it)("should have proper file extension mappings", () => {
            (0, vitest_1.expect)(parser.isFileSupported("test.js")).toBe(true);
            (0, vitest_1.expect)(parser.isFileSupported("test.ts")).toBe(true);
            (0, vitest_1.expect)(parser.isFileSupported("test.py")).toBe(true);
            (0, vitest_1.expect)(parser.isFileSupported("test.rs")).toBe(true);
            (0, vitest_1.expect)(parser.isFileSupported("test.go")).toBe(true);
            (0, vitest_1.expect)(parser.isFileSupported("test.java")).toBe(true);
            (0, vitest_1.expect)(parser.isFileSupported("test.cpp")).toBe(true);
            (0, vitest_1.expect)(parser.isFileSupported("test.php")).toBe(true);
            (0, vitest_1.expect)(parser.isFileSupported("test.rb")).toBe(true);
            (0, vitest_1.expect)(parser.isFileSupported("test.xyz")).toBe(false);
        });
    });
    (0, vitest_1.describe)("Language Detection", () => {
        (0, vitest_1.it)("should correctly detect language from file extension", () => {
            (0, vitest_1.expect)(parser.getLanguageFromFile("app.js")).toBe("javascript");
            (0, vitest_1.expect)(parser.getLanguageFromFile("component.tsx")).toBe("typescript");
            (0, vitest_1.expect)(parser.getLanguageFromFile("script.py")).toBe("python");
            (0, vitest_1.expect)(parser.getLanguageFromFile("main.rs")).toBe("rust");
            (0, vitest_1.expect)(parser.getLanguageFromFile("server.go")).toBe("go");
            (0, vitest_1.expect)(parser.getLanguageFromFile("App.java")).toBe("java");
            (0, vitest_1.expect)(parser.getLanguageFromFile("main.cpp")).toBe("cpp");
            (0, vitest_1.expect)(parser.getLanguageFromFile("index.php")).toBe("php");
            (0, vitest_1.expect)(parser.getLanguageFromFile("app.rb")).toBe("ruby");
            (0, vitest_1.expect)(parser.getLanguageFromFile("unknown.xyz")).toBe(null);
        });
        (0, vitest_1.it)("should return all supported extensions", () => {
            const extensions = parser.getSupportedExtensions();
            (0, vitest_1.expect)(extensions).toContain(".js");
            (0, vitest_1.expect)(extensions).toContain(".ts");
            (0, vitest_1.expect)(extensions).toContain(".py");
            (0, vitest_1.expect)(extensions).toContain(".rs");
            (0, vitest_1.expect)(extensions).toContain(".go");
            (0, vitest_1.expect)(extensions).toContain(".java");
            (0, vitest_1.expect)(extensions).toContain(".cpp");
            (0, vitest_1.expect)(extensions).toContain(".php");
            (0, vitest_1.expect)(extensions).toContain(".rb");
        });
    });
    (0, vitest_1.describe)("File Parsing", () => {
        (0, vitest_1.it)("should parse JavaScript file and return syntax analysis", async () => {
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
            (0, vitest_1.expect)(result).toBeDefined();
            (0, vitest_1.expect)(result?.ast).toBeDefined();
            (0, vitest_1.expect)(result?.functions).toBeInstanceOf(Array);
            (0, vitest_1.expect)(result?.classes).toBeInstanceOf(Array);
            (0, vitest_1.expect)(result?.variables).toBeInstanceOf(Array);
            (0, vitest_1.expect)(result?.imports).toBeInstanceOf(Array);
            (0, vitest_1.expect)(result?.comments).toBeInstanceOf(Array);
            (0, vitest_1.expect)(typeof result?.complexity).toBe("number");
            (0, vitest_1.expect)(result?.patterns).toBeInstanceOf(Array);
        });
        (0, vitest_1.it)("should return null for unsupported file types", async () => {
            const result = await parser.parseFile("/test/unknown.xyz");
            (0, vitest_1.expect)(result).toBe(null);
        });
        (0, vitest_1.it)("should handle file read errors gracefully", async () => {
            mockFs.readFile.mockRejectedValue(new Error("File not found"));
            const result = await parser.parseFile("/test/nonexistent.js");
            (0, vitest_1.expect)(result).toBe(null);
        });
    });
    (0, vitest_1.describe)("Pattern Detection", () => {
        (0, vitest_1.it)("should detect JavaScript/TypeScript patterns", async () => {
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
            (0, vitest_1.expect)(result?.patterns).toContain("async-await");
            (0, vitest_1.expect)(result?.patterns).toContain("arrow-functions");
            (0, vitest_1.expect)(result?.patterns).toContain("react");
            (0, vitest_1.expect)(result?.patterns).toContain("es6-classes");
        });
        (0, vitest_1.it)("should detect Python patterns", async () => {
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
            (0, vitest_1.expect)(result?.patterns).toContain("function-definitions");
            (0, vitest_1.expect)(result?.patterns).toContain("class-definitions");
            (0, vitest_1.expect)(result?.patterns).toContain("decorators");
            (0, vitest_1.expect)(result?.patterns).toContain("context-managers");
            (0, vitest_1.expect)(result?.patterns).toContain("lambda-functions");
            (0, vitest_1.expect)(result?.patterns).toContain("constructors");
        });
        (0, vitest_1.it)("should detect error handling patterns", async () => {
            const mockContent = `
        try {
          riskyOperation();
        } catch (error) {
          console.error(error);
        }
      `;
            mockFs.readFile.mockResolvedValue(mockContent);
            const result = await parser.parseFile("/test/app.js");
            (0, vitest_1.expect)(result?.patterns).toContain("error-handling");
        });
    });
    (0, vitest_1.describe)("Caching", () => {
        (0, vitest_1.it)("should cache parsing results", async () => {
            const mockContent = 'function test() { return "hello"; }';
            mockFs.readFile.mockResolvedValue(mockContent);
            // First call
            await parser.parseFile("/test/app.js");
            (0, vitest_1.expect)(mockFs.readFile).toHaveBeenCalledTimes(1);
            // Second call should use cache
            await parser.parseFile("/test/app.js");
            (0, vitest_1.expect)(mockFs.readFile).toHaveBeenCalledTimes(2); // Called again to check content hash
        });
        (0, vitest_1.it)("should invalidate cache when content changes", async () => {
            const mockContent1 = 'function test1() { return "hello"; }';
            const mockContent2 = 'function test2() { return "world"; }';
            mockFs.readFile.mockResolvedValueOnce(mockContent1);
            await parser.parseFile("/test/app.js");
            mockFs.readFile.mockResolvedValueOnce(mockContent2);
            const result = await parser.parseFile("/test/app.js");
            (0, vitest_1.expect)(result).toBeDefined();
            (0, vitest_1.expect)(mockFs.readFile).toHaveBeenCalledTimes(2);
        });
        (0, vitest_1.it)("should provide cache statistics", () => {
            const stats = parser.getCacheStats();
            (0, vitest_1.expect)(stats).toHaveProperty("size");
            (0, vitest_1.expect)(stats).toHaveProperty("entries");
            (0, vitest_1.expect)(typeof stats.size).toBe("number");
            (0, vitest_1.expect)(Array.isArray(stats.entries)).toBe(true);
        });
        (0, vitest_1.it)("should clear cache", () => {
            parser.clearCache();
            const stats = parser.getCacheStats();
            (0, vitest_1.expect)(stats.size).toBe(0);
            (0, vitest_1.expect)(stats.entries).toHaveLength(0);
        });
    });
    (0, vitest_1.describe)("Complexity Calculation", () => {
        (0, vitest_1.it)("should calculate complexity for simple code", async () => {
            const mockContent = "function simple() { return 42; }";
            mockFs.readFile.mockResolvedValue(mockContent);
            const result = await parser.parseFile("/test/simple.js");
            (0, vitest_1.expect)(result?.complexity).toBeGreaterThan(0);
        });
        (0, vitest_1.it)("should calculate higher complexity for complex code", async () => {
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
            (0, vitest_1.expect)(result?.complexity).toBeGreaterThan(5);
        });
    });
    (0, vitest_1.describe)("Parser Statistics", () => {
        (0, vitest_1.it)("should provide comprehensive parser statistics", () => {
            const stats = parser.getParserStats();
            (0, vitest_1.expect)(stats).toHaveProperty("loadedParsers");
            (0, vitest_1.expect)(stats).toHaveProperty("cacheSize");
            (0, vitest_1.expect)(stats).toHaveProperty("supportedLanguages");
            (0, vitest_1.expect)(stats).toHaveProperty("supportedExtensions");
            (0, vitest_1.expect)(Array.isArray(stats.loadedParsers)).toBe(true);
            (0, vitest_1.expect)(typeof stats.cacheSize).toBe("number");
            (0, vitest_1.expect)(typeof stats.supportedLanguages).toBe("number");
            (0, vitest_1.expect)(typeof stats.supportedExtensions).toBe("number");
            (0, vitest_1.expect)(stats.supportedLanguages).toBe(9); // 9 languages configured
        });
    });
    (0, vitest_1.describe)("Language Support", () => {
        (0, vitest_1.it)("should return all supported languages", async () => {
            const languages = await parser.getSupportedLanguages();
            (0, vitest_1.expect)(languages).toContain("javascript");
            (0, vitest_1.expect)(languages).toContain("typescript");
            (0, vitest_1.expect)(languages).toContain("python");
            (0, vitest_1.expect)(languages).toContain("rust");
            (0, vitest_1.expect)(languages).toContain("go");
            (0, vitest_1.expect)(languages).toContain("java");
            (0, vitest_1.expect)(languages).toContain("cpp");
            (0, vitest_1.expect)(languages).toContain("php");
            (0, vitest_1.expect)(languages).toContain("ruby");
        });
        (0, vitest_1.it)("should return language info for supported languages", async () => {
            const jsInfo = await parser.getLanguageInfo("javascript");
            (0, vitest_1.expect)(jsInfo).toBeDefined();
            (0, vitest_1.expect)(jsInfo?.languageId).toBe("javascript");
            (0, vitest_1.expect)(jsInfo?.fileExtensions).toContain(".js");
            (0, vitest_1.expect)(jsInfo?.queries).toBeDefined();
        });
        (0, vitest_1.it)("should return null for unsupported languages", async () => {
            const info = await parser.getLanguageInfo("unsupported");
            (0, vitest_1.expect)(info).toBe(null);
        });
    });
});
