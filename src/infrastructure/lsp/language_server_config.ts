import { LanguageServerConfig } from "../../core/domain/types";
import * as path from "path";
import * as os from "os";

export const Language_CONFIGS: Record<string, LanguageServerConfig> = {
  typescript: {
    command: "typescript-language-server",
    args: ["--stdio"],
    languageId: "typescript",
    fileExtensions: [".ts", ".tsx", ".js", ".jsx"],
    env: {
      NODE_PATH: process.env.NODE_PATH || ""
    },
    initializationOptions: {
      preferences: {
        includeInlayParameterNameHints: "all",
        includeInlayFunctionParameterTypeHints: true,
      },
    },
  },

  python: {
    command: "pylsp",
    args: [],
    languageId: "python",
    fileExtensions: [".py"],
    env: {
      PYTHONPATH: process.env.PYTHONPATH || ""
    },
    initializationOptions: {
      settings: {
        pylsp: {
          plugins: {
            pycodestyle: { enabled: true },
            pylint: { enabled: true },
            rope_completion: { enabled: true },
          },
        },
      },
    },
  },

  rust: {
    command: "rust-analyzer",
    args: [],
    languageId: "rust",
    fileExtensions: [".rs"],
    env: {
      CARGO_HOME: process.env.CARGO_HOME || path.join(os.homedir(), ".cargo"),
      RUSTUP_HOME: process.env.RUSTUP_HOME || path.join(os.homedir(), ".rustup")
    },
    initializationOptions: {
      cargo: { buildScripts: { enable: true } },
      procMacro: { enable: true },
    },
  },

  go: {
    command: "gopls",
    args: [],
    languageId: "go",
    fileExtensions: [".go"],
    env: {
      GOPATH: process.env.GOPATH || path.join(os.homedir(), "go"),
      GOROOT: process.env.GOROOT || "/usr/local/go"
    },
    initializationOptions: {
      usePlaceholders: true,
      completeFunctionCalls: true,
    },
  },

  java: {
    command: "jdtls",
    args: [
      "-configuration", path.join(os.homedir(), ".cache/jdtls/config"),
      "-data", path.join(os.homedir(), ".cache/jdtls/workspace")
    ],
    languageId: "java",
    fileExtensions: [".java"],
    env: {
      JAVA_HOME: process.env.JAVA_HOME || "/usr/lib/jvm/default"
    },
    initializationOptions: {
      workspaceFolders: null,
      settings: {
        java: {
          configuration: { runtimes: [] },
        },
      },
    },
  },

  csharp: {
    command: "OmniSharp",
    args: ["--languageserver", "--hostPID", process.pid.toString()],
    languageId: "csharp",
    fileExtensions: [".cs"],
    env: {
      DOTNET_ROOT: process.env.DOTNET_ROOT || "/usr/share/dotnet"
    },
    initializationOptions: {},
  },

  cpp: {
    command: "clangd",
    args: ["--background-index", "--clang-tidy"],
    languageId: "cpp",
    fileExtensions: [".cpp", ".cc", ".cxx", ".c", ".h", ".hpp"],
    env: {},
    initializationOptions: {
      compilationDatabasePath: "",
      clangdFileStatus: true,
    },
  },

  php: {
    command: "intelephense",
    args: ["--stdio"],
    languageId: "php",
    fileExtensions: [".php"],
    env: {},
    initializationOptions: {
      storagePath: path.join(os.tmpdir(), "intelephense"),
      clearCache: false,
    },
  },

  ruby: {
    command: "solargraph",
    args: ["stdio"],
    languageId: "ruby",
    fileExtensions: [".rb"],
    env: {
      GEM_HOME: process.env.GEM_HOME || path.join(os.homedir(), ".gem"),
      GEM_PATH: process.env.GEM_PATH || path.join(os.homedir(), ".gem")
    },
    initializationOptions: {
      diagnostics: true,
      completion: true,
      hover: true,
    },
  },
};
