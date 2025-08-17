// MCP-LSP-Obsidian Integration System
// This system combines Model Context Protocol, Language Server Protocol, and Obsidian Vault
// for intelligent knowledge-based code analysis and development workflow

import { EventEmitter } from 'events';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createHash } from 'crypto';
// Tree-sitter imports (would be actual tree-sitter packages in production)
// import Parser from 'tree-sitter';
// import TreeSitterJavaScript from 'tree-sitter-javascript';

// ============================================================================
// Core Interfaces and Types
// ============================================================================

interface MCPMessage {
  jsonrpc: '2.0';
  id?: string | number;
  method?: string;
  params?: any;
  result?: any;
  error?: MCPError;
}

interface MCPError {
  code: number;
  message: string;
  data?: any;
}

interface LSPPosition {
  line: number;
  character: number;
}

interface LSPRange {
  start: LSPPosition;
  end: LSPPosition;
}

interface LSPSymbol {
  name: string;
  kind: number;
  location: {
    uri: string;
    range: LSPRange;
  };
  detail?: string;
}

interface ObsidianNote {
  path: string;
  content: string;
  frontmatter?: Record<string, any>;
  tags: string[];
  links: string[];
  backlinks: string[];
  lastModified: Date;
}

interface TreeSitterNode {
  type: string;
  text: string;
  startPosition: { row: number; column: number };
  endPosition: { row: number; column: number };
  children: TreeSitterNode[];
  parent?: TreeSitterNode;
  isNamed: boolean;
}

interface TreeSitterQuery {
  pattern: string;
  captures: { name: string; node: TreeSitterNode }[];
}

interface SyntaxAnalysis {
  ast: TreeSitterNode;
  functions: TreeSitterNode[];
  classes: TreeSitterNode[];
  variables: TreeSitterNode[];
  imports: TreeSitterNode[];
  comments: TreeSitterNode[];
  complexity: number;
  patterns: string[];
}

interface KnowledgeContext {
  codeSymbols: LSPSymbol[];
  relatedNotes: ObsidianNote[];
  dependencies: string[];
  semanticScore: number;
  syntaxAnalysis?: SyntaxAnalysis;
  astPatterns?: string[];
}

// ============================================================================
// MCP Server Implementation
// ============================================================================

class MCPServer extends EventEmitter {
  private capabilities: any;
  private tools: Map<string, Function> = new Map();
  private resources: Map<string, Function> = new Map();

  constructor() {
    super();
    this.capabilities = {
      tools: {},
      resources: {},
      prompts: {}
    };
  }

  registerTool(name: string, handler: Function, schema: any) {
    this.tools.set(name, handler);
    this.capabilities.tools[name] = schema;
  }

  registerResource(uri: string, handler: Function) {
    this.resources.set(uri, handler);
  }

  async handleRequest(message: MCPMessage): Promise<MCPMessage> {
    const { method, params, id } = message;

    try {
      switch (method) {
        case 'initialize':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: '2024-11-05',
              capabilities: this.capabilities,
              serverInfo: {
                name: 'mcp-lsp-obsidian-server',
                version: '1.0.0'
              }
            }
          };

        case 'tools/call':
          const toolName = params.name;
          const toolHandler = this.tools.get(toolName);
          if (!toolHandler) {
            throw new Error(`Tool ${toolName} not found`);
          }
          const result = await toolHandler(params.arguments);
          return { jsonrpc: '2.0', id, result };

        case 'resources/read':
          const resourceUri = params.uri;
          const resourceHandler = this.resources.get(resourceUri);
          if (!resourceHandler) {
            throw new Error(`Resource ${resourceUri} not found`);
          }
          const content = await resourceHandler(params);
          return { jsonrpc: '2.0', id, result: { contents: [content] } };

        default:
          throw new Error(`Method ${method} not supported`);
      }
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32603,
          message: error.message
        }
      };
    }
  }
}

// ============================================================================
// LSP Client Implementation
// ============================================================================

interface LSPServerConfig {
  command: string;
  args: string[];
  languageId: string;
  fileExtensions: string[];
  initializationOptions?: any;
  settings?: any;
  customCapabilities?: any;
}

class LSPClient extends EventEmitter {
  private serverProcess: any;
  private requestId: number = 0;
  private pendingRequests: Map<number, Function> = new Map();
  private isInitialized: boolean = false;

  constructor(private config: LSPServerConfig) {
    super();
  }

  async initialize(rootUri: string) {
    const id = ++this.requestId;
    const initParams = {
      processId: process.pid,
      rootUri,
      capabilities: {
        textDocument: {
          hover: { contentFormat: ['markdown', 'plaintext'] },
          definition: { linkSupport: true },
          references: { context: { includeDeclaration: true } },
          documentSymbol: { hierarchicalDocumentSymbolSupport: true },
          workspaceSymbol: { symbolKind: { valueSet: [1, 2, 3, 4, 5, 6] } }
        },
        workspace: {
          workspaceFolders: true,
          symbol: { symbolKind: { valueSet: [1, 2, 3, 4, 5, 6] } }
        }
      }
    };

    return this.sendRequest('initialize', initParams);
  }

  async sendRequest(method: string, params: any): Promise<any> {
    const id = ++this.requestId;
    const message = {
      jsonrpc: '2.0',
      id,
      method,
      params
    };

    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject });
      this.sendMessage(message);
      
      // Timeout after 30 seconds
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error('LSP request timeout'));
        }
      }, 30000);
    // Get supported languages tool
    this.mcpServer.registerTool('get_supported_languages', async () => {
      const languages = await this.lspManager.getAllSupportedLanguages();
      const languageInfo = {};
      
      for (const lang of languages) {
        const config = LSP_CONFIGS[lang];
        languageInfo[lang] = {
          command: config.command,
          fileExtensions: config.fileExtensions,
          capabilities: await this.lspManager.getLanguageCapabilities(lang)
        };
      }
      
      return { languages: languageInfo };
    }, {
      description: 'Get list of supported programming languages and their LSP configurations',
      inputSchema: {
        type: 'object',
        properties: {},
        required: []
      }
    });
  }

  private sendMessage(message: any) {
    // Implementation would send message to LSP server process
    // This is a simplified version
    console.log('Sending LSP message:', message);
  }

  async getSymbols(uri: string): Promise<LSPSymbol[]> {
    return this.sendRequest('textDocument/documentSymbol', {
      textDocument: { uri }
    });
  }

  async findReferences(uri: string, position: LSPPosition): Promise<any[]> {
    return this.sendRequest('textDocument/references', {
      textDocument: { uri },
      position,
      context: { includeDeclaration: true }
    });
  }

  async getDefinition(uri: string, position: LSPPosition): Promise<any[]> {
    return this.sendRequest('textDocument/definition', {
      textDocument: { uri },
      position
    });
  }
}

// ============================================================================
// Obsidian Vault Manager
// ============================================================================

class ObsidianVaultManager {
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
      const content = await fs.readFile(file, 'utf-8');
      const note = await this.parseNote(file, content);
      this.notes.set(note.path, note);
    }
  }

  private async getAllMarkdownFiles(dir: string): Promise<string[]> {
    const files: string[] = [];
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...await this.getAllMarkdownFiles(fullPath));
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        files.push(fullPath);
      }
    }
    
    return files;
  }

  private async parseNote(filePath: string, content: string): Promise<ObsidianNote> {
    const relativePath = path.relative(this.vaultPath, filePath);
    const stats = await fs.stat(filePath);
    
    // Parse frontmatter
    let frontmatter: Record<string, any> = {};
    let bodyContent = content;
    
    if (content.startsWith('---\n')) {
      const endIndex = content.indexOf('\n---\n', 4);
      if (endIndex !== -1) {
        const frontmatterText = content.substring(4, endIndex);
        bodyContent = content.substring(endIndex + 5);
        // Simple YAML parsing (would use proper YAML parser in production)
        frontmatterText.split('\n').forEach(line => {
          const [key, ...valueParts] = line.split(':');
          if (key && valueParts.length > 0) {
            frontmatter[key.trim()] = valueParts.join(':').trim();
          }
        });
      }
    }

    // Extract tags
    const tagMatches = bodyContent.match(/#[\w-]+/g) || [];
    const tags = tagMatches.map(tag => tag.substring(1));

    // Extract wikilinks
    const linkMatches = bodyContent.match(/\[\[([^\]]+)\]\]/g) || [];
    const links = linkMatches.map(link => link.slice(2, -2));

    return {
      path: relativePath,
      content: bodyContent,
      frontmatter,
      tags,
      links,
      backlinks: [], // Will be populated during index building
      lastModified: stats.mtime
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
      const noteTitle = path.basename(note.path, '.md');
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
        const hasAllTags = tags.every(tag => note.tags.includes(tag));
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

  async getRelatedNotes(notePath: string, maxResults: number = 10): Promise<ObsidianNote[]> {
    const note = this.notes.get(notePath);
    if (!note) return [];

    const related: { note: ObsidianNote; score: number }[] = [];

    for (const [path, otherNote] of this.notes) {
      if (path === notePath) continue;

      let score = 0;

      // Score based on shared tags
      const sharedTags = note.tags.filter(tag => otherNote.tags.includes(tag));
      score += sharedTags.length * 2;

      // Score based on links
      if (note.links.includes(path.replace('.md', '')) || 
          otherNote.links.includes(notePath.replace('.md', ''))) {
        score += 5;
      }

      // Score based on content similarity (simplified)
      const noteWords = new Set(note.content.toLowerCase().split(/\s+/));
      const otherWords = new Set(otherNote.content.toLowerCase().split(/\s+/));
      const commonWords = new Set([...noteWords].filter(word => otherWords.has(word)));
      score += Math.min(commonWords.size / 10, 3);

      if (score > 0) {
        related.push({ note: otherNote, score });
      }
    }

    return related
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults)
      .map(item => item.note);
  }

  async createNote(title: string, content: string, tags: string[] = []): Promise<string> {
    const fileName = `${title.replace(/[^a-zA-Z0-9\s-]/g, '').replace(/\s+/g, '-')}.md`;
    const filePath = path.join(this.vaultPath, fileName);
    
    let fullContent = '';
    if (tags.length > 0) {
      fullContent += '---\n';
      fullContent += `tags: [${tags.map(tag => `"${tag}"`).join(', ')}]\n`;
      fullContent += '---\n\n';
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

// ============================================================================
// Integrated Knowledge Context System
// ============================================================================

class KnowledgeContextSystem {
  constructor(
    private lspClient: LSPClient,
    private obsidianVault: ObsidianVaultManager
  ) {}

  async getContextForFile(filePath: string): Promise<KnowledgeContext> {
    const fileUri = `file://${filePath}`;
    
    // Get code symbols from LSP
    const symbols = await this.lspClient.getSymbols(fileUri);
    
    // Search for related notes based on file name and symbols
    const fileName = path.basename(filePath, path.extname(filePath));
    const symbolNames = symbols.map(s => s.name);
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

  private calculateSemanticScore(symbols: LSPSymbol[], notes: ObsidianNote[]): number {
    // Simple scoring algorithm - would be more sophisticated in production
    let score = 0;
    score += symbols.length * 0.1; // More symbols = more complex = higher score
    score += notes.length * 0.2; // More related notes = better documented = higher score
    return Math.min(score, 1.0);
  }

  private async extractDependencies(filePath: string): Promise<string[]> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const importMatches = content.match(/import.*from\s+['"]([^'"]+)['"]/g) || [];
      const requireMatches = content.match(/require\(['"]([^'"]+)['"]\)/g) || [];
      
      const dependencies = [
        ...importMatches.map(match => match.match(/from\s+['"]([^'"]+)['"]/)?.[1] || ''),
        ...requireMatches.map(match => match.match(/require\(['"]([^'"]+)['"]\)/)?.[1] || '')
      ].filter(dep => dep && !dep.startsWith('.'));

      return [...new Set(dependencies)];
    } catch {
      return [];
    }
  }

  async generateKnowledgeNote(context: KnowledgeContext, filePath: string): Promise<string> {
    const fileName = path.basename(filePath);
    const content = `# Code Analysis: ${fileName}

## Overview
This note contains analysis and documentation for \`${fileName}\`.

## Symbols
${context.codeSymbols.map(symbol => `- **${symbol.name}** (${symbol.kind})`).join('\n')}

## Dependencies
${context.dependencies.map(dep => `- ${dep}`).join('\n')}

## Related Documentation
${context.relatedNotes.map(note => `- [[${note.path.replace('.md', '')}]]`).join('\n')}

## Semantic Score
${(context.semanticScore * 100).toFixed(1)}% - Indicates how well documented this code is.

---
*Generated automatically by MCP-LSP-Obsidian integration*
`;

    const noteTitle = `code-analysis-${fileName.replace(/\./g, '-')}`;
    const notePath = await this.obsidianVault.createNote(
      noteTitle, 
      content, 
      ['code-analysis', 'auto-generated']
    );

    return notePath;
  }
}

// ============================================================================
// Tree-sitter Parser Manager
// ============================================================================

interface TreeSitterLanguageConfig {
  languageId: string;
  fileExtensions: string[];
  parserModule: string; // Name of tree-sitter parser package
  queries: {
    functions: string;
    classes: string;
    variables: string;
    imports: string;
    comments: string;
  };
}

const TREE_SITTER_CONFIGS: Record<string, TreeSitterLanguageConfig> = {
  javascript: {
    languageId: 'javascript',
    fileExtensions: ['.js', '.jsx', '.mjs'],
    parserModule: 'tree-sitter-javascript',
    queries: {
      functions: '(function_declaration name: (identifier) @func-name) (arrow_function) @arrow-func (method_definition name: (property_identifier) @method-name)',
      classes: '(class_declaration name: (identifier) @class-name)',
      variables: '(variable_declarator name: (identifier) @var-name) (lexical_declaration (variable_declarator name: (identifier) @let-name))',
      imports: '(import_statement source: (string) @import-path) (import_clause (identifier) @import-name)',
      comments: '(comment) @comment'
    }
  },
  
  typescript: {
    languageId: 'typescript',
    fileExtensions: ['.ts', '.tsx'],
    parserModule: 'tree-sitter-typescript',
    queries: {
      functions: '(function_declaration name: (identifier) @func-name) (method_definition name: (property_identifier) @method-name) (arrow_function)',
      classes: '(class_declaration name: (type_identifier) @class-name) (interface_declaration name: (type_identifier) @interface-name)',
      variables: '(variable_declarator name: (identifier) @var-name) (lexical_declaration (variable_declarator name: (identifier) @let-name))',
      imports: '(import_statement source: (string) @import-path)',
      comments: '(comment) @comment'
    }
  },

  python: {
    languageId: 'python',
    fileExtensions: ['.py'],
    parserModule: 'tree-sitter-python',
    queries: {
      functions: '(function_definition name: (identifier) @func-name) (async_function_definition name: (identifier) @async-func-name)',
      classes: '(class_definition name: (identifier) @class-name)',
      variables: '(assignment left: (identifier) @var-name) (augmented_assignment left: (identifier) @aug-var)',
      imports: '(import_statement name: (dotted_name) @import-name) (import_from_statement module_name: (dotted_name) @from-module)',
      comments: '(comment) @comment'
    }
  },

  rust: {
    languageId: 'rust',
    fileExtensions: ['.rs'],
    parserModule: 'tree-sitter-rust',
    queries: {
      functions: '(function_item name: (identifier) @func-name) (impl_item (function_item name: (identifier) @method-name))',
      classes: '(struct_item name: (type_identifier) @struct-name) (enum_item name: (type_identifier) @enum-name) (impl_item type: (type_identifier) @impl-type)',
      variables: '(let_declaration pattern: (identifier) @var-name) (const_item name: (identifier) @const-name)',
      imports: '(use_declaration argument: (scoped_identifier) @use-path)',
      comments: '(line_comment) @line-comment (block_comment) @block-comment'
    }
  },

  go: {
    languageId: 'go',
    fileExtensions: ['.go'],
    parserModule: 'tree-sitter-go',
    queries: {
      functions: '(function_declaration name: (identifier) @func-name) (method_declaration name: (field_identifier) @method-name)',
      classes: '(type_declaration (type_spec name: (type_identifier) @type-name))',
      variables: '(var_declaration (var_spec name: (identifier) @var-name)) (short_var_declaration left: (expression_list (identifier) @short-var))',
      imports: '(import_declaration (import_spec path: (interpreted_string_literal) @import-path))',
      comments: '(comment) @comment'
    }
  },

  java: {
    languageId: 'java',
    fileExtensions: ['.java'],
    parserModule: 'tree-sitter-java',
    queries: {
      functions: '(method_declaration name: (identifier) @method-name) (constructor_declaration name: (identifier) @constructor-name)',
      classes: '(class_declaration name: (identifier) @class-name) (interface_declaration name: (identifier) @interface-name)',
      variables: '(variable_declarator name: (identifier) @var-name) (field_declaration declarator: (variable_declarator name: (identifier) @field-name))',
      imports: '(import_declaration (scoped_identifier) @import-name)',
      comments: '(line_comment) @line-comment (block_comment) @block-comment'
    }
  },

  cpp: {
    languageId: 'cpp',
    fileExtensions: ['.cpp', '.cc', '.cxx', '.c', '.h', '.hpp'],
    parserModule: 'tree-sitter-cpp',
    queries: {
      functions: '(function_definition declarator: (function_declarator declarator: (identifier) @func-name)) (declaration declarator: (function_declarator declarator: (identifier) @func-decl))',
      classes: '(class_specifier name: (type_identifier) @class-name) (struct_specifier name: (type_identifier) @struct-name)',
      variables: '(declaration declarator: (identifier) @var-name) (parameter_declaration declarator: (identifier) @param-name)',
      imports: '(preproc_include path: (string_literal) @include-path) (preproc_include path: (system_lib_string) @system-include)',
      comments: '(comment) @comment'
    }
  },

  php: {
    languageId: 'php',
    fileExtensions: ['.php'],
    parserModule: 'tree-sitter-php',
    queries: {
      functions: '(function_definition name: (name) @func-name) (method_declaration name: (name) @method-name)',
      classes: '(class_declaration name: (name) @class-name) (interface_declaration name: (name) @interface-name)',
      variables: '(variable_name) @var-name (property_declaration (property_element (variable_name) @property-name))',
      imports: '(namespace_use_declaration (namespace_use_clause (name) @use-name))',
      comments: '(comment) @comment'
    }
  },

  ruby: {
    languageId: 'ruby',
    fileExtensions: ['.rb'],
    parserModule: 'tree-sitter-ruby',
    queries: {
      functions: '(method name: (identifier) @method-name) (singleton_method name: (identifier) @singleton-method)',
      classes: '(class name: (constant) @class-name) (module name: (constant) @module-name)',
      variables: '(assignment left: (identifier) @var-name) (assignment left: (instance_variable) @instance-var)',
      imports: '(call method: (identifier) @require-method arguments: (argument_list (string) @require-path)) (#eq? @require-method "require")',
      comments: '(comment) @comment'
    }
  }
};

class TreeSitterParser {
  private parsers: Map<string, any> = new Map(); // Would be Map<string, Parser>
  private languages: Map<string, any> = new Map(); // Would be Map<string, Language>
  private fileExtensionMap: Map<string, string> = new Map();

  constructor() {
    this.buildFileExtensionMap();
  }

  private buildFileExtensionMap() {
    for (const [langId, config] of Object.entries(TREE_SITTER_CONFIGS)) {
      for (const ext of config.fileExtensions) {
        this.fileExtensionMap.set(ext, langId);
      }
    }
  }

  async initializeParser(languageId: string): Promise<void> {
    if (this.parsers.has(languageId)) return;

    const config = TREE_SITTER_CONFIGS[languageId];
    if (!config) {
      throw new Error(`No Tree-sitter configuration for language: ${languageId}`);
    }

    try {
      // In production, this would dynamically import the parser
      // const Language = require(config.parserModule);
      // const Parser = require('tree-sitter');
      // const parser = new Parser();
      // parser.setLanguage(Language);
      
      // Mock implementation for demonstration
      const mockParser = {
        setLanguage: () => {},
        parse: (source: string) => this.mockParse(source, languageId)
      };

      this.parsers.set(languageId, mockParser);
      console.log(`Initialized Tree-sitter parser for ${languageId}`);
    } catch (error) {
      console.error(`Failed to initialize Tree-sitter for ${languageId}:`, error);
      throw error;
    }
  }

  private mockParse(source: string, languageId: string): TreeSitterNode {
    // Mock AST generation for demonstration
    // In production, this would return actual Tree-sitter AST
    return {
      type: 'program',
      text: source,
      startPosition: { row: 0, column: 0 },
      endPosition: { row: source.split('\n').length - 1, column: 0 },
      children: [],
      isNamed: true
    };
  }

  async parseFile(filePath: string): Promise<SyntaxAnalysis | null> {
    const ext = path.extname(filePath);
    const languageId = this.fileExtensionMap.get(ext);
    
    if (!languageId) {
      console.warn(`No Tree-sitter parser for extension: ${ext}`);
      return null;
    }

    try {
      await this.initializeParser(languageId);
      const parser = this.parsers.get(languageId);
      const source = await fs.readFile(filePath, 'utf-8');
      
      const tree = parser.parse(source);
      const config = TREE_SITTER_CONFIGS[languageId];
      
      return {
        ast: tree.rootNode || tree,
        functions: await this.queryNodes(tree, config.queries.functions),
        classes: await this.queryNodes(tree, config.queries.classes),
        variables: await this.queryNodes(tree, config.queries.variables),
        imports: await this.queryNodes(tree, config.queries.imports),
        comments: await this.queryNodes(tree, config.queries.comments),
        complexity: this.calculateComplexity(tree),
        patterns: this.extractPatterns(tree, languageId)
      };
    } catch (error) {
      console.error(`Failed to parse ${filePath}:`, error);
      return null;
    }
  }

  private async queryNodes(tree: any, queryString: string): Promise<TreeSitterNode[]> {
    // Mock implementation - in production would use tree.query()
    // const query = new Query(language, queryString);
    // const captures = query.captures(tree.rootNode);
    
    // For now, return mock data
    return [];
  }

  private calculateComplexity(tree: any): number {
    // Mock complexity calculation
    // In production, would traverse AST and count decision points
    const source = tree.text || '';
    let complexity = 1; // Base complexity
    
    // Count decision points (simplified)
    const decisionPatterns = [
      /\bif\b/g, /\belse\b/g, /\bwhile\b/g, /\bfor\b/g,
      /\bswitch\b/g, /\bcase\b/g, /\btry\b/g, /\bcatch\b/g,
      /\b&&\b/g, /\b\|\|\b/g, /\?\s*[^:]+:/g
    ];
    
    for (const pattern of decisionPatterns) {
      const matches = source.match(pattern);
      if (matches) complexity += matches.length;
    }
    
    return complexity;
  }

  private extractPatterns(tree: any, languageId: string): string[] {
    const patterns: string[] = [];
    const source = tree.text || '';
    
    // Extract common patterns based on language
    switch (languageId) {
      case 'javascript':
      case 'typescript':
        if (source.includes('async ') || source.includes('await ')) patterns.push('async-await');
        if (source.includes('=>')) patterns.push('arrow-functions');
        if (source.includes('Promise')) patterns.push('promises');
        if (source.includes('class ')) patterns.push('es6-classes');
        break;
        
      case 'python':
        if (source.includes('def ')) patterns.push('function-definitions');
        if (source.includes('class ')) patterns.push('class-definitions');
        if (source.includes('with ')) patterns.push('context-managers');
        if (source.includes('@')) patterns.push('decorators');
        break;
        
      case 'rust':
        if (source.includes('impl ')) patterns.push('implementations');
        if (source.includes('trait ')) patterns.push('traits');
        if (source.includes('match ')) patterns.push('pattern-matching');
        if (source.includes('unsafe ')) patterns.push('unsafe-code');
        break;
    }
    
    return patterns;
  }

  async getSupportedLanguages(): Promise<string[]> {
    return Object.keys(TREE_SITTER_CONFIGS);
  }

  async getLanguageInfo(languageId: string): Promise<TreeSitterLanguageConfig | null> {
    return TREE_SITTER_CONFIGS[languageId] || null;
  }
}

const LSP_CONFIGS: Record<string, LSPServerConfig> = {
  typescript: {
    command: 'typescript-language-server',
    args: ['--stdio'],
    languageId: 'typescript',
    fileExtensions: ['.ts', '.tsx', '.js', '.jsx'],
    initializationOptions: {
      preferences: {
        includeInlayParameterNameHints: 'all',
        includeInlayFunctionParameterTypeHints: true
      }
    }
  },
  
  python: {
    command: 'pylsp',
    args: [],
    languageId: 'python',
    fileExtensions: ['.py'],
    settings: {
      pylsp: {
        plugins: {
          pycodestyle: { enabled: true },
          pylint: { enabled: true },
          rope_completion: { enabled: true }
        }
      }
    }
  },

  rust: {
    command: 'rust-analyzer',
    args: [],
    languageId: 'rust',
    fileExtensions: ['.rs'],
    initializationOptions: {
      cargo: { buildScripts: { enable: true } },
      procMacro: { enable: true }
    }
  },

  go: {
    command: 'gopls',
    args: [],
    languageId: 'go',
    fileExtensions: ['.go'],
    initializationOptions: {
      usePlaceholders: true,
      completeFunctionCalls: true
    }
  },

  java: {
    command: 'jdtls',
    args: [],
    languageId: 'java',
    fileExtensions: ['.java'],
    initializationOptions: {
      workspaceFolders: null,
      settings: {
        java: {
          configuration: { runtimes: [] }
        }
      }
    }
  },

  csharp: {
    command: 'OmniSharp',
    args: ['--languageserver', '--hostPID', process.pid.toString()],
    languageId: 'csharp',
    fileExtensions: ['.cs'],
    initializationOptions: {}
  },

  cpp: {
    command: 'clangd',
    args: ['--background-index'],
    languageId: 'cpp',
    fileExtensions: ['.cpp', '.cc', '.cxx', '.c', '.h', '.hpp'],
    initializationOptions: {
      compilationDatabasePath: '',
      clangdFileStatus: true
    }
  },

  php: {
    command: 'intelephense',
    args: ['--stdio'],
    languageId: 'php',
    fileExtensions: ['.php'],
    initializationOptions: {
      storagePath: '/tmp/intelephense',
      clearCache: false
    }
  },

  ruby: {
    command: 'solargraph',
    args: ['stdio'],
    languageId: 'ruby',
    fileExtensions: ['.rb'],
    initializationOptions: {
      diagnostics: true,
      completion: true,
      hover: true
    }
  },

  elixir: {
    command: 'elixir-ls',
    args: [],
    languageId: 'elixir',
    fileExtensions: ['.ex', '.exs'],
    initializationOptions: {
      dialyzerEnabled: true,
      fetchDeps: false
    }
  },

  html: {
    command: 'html-languageserver',
    args: ['--stdio'],
    languageId: 'html',
    fileExtensions: ['.html', '.htm'],
    initializationOptions: {
      embeddedLanguages: {
        css: true,
        javascript: true
      }
    }
  },

  css: {
    command: 'css-languageserver',
    args: ['--stdio'],
    languageId: 'css',
    fileExtensions: ['.css', '.scss', '.sass', '.less'],
    initializationOptions: {}
  },

  json: {
    command: 'json-languageserver',
    args: ['--stdio'],
    languageId: 'json',
    fileExtensions: ['.json'],
    initializationOptions: {}
  },

  yaml: {
    command: 'yaml-language-server',
    args: ['--stdio'],
    languageId: 'yaml',
    fileExtensions: ['.yaml', '.yml'],
    initializationOptions: {}
  },

  markdown: {
    command: 'marksman',
    args: ['server'],
    languageId: 'markdown',
    fileExtensions: ['.md'],
    initializationOptions: {}
  },

  dockerfile: {
    command: 'docker-langserver',
    args: ['--stdio'],
    languageId: 'dockerfile',
    fileExtensions: ['Dockerfile', '.dockerfile'],
    initializationOptions: {}
  },

  terraform: {
    command: 'terraform-ls',
    args: ['serve'],
    languageId: 'terraform',
    fileExtensions: ['.tf', '.tfvars'],
    initializationOptions: {}
  },

  lua: {
    command: 'lua-language-server',
    args: [],
    languageId: 'lua',
    fileExtensions: ['.lua'],
    initializationOptions: {
      Lua: {
        diagnostics: { globals: ['vim'] }
      }
    }
  }
};

class MultiLanguageLSPManager {
  private lspClients: Map<string, LSPClient> = new Map();
  private fileExtensionMap: Map<string, string> = new Map();

  constructor() {
    this.buildFileExtensionMap();
  }

  private buildFileExtensionMap() {
    for (const [langId, config] of Object.entries(LSP_CONFIGS)) {
      for (const ext of config.fileExtensions) {
        this.fileExtensionMap.set(ext, langId);
      }
    }
  }

  async getOrCreateLSPClient(filePath: string): Promise<LSPClient | null> {
    const ext = path.extname(filePath);
    const languageId = this.fileExtensionMap.get(ext);
    
    if (!languageId) {
      console.warn(`No LSP configuration found for extension: ${ext}`);
      return null;
    }

    if (this.lspClients.has(languageId)) {
      return this.lspClients.get(languageId)!;
    }

    const config = LSP_CONFIGS[languageId];
    const client = new LSPClient(config);
    
    try {
      await client.initialize('file://' + path.dirname(filePath));
      this.lspClients.set(languageId, client);
      return client;
    } catch (error) {
      console.error(`Failed to initialize LSP for ${languageId}:`, error);
      return null;
    }
  }

  async getSymbolsForFile(filePath: string): Promise<LSPSymbol[]> {
    const client = await this.getOrCreateLSPClient(filePath);
    if (!client) return [];

    try {
      return await client.getSymbols(`file://${filePath}`);
    } catch (error) {
      console.error(`Failed to get symbols for ${filePath}:`, error);
      return [];
    }
  }

  async getAllSupportedLanguages(): Promise<string[]> {
    return Object.keys(LSP_CONFIGS);
  }

  async getLanguageCapabilities(languageId: string): Promise<any> {
    const config = LSP_CONFIGS[languageId];
    if (!config) return null;

    const client = this.lspClients.get(languageId);
    if (!client) return config;

    // Return actual server capabilities if client is initialized
    return client.getCapabilities?.() || config;
  }
}

// Enhanced Knowledge Context System with Tree-sitter + LSP
class EnhancedKnowledgeContextSystem extends KnowledgeContextSystem {
  private lspManager: MultiLanguageLSPManager;
  private treeSitterParser: TreeSitterParser;

  constructor(
    lspManager: MultiLanguageLSPManager,
    obsidianVault: ObsidianVaultManager,
    treeSitterParser: TreeSitterParser
  ) {
    super(null as any, obsidianVault); // We'll override the LSP usage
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
    const fileName = path.basename(filePath, path.extension(filePath));
    const symbolNames = symbols.map(s => s.name);
    const astPatterns = syntaxAnalysis?.patterns || [];
    const searchTerms = [fileName, languageId, ...symbolNames, ...astPatterns];
    const searchQuery = searchTerms.filter(term => term).join(' ');
    
    const relatedNotes = await this.obsidianVault.searchNotes(searchQuery, [languageId, 'code', 'patterns']);
    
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
      dependencies: await this.extractLanguageSpecificDependencies(filePath, languageId),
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
        const documentationRatio = Math.min(totalComments / totalFunctions, 1.0);
        score += documentationRatio * 0.2;
      }
      
      // Code structure bonus
      const structuralElements = syntaxAnalysis.classes.length + syntaxAnalysis.functions.length;
      score += Math.min(structuralElements / 20, 0.15);
    }
    
    // Language-specific bonuses
    if (languageId) {
      const hasLanguageNotes = notes.some(note => 
        note.tags.includes(languageId) || note.content.toLowerCase().includes(languageId)
      );
      if (hasLanguageNotes) score += 0.2;
    }
    
    return Math.min(score, 1.0);
  }

  async generateEnhancedKnowledgeNote(context: KnowledgeContext, filePath: string): Promise<string> {
    const fileName = path.basename(filePath);
    const { syntaxAnalysis, astPatterns } = context;
    
    let content = `# Code Analysis: ${fileName}

## Overview
This note contains comprehensive analysis for \`${fileName}\` using LSP + Tree-sitter.

## LSP Symbols (Semantic Analysis)
${context.codeSymbols.map(symbol => `- **${symbol.name}** (${symbol.kind})`).join('\n')}

## Tree-sitter Analysis (Structural Analysis)`;

    if (syntaxAnalysis) {
      content += `
### Functions (${syntaxAnalysis.functions.length})
${syntaxAnalysis.functions.slice(0, 10).map(func => `- \`${func.text?.substring(0, 50) || func.type}\``).join('\n')}

### Classes/Types (${syntaxAnalysis.classes.length})
${syntaxAnalysis.classes.slice(0, 10).map(cls => `- \`${cls.text?.substring(0, 50) || cls.type}\``).join('\n')}

### Variables (${syntaxAnalysis.variables.length})
${syntaxAnalysis.variables.slice(0, 10).map(v => `- \`${v.text?.substring(0, 30) || v.type}\``).join('\n')}

### Complexity Score
**${syntaxAnalysis.complexity}** - Cyclomatic complexity measure

### Code Patterns
${astPatterns?.map(pattern => `- \`${pattern}\``).join('\n') || 'None detected'}

### Comments Coverage
${syntaxAnalysis.comments.length} comments for ${syntaxAnalysis.functions.length} functions`;
    }

    content += `

## Dependencies
${context.dependencies.map(dep => `- ${dep}`).join('\n')}

## Related Documentation
${context.relatedNotes.map(note => `- [[${note.path.replace('.md', '')}]]`).join('\n')}

## Quality Metrics
- **Semantic Score**: ${(context.semanticScore * 100).toFixed(1)}%
- **Documentation Coverage**: ${syntaxAnalysis ? ((syntaxAnalysis.comments.length / Math.max(syntaxAnalysis.functions.length, 1)) * 100).toFixed(1) : 'N/A'}%
- **Structural Complexity**: ${syntaxAnalysis?.complexity || 'N/A'}

## Recommendations
${this.generateRecommendations(context)}

---
*Generated automatically by MCP-LSP-Tree-sitter-Obsidian integration*
`;

    const noteTitle = `enhanced-analysis-${fileName.replace(/\./g, '-')}`;
    const notePath = await this.obsidianVault.createNote(
      noteTitle, 
      content, 
      ['code-analysis', 'tree-sitter', 'lsp', 'auto-generated']
    );

    return notePath;
  }

  private generateRecommendations(context: KnowledgeContext): string {
    const recommendations: string[] = [];
    const { syntaxAnalysis, codeSymbols } = context;
    
    if (syntaxAnalysis) {
      // Documentation recommendations
      const docRatio = syntaxAnalysis.comments.length / Math.max(syntaxAnalysis.functions.length, 1);
      if (docRatio < 0.5) {
        recommendations.push('📝 Consider adding more documentation comments');
      }
      
      // Complexity recommendations
      if (syntaxAnalysis.complexity > 15) {
        recommendations.push('🔧 High complexity detected - consider refactoring');
      }
      
      // Structure recommendations
      if (syntaxAnalysis.functions.length > 20 && syntaxAnalysis.classes.length === 0) {
        recommendations.push('🏗️ Many functions detected - consider organizing into classes');
      }
    }
    
    // LSP-based recommendations
    if (codeSymbols.length === 0) {
      recommendations.push('⚠️ No symbols detected by LSP - check language server configuration');
    }
    
    // Knowledge base recommendations
    if (context.relatedNotes.length === 0) {
      recommendations.push('📚 No related documentation found - consider creating knowledge base entries');
    }
    
    return recommendations.length > 0 
      ? recommendations.join('\n- ') 
      : '✅ Code appears well-structured and documented';
  }

  private async extractLanguageSpecificDependencies(filePath: string, languageId: string | null): Promise<string[]> {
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
    const patterns = [
      /from\s+(\S+)\s+import/g,
      /import\s+(\S+)/g
    ];
    
    return this.extractWithPatterns(content, patterns);
  }

  private extractRustDependencies(content: string): string[] {
    const patterns = [
      /use\s+([^:;\s]+)/g,
      /extern\s+crate\s+(\w+)/g
    ];
    
    return this.extractWithPatterns(content, patterns);
  }

  private extractGoImports(content: string): string[] {
    const importBlock = content.match(/import\s*\(\s*([\s\S]*?)\s*\)/);
    if (importBlock) {
      const imports = importBlock[1].match(/"([^"]+)"/g) || [];
      return imports.map(imp => imp.slice(1, -1));
    }
    
    const singleImports = content.match(/import\s+"([^"]+)"/g) || [];
    return singleImports.map(imp => imp.match(/"([^"]+)"/)?.[1] || '');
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
}

// ============================================================================
// Main Integration Server
// ============================================================================

class MCPLSPObsidianServer {
  private mcpServer: MCPServer;
  private lspManager: MultiLanguageLSPManager;
  private treeSitterParser: TreeSitterParser;
  private obsidianVault: ObsidianVaultManager;
  private knowledgeSystem: EnhancedKnowledgeContextSystem;

  constructor(vaultPath: string) {
    this.mcpServer = new MCPServer();
    this.lspManager = new MultiLanguageLSPManager();
    this.treeSitterParser = new TreeSitterParser();
    this.obsidianVault = new ObsidianVaultManager(vaultPath);
    this.knowledgeSystem = new EnhancedKnowledgeContextSystem(
      this.lspManager, 
      this.obsidianVault,
      this.treeSitterParser
    );
  }

  async initialize() {
    // Initialize components
    await this.obsidianVault.initialize();
    
    // Register MCP tools
    this.registerTools();
    
    console.log('MCP-LSP-Tree-sitter-Obsidian server initialized');
    console.log('LSP Languages:', await this.lspManager.getAllSupportedLanguages());
    console.log('Tree-sitter Languages:', await this.treeSitterParser.getSupportedLanguages());
  }

  private registerTools() {
    // Enhanced code analysis tool with Tree-sitter
    this.mcpServer.registerTool('analyze_code_enhanced', async (args: any) => {
      const context = await this.knowledgeSystem.getContextForFile(args.filePath);
      return {
        // LSP data (semantic)
        symbols: context.codeSymbols,
        dependencies: context.dependencies,
        
        // Tree-sitter data (structural)
        syntaxAnalysis: context.syntaxAnalysis ? {
          functions: context.syntaxAnalysis.functions.length,
          classes: context.syntaxAnalysis.classes.length,
          variables: context.syntaxAnalysis.variables.length,
          complexity: context.syntaxAnalysis.complexity,
          patterns: context.syntaxAnalysis.patterns
        } : null,
        
        // Combined insights
        relatedNotes: context.relatedNotes.map(note => ({
          title: note.path,
          tags: note.tags,
          excerpt: note.content.substring(0, 200) + '...'
        })),
        semanticScore: context.semanticScore,
        astPatterns: context.astPatterns,
        
        // Quality metrics
        qualityMetrics: this.calculateQualityMetrics(context)
      };
    }, {
      description: 'Enhanced code analysis using both LSP and Tree-sitter',
      inputSchema: {
        type: 'object',
        properties: {
          filePath: { type: 'string', description: 'Path to the code file to analyze' }
        },
        required: ['filePath']
      }
    });

    // Tree-sitter specific analysis tool
    this.mcpServer.registerTool('parse_syntax', async (args: any) => {
      const syntaxAnalysis = await this.treeSitterParser.parseFile(args.filePath);
      if (!syntaxAnalysis) {
        return { error: 'Unable to parse file with Tree-sitter' };
      }

      return {
        ast: {
          type: syntaxAnalysis.ast.type,
          childrenCount: syntaxAnalysis.ast.children.length
        },
        functions: syntaxAnalysis.functions.map(f => ({
          type: f.type,
          text: f.text?.substring(0, 100) + (f.text?.length > 100 ? '...' : ''),
          position: f.startPosition
        })),
        classes: syntaxAnalysis.classes.map(c => ({
          type: c.type,
          text: c.text?.substring(0, 100) + (c.text?.length > 100 ? '...' : ''),
          position: c.startPosition
        })),
        complexity: syntaxAnalysis.complexity,
        patterns: syntaxAnalysis.patterns
      };
    }, {
      description: 'Parse file structure using Tree-sitter',
      inputSchema: {
        type: 'object',
        properties: {
          filePath: { type: 'string', description: 'Path to the code file to parse' }
        },
        required: ['filePath']
      }
    });

    // Pattern search tool
    this.mcpServer.registerTool('search_code_patterns', async (args: any) => {
      const { pattern, languages = [] } = args;
      const results = [];
      
      // Search for code files with specific patterns
      const searchTags = [...languages, 'code', 'patterns'];
      const notes = await this.obsidianVault.searchNotes(pattern, searchTags);
      
      for (const note of notes.slice(0, 10)) {
        // Try to find associated code files
        const codeReferences = this.extractCodeReferences(note.content);
        results.push({
          note: {
            title: note.path,
            tags: note.tags,
            excerpt: note.content.substring(0, 300) + '...'
          },
          codeReferences
        });
      }
      
      return { results, totalFound: notes.length };
    }, {
      description: 'Search for specific code patterns across the knowledge base',
      inputSchema: {
        type: 'object',
        properties: {
          pattern: { type: 'string', description: 'Code pattern to search for' },
          languages: { 
            type: 'array', 
            items: { type: 'string' }, 
            description: 'Filter by programming languages' 
          }
        },
        required: ['pattern']
      }
    });

    // Create enhanced knowledge note tool
    this.mcpServer.registerTool('create_enhanced_knowledge_note', async (args: any) => {
      const context = await this.knowledgeSystem.getContextForFile(args.filePath);
      const notePath = await this.knowledgeSystem.generateEnhancedKnowledgeNote(context, args.filePath);
      return { 
        notePath, 
        context: {
          semanticScore: context.semanticScore,
          syntaxComplexity: context.syntaxAnalysis?.complexity,
          patternsFound: context.astPatterns,
          qualityMetrics: this.calculateQualityMetrics(context)
        }
      };
    }, {
      description: 'Create comprehensive knowledge base note using LSP + Tree-sitter analysis',
      inputSchema: {
        type: 'object',
        properties: {
          filePath: { type: 'string', description: 'Path to the code file' }
        },
        required: ['filePath']
      }
    });

    // Code refactoring suggestions tool
    this.mcpServer.registerTool('suggest_refactoring', async (args: any) => {
      const context = await this.knowledgeSystem.getContextForFile(args.filePath);
      const suggestions = this.generateRefactoringSuggestions(context, args.filePath);
      
      return {
        filePath: args.filePath,
        currentMetrics: {
          complexity: context.syntaxAnalysis?.complexity || 0,
          semanticScore: context.semanticScore,
          documentationCoverage: this.calculateDocumentationCoverage(context)
        },
        suggestions
      };
    }, {
      description: 'Generate refactoring suggestions based on code analysis',
      inputSchema: {
        type: 'object',
        properties: {
          filePath: { type: 'string', description: 'Path to the code file' }
        },
        required: ['filePath']
      }
    });

    // Search knowledge base tool (existing)
    this.mcpServer.registerTool('search_knowledge', async (args: any) => {
      const notes = await this.obsidianVault.searchNotes(args.query, args.tags);
      return notes.map(note => ({
        path: note.path,
        title: path.basename(note.path, '.md'),
        tags: note.tags,
        excerpt: note.content.substring(0, 300) + '...',
        lastModified: note.lastModified
      }));
    }, {
      description: 'Search the Obsidian knowledge base',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Filter by tags' }
        },
        required: ['query']
      }
    });

    // Get related notes tool (existing)
    this.mcpServer.registerTool('get_related_notes', async (args: any) => {
      const related = await this.obsidianVault.getRelatedNotes(args.notePath, args.maxResults || 10);
      return related.map(note => ({
        path: note.path,
        title: path.basename(note.path, '.md'),
        tags: note.tags,
        excerpt: note.content.substring(0, 200) + '...'
      }));
    }, {
      description: 'Find notes related to a specific note',
      inputSchema: {
        type: 'object',
        properties: {
          notePath: { type: 'string', description: 'Path to the note' },
          maxResults: { type: 'number', description: 'Maximum number of results' }
        },
        required: ['notePath']
      }
    });

    // Get supported parsers tool
    this.mcpServer.registerTool('get_parser_info', async () => {
      const lspLanguages = await this.lspManager.getAllSupportedLanguages();
      const treeSitterLanguages = await this.treeSitterParser.getSupportedLanguages();
      
      const parserInfo = {};
      const allLanguages = [...new Set([...lspLanguages, ...treeSitterLanguages])];
      
      for (const lang of allLanguages) {
        parserInfo[lang] = {
          lspSupported: lspLanguages.includes(lang),
          treeSitterSupported: treeSitterLanguages.includes(lang),
          lspConfig: lspLanguages.includes(lang) ? LSP_CONFIGS[lang] : null,
          treeSitterConfig: treeSitterLanguages.includes(lang) 
            ? await this.treeSitterParser.getLanguageInfo(lang) 
            : null
        };
      }
      
      return { 
        summary: {
          totalLanguages: allLanguages.length,
          lspOnly: lspLanguages.filter(l => !treeSitterLanguages.includes(l)),
          treeSitterOnly: treeSitterLanguages.filter(l => !lspLanguages.includes(l)),
          bothSupported: lspLanguages.filter(l => treeSitterLanguages.includes(l))
        },
        details: parserInfo 
      };
    }, {
      description: 'Get information about supported LSP and Tree-sitter parsers',
      inputSchema: {
        type: 'object',
        properties: {},
        required: []
      }
    });
  }

  private calculateQualityMetrics(context: KnowledgeContext) {
    const metrics = {
      codeQuality: 0,
      documentationQuality: 0,
      structuralQuality: 0,
      knowledgeIntegration: 0
    };

    // Code quality (based on complexity and patterns)
    if (context.syntaxAnalysis) {
      const complexityScore = Math.max(0, 1 - (context.syntaxAnalysis.complexity / 30));
      const patternScore = Math.min(context.astPatterns?.length / 5, 1) || 0;
      metrics.codeQuality = (complexityScore + patternScore) / 2;
    }

    // Documentation quality
    metrics.documentationQuality = this.calculateDocumentationCoverage(context);

    // Structural quality (functions, classes organization)
    if (context.syntaxAnalysis) {
      const functionsCount = context.syntaxAnalysis.functions.length;
      const classesCount = context.syntaxAnalysis.classes.length;
      const structureScore = Math.min((functionsCount + classesCount * 2) / 20, 1);
      metrics.structuralQuality = structureScore;
    }

    // Knowledge integration (related notes and documentation)
    const notesScore = Math.min(context.relatedNotes.length / 5, 1);
    const dependencyScore = Math.min(context.dependencies.length / 10, 0.5);
    metrics.knowledgeIntegration = notesScore + dependencyScore;

    return metrics;
  }

  private calculateDocumentationCoverage(context: KnowledgeContext): number {
    if (!context.syntaxAnalysis) return 0;
    
    const totalFunctions = context.syntaxAnalysis.functions.length;
    const totalComments = context.syntaxAnalysis.comments.length;
    
    if (totalFunctions === 0) return 1; // No functions = perfect coverage
    return Math.min(totalComments / totalFunctions, 1);
  }

  private generateRefactoringSuggestions(context: KnowledgeContext, filePath: string): any[] {
    const suggestions = [];
    const { syntaxAnalysis, codeSymbols, relatedNotes } = context;

    if (syntaxAnalysis) {
      // Complexity suggestions
      if (syntaxAnalysis.complexity > 20) {
        suggestions.push({
          type: 'complexity',
          priority: 'high',
          title: 'Reduce Cyclomatic Complexity',
          description: `Current complexity is ${syntaxAnalysis.complexity}. Consider breaking down large functions.`,
          impact: 'maintainability'
        });
      }

      // Documentation suggestions
      const docCoverage = this.calculateDocumentationCoverage(context);
      if (docCoverage < 0.6) {
        suggestions.push({
          type: 'documentation',
          priority: 'medium',
          title: 'Improve Documentation Coverage',
          description: `Only ${(docCoverage * 100).toFixed(1)}% of functions have documentation.`,
          impact: 'maintainability'
        });
      }

      // Structure suggestions
      if (syntaxAnalysis.functions.length > 15 && syntaxAnalysis.classes.length === 0) {
        suggestions.push({
          type: 'structure',
          priority: 'medium',
          title: 'Consider Object-Oriented Refactoring',
          description: 'Many functions detected. Consider grouping related functions into classes.',
          impact: 'organization'
        });
      }

      // Pattern-based suggestions
      if (syntaxAnalysis.patterns.includes('async-await') && !syntaxAnalysis.patterns.includes('error-handling')) {
        suggestions.push({
          type: 'error-handling',
          priority: 'high',
          title: 'Add Error Handling for Async Code',
          description: 'Async/await patterns detected without proper error handling.',
          impact: 'reliability'
        });
      }
    }

    // Knowledge integration suggestions
    if (relatedNotes.length === 0) {
      suggestions.push({
        type: 'knowledge',
        priority: 'low',
        title: 'Create Documentation',
        description: 'No related documentation found. Consider creating knowledge base entries.',
        impact: 'knowledge-sharing'
      });
    }

    return suggestions;
  }

  private extractCodeReferences(content: string): string[] {
    // Extract code file references from note content
    const patterns = [
      /`([^`]+\.[a-zA-Z0-9]+)`/g,  // Inline code with file extensions
      /\[\[([^\]]+\.(js|ts|py|rs|go|java|cpp|c|h|php|rb))\]\]/g,  // Wikilinks to code files
      /```[a-zA-Z]*\n[\s\S]*?```/g  // Code blocks
    ];

    const references = [];
    for (const pattern of patterns) {
      const matches = content.match(pattern);
      if (matches) {
        references.push(...matches);
      }
    }

    return [...new Set(references)];
  }

  async handleMessage(message: MCPMessage): Promise<MCPMessage> {
    return this.mcpServer.handleRequest(message);
  }

  async start(port: number = 3000) {
    console.log(`MCP-LSP-Tree-sitter-Obsidian server would start on port ${port}`);
    console.log('Available tools:', Object.keys(this.mcpServer.capabilities.tools));
  }
}

// ============================================================================
// Usage Example with Tree-sitter
// ============================================================================

async function main() {
  const server = new MCPLSPObsidianServer('/path/to/obsidian/vault');

  await server.initialize();
  await server.start();

  // Example: Get parser information
  const parsersResult = await server.handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'get_parser_info',
      arguments: {}
    }
  });
  
  console.log('Parser information:', parsersResult);

  // Example: Enhanced analysis with both LSP and Tree-sitter
  const enhancedAnalysisResult = await server.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: {
      name: 'analyze_code_enhanced',
      arguments: {
        filePath: '/path/to/project/src/complex-component.tsx'
      }
    }
  });

  console.log('Enhanced analysis result:', enhancedAnalysisResult);

  // Example: Parse syntax with Tree-sitter
  const syntaxResult = await server.handleMessage({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'parse_syntax',
      arguments: {
        filePath: '/path/to/project/src/utils.py'
      }
    }
  });

  console.log('Syntax analysis:', syntaxResult);

  // Example: Get refactoring suggestions
  const refactoringSuggestions = await server.handleMessage({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'suggest_refactoring',
      arguments: {
        filePath: '/path/to/project/src/legacy-code.js'
      }
    }
  });

  console.log('Refactoring suggestions:', refactoringSuggestions);
}

// Uncomment to run
// main().catch(console.error);

export {
  MCPLSPObsidianServer,
  EnhancedKnowledgeContextSystem,
  TreeSitterParser,
  MultiLanguageLSPManager,
  ObsidianVaultManager,
  LSPClient,
  MCPServer,
  LSP_CONFIGS,
  TREE_SITTER_CONFIGS
};PServer();
    this.lspManager = new MultiLanguageLSPManager();
    this.obsidianVault = new ObsidianVaultManager(vaultPath);
    this.knowledgeSystem = new EnhancedKnowledgeContextSystem(this.lspManager, this.obsidianVault);
  }

  async initialize() {
    // Initialize components
    await this.obsidianVault.initialize();
    
    // Register MCP tools
    this.registerTools();
    
    console.log('MCP-LSP-Obsidian server initialized');
    console.log('Supported languages:', await this.lspManager.getAllSupportedLanguages());
  }

  private registerTools() {
    // Code analysis tool
    this.mcpServer.registerTool('analyze_code', async (args: any) => {
      const context = await this.knowledgeSystem.getContextForFile(args.filePath);
      return {
        symbols: context.codeSymbols,
        relatedNotes: context.relatedNotes.map(note => ({
          title: note.path,
          tags: note.tags,
          excerpt: note.content.substring(0, 200) + '...'
        })),
        dependencies: context.dependencies,
        semanticScore: context.semanticScore
      };
    }, {
      description: 'Analyze code file and find related knowledge base entries',
      inputSchema: {
        type: 'object',
        properties: {
          filePath: { type: 'string', description: 'Path to the code file to analyze' }
        },
        required: ['filePath']
      }
    });

    // Search knowledge base tool
    this.mcpServer.registerTool('search_knowledge', async (args: any) => {
      const notes = await this.obsidianVault.searchNotes(args.query, args.tags);
      return notes.map(note => ({
        path: note.path,
        title: path.basename(note.path, '.md'),
        tags: note.tags,
        excerpt: note.content.substring(0, 300) + '...',
        lastModified: note.lastModified
      }));
    }, {
      description: 'Search the Obsidian knowledge base',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Filter by tags' }
        },
        required: ['query']
      }
    });

    // Create knowledge note tool
    this.mcpServer.registerTool('create_knowledge_note', async (args: any) => {
      const context = await this.knowledgeSystem.getContextForFile(args.filePath);
      const notePath = await this.knowledgeSystem.generateKnowledgeNote(context, args.filePath);
      return { notePath, context };
    }, {
      description: 'Create a knowledge base note for a code file',
      inputSchema: {
        type: 'object',
        properties: {
          filePath: { type: 'string', description: 'Path to the code file' }
        },
        required: ['filePath']
      }
    });

    // Get related notes tool
    this.mcpServer.registerTool('get_related_notes', async (args: any) => {
      const related = await this.obsidianVault.getRelatedNotes(args.notePath, args.maxResults || 10);
      return related.map(note => ({
        path: note.path,
        title: path.basename(note.path, '.md'),
        tags: note.tags,
        excerpt: note.content.substring(0, 200) + '...'
      }));
    }, {
      description: 'Find notes related to a specific note',
      inputSchema: {
        type: 'object',
        properties: {
          notePath: { type: 'string', description: 'Path to the note' },
          maxResults: { type: 'number', description: 'Maximum number of results' }
        },
        required: ['notePath']
      }
    });
  }

  async handleMessage(message: MCPMessage): Promise<MCPMessage> {
    return this.mcpServer.handleRequest(message);
  }

  async start(port: number = 3000) {
    // In a real implementation, this would start a proper server
    console.log(`MCP-LSP-Obsidian server would start on port ${port}`);
    console.log('Available tools:', Object.keys(this.mcpServer.capabilities.tools));
  }
}

// ============================================================================
// Usage Example
// ============================================================================

async function main() {
  const server = new MCPLSPObsidianServer('/path/to/obsidian/vault');

  await server.initialize();
  await server.start();

  // Example: Get supported languages
  const languagesResult = await server.handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'get_supported_languages',
      arguments: {}
    }
  });
  
  console.log('Supported languages:', languagesResult);

  // Example: Analyze a TypeScript file
  const analysisResult = await server.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: {
      name: 'analyze_code',
      arguments: {
        filePath: '/path/to/project/src/main.ts'
      }
    }
  });

  console.log('Analysis result:', analysisResult);
}

// Uncomment to run
// main().catch(console.error);

export {
  MCPLSPObsidianServer,
  EnhancedKnowledgeContextSystem,
  MultiLanguageLSPManager,
  ObsidianVaultManager,
  LSPClient,
  MCPServer,
  LSP_CONFIGS
};