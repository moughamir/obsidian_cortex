// ============================================================================
// Tree-sitter Parser Manager
// ============================================================================


import { TreeSitterLanguageConfig, TreeSitterNode, SyntaxAnalysis } from "./contracts";
import * as fs from 'fs/promises';
import * as path from 'path';


export const TREE_SITTER_CONFIGS: Record<string, TreeSitterLanguageConfig> = {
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

export class TreeSitterParser {
  private parsers: Map<string, any> = new Map();
  private languages: Map<string, any> = new Map();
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
    // Mock implementation
    return [];
  }

  private calculateComplexity(tree: any): number {
    const source = tree.text || '';
    let complexity = 1;
    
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
