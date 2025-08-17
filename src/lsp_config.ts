// ============================================================================
// LSP Server Configurations
// ============================================================================

import { LSPServerConfig } from "./core_types";


export const LSP_CONFIGS: Record<string, LSPServerConfig> = {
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
  }
};
