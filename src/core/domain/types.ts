export interface CortexMessage {
  jsonrpc: "2.0";
  id?: string | number;
  method?: string;
  params?: any;
  result?: any;
  error?: CortexError;
}

export interface CortexError {
  code: number;
  message: string;
  data?: any;
}

export interface LanguagePosition {
  line: number;
  character: number;
}

export interface LanguageRange {
  start: LanguagePosition;
  end: LanguagePosition;
}

export interface LanguageSymbol {
  name: string;
  kind: number;
  location: {
    uri: string;
    range: LanguageRange;
  };
  detail?: string;
}

export interface ObsidianNote {
  path: string;
  content: string;
  frontmatter?: Record<string, any>;
  tags: string[];
  links: string[];
  backlinks: string[];
  lastModified: Date;
}

export interface TreeSitterNode {
  type: string;
  text?: string;
  startPosition: { row: number; column: number };
  endPosition: { row: number; column: number };
  children: TreeSitterNode[];
  parent?: TreeSitterNode;
  isNamed: boolean;
}

export interface TreeSitterQuery {
  pattern: string;
  captures: { name: string; node: TreeSitterNode }[];
}

export interface SyntaxAnalysis {
  ast: TreeSitterNode;
  functions: TreeSitterNode[];
  classes: TreeSitterNode[];
  variables: TreeSitterNode[];
  imports: TreeSitterNode[];
  comments: TreeSitterNode[];
  complexity: number;
  patterns: string[];
}

export interface KnowledgeContext {
  codeSymbols: LanguageSymbol[];
  relatedNotes: ObsidianNote[];
  dependencies: string[];
  semanticScore: number;
  syntaxAnalysis?: SyntaxAnalysis;
  astPatterns?: string[];
}

export interface TreeSitterLanguageConfig {
  languageId: string;
  fileExtensions: string[];
  parserModule: string;
  queries: {
    functions: string;
    classes: string;
    variables: string;
    imports: string;
    comments: string;
  };
}
export interface LanguageServerConfig {
  args: string[];
  command: string;
  customCapabilities?: any;
  env?: Record<string, string>;
  fileExtensions: string[];
  initializationOptions?: any;
  languageId: string;
  settings?: any;
}

export interface CLIOptions {
  port?: number;
  vault: string;
  logLevel: "error" | "warn" | "info" | "debug";
  debug: boolean;
  quiet: boolean;
  language?: string;
  tui: boolean;
}
export interface WorkerTask {
  id: string;
  type: "parse_file" | "analyze_symbols" | "process_vault" | "generate_context";
  data: any;
  priority?: number;
}

export interface WorkerResult {
  taskId: string;
  success: boolean;
  result?: any;
  error?: string;
  executionTime: number;
}

export interface ThreadPoolOptions {
  maxWorkers?: number;
  maxQueueSize?: number;
  workerTimeout?: number;
  enableMetrics?: boolean;
}
export interface ConcurrentLanguageOptions {
  maxConcurrency?: number;
  enableCaching?: boolean;
  cacheOptions?: any;
}
