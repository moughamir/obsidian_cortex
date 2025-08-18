// ============================================================================
// Application Constants - Clean Code Principle (No Magic Numbers)
// ============================================================================

export const DEFAULT_CONFIG = {
  // Cache settings
  CACHE_MAX_SIZE: 1000,
  CACHE_DEFAULT_TTL: 300000, // 5 minutes
  CACHE_CLEANUP_INTERVAL: 60000, // 1 minute
  
  // Thread pool settings
  THREAD_POOL_MAX_WORKERS: Math.max(2, require('os').cpus().length - 1),
  THREAD_POOL_MAX_QUEUE_SIZE: 1000,
  THREAD_POOL_WORKER_TIMEOUT: 30000, // 30 seconds
  
  // LSP settings
  LSP_REQUEST_TIMEOUT: 10000, // 10 seconds
  LSP_INITIALIZATION_TIMEOUT: 30000, // 30 seconds
  LSP_MAX_RETRIES: 3,
  
  // File processing
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  BATCH_SIZE: 10,
  MAX_CONCURRENT_FILES: 5,
  
  // Server settings
  DEFAULT_PORT: 3000,
  SHUTDOWN_TIMEOUT: 10000, // 10 seconds
  
  // Performance
  PERFORMANCE_SAMPLE_SIZE: 100,
  METRICS_RETENTION_HOURS: 24,
  
  // Error handling
  MAX_RECENT_ERRORS: 100,
  ERROR_RETRY_DELAY: 1000, // 1 second
  MAX_RETRY_ATTEMPTS: 3,
} as const;

export const FILE_EXTENSIONS = {
  TYPESCRIPT: ['.ts', '.tsx'],
  JAVASCRIPT: ['.js', '.jsx'],
  PYTHON: ['.py'],
  RUST: ['.rs'],
  GO: ['.go'],
  JAVA: ['.java'],
  CSHARP: ['.cs'],
  CPP: ['.cpp', '.cc', '.cxx'],
  C: ['.c'],
  PHP: ['.php'],
  RUBY: ['.rb'],
  MARKDOWN: ['.md'],
} as const;

export const SUPPORTED_LANGUAGES = {
  TYPESCRIPT: 'typescript',
  JAVASCRIPT: 'javascript', 
  PYTHON: 'python',
  RUST: 'rust',
  GO: 'go',
  JAVA: 'java',
  CSHARP: 'csharp',
  CPP: 'cpp',
  PHP: 'php',
  RUBY: 'ruby',
} as const;

export const WORKER_TASK_TYPES = {
  PARSE_FILE: 'parse_file',
  ANALYZE_SYMBOLS: 'analyze_symbols',
  PROCESS_VAULT: 'process_vault',
  GENERATE_CONTEXT: 'generate_context',
} as const;

export const CACHE_NAMESPACES = {
  LSP_SYMBOLS: 'lsp-symbols',
  LSP_DEFINITIONS: 'lsp-definitions',
  LSP_REFERENCES: 'lsp-references',
  LSP_HOVER: 'lsp-hover',
  TREE_SITTER: 'tree-sitter',
  VAULT_ANALYSIS: 'vault-analysis',
  CONTEXT_GENERATION: 'context-generation',
} as const;

export const LOG_LEVELS = {
  ERROR: 'error',
  WARN: 'warn',
  INFO: 'info',
  DEBUG: 'debug',
} as const;

export const PERFORMANCE_THRESHOLDS = {
  SLOW_OPERATION_MS: 1000,
  VERY_SLOW_OPERATION_MS: 5000,
  HIGH_MEMORY_USAGE_MB: 500,
  HIGH_CPU_USAGE_PERCENT: 80,
} as const;
