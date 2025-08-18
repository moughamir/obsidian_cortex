import * as tsParsers from "../parsers";
import { TreeSitterLanguageConfig } from "../core_types";

export const TREE_SITTER_CONFIGS: Record<string, TreeSitterLanguageConfig> = {
  javascript: tsParsers.ts_javascript,

  typescript: tsParsers.ts_typescript,

  python: tsParsers.ts_python,

  rust: tsParsers.ts_rust,

  go: tsParsers.ts_golang,

  java: tsParsers.ts_java,

  cpp: tsParsers.ts_cpp,

  php: tsParsers.ts_php,

  ruby: tsParsers.ts_ruby,
};
