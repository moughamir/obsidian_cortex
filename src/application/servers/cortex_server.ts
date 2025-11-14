// ============================================================================
// Cortex Server Implementation
// ============================================================================

import EventEmitter from "events";
import { CortexMessage } from "../../core/domain/types";
import { LanguageManager } from "../../core/services/managers/language_manager_interface";
import { LANGUAGE_SERVER_CONFIGS } from "../../infrastructure/lsp/language_server_config";

export class CortexServer extends EventEmitter {
  private capabilities: any;
  private tools: Map<string, Function> = new Map();
  private resources: Map<string, Function> = new Map();
  private languageManager: LanguageManager; // Renamed from lspManager

  constructor(languageManager: LanguageManager) {
    // Language manager passed in constructor
    super();
    this.languageManager = languageManager; // Initialize Language manager
    this.capabilities = {
      tools: {},
      resources: {},
      prompts: {},
    };
  }

  registerTool(name: string, handler: Function, schema: any) {
    this.tools.set(name, handler);
    this.capabilities.tools[name] = schema;
  }

  registerResource(uri: string, handler: Function) {
    this.resources.set(uri, handler);
  }

  /**
   * Get server capabilities (public accessor)
   */
  getCapabilities(): any {
    return this.capabilities;
  }

  /**
   * Get available tool names
   */
  getAvailableTools(): string[] {
    return Object.keys(this.capabilities.tools);
  }

  async handleRequest(message: CortexMessage): Promise<CortexMessage> {
    const { method, params, id } = message;

    try {
      switch (method) {
        case "initialize":
          return {
            jsonrpc: "2.0",
            id,
            result: {
              protocolVersion: "2024-11-05",
              capabilities: this.capabilities,
              serverInfo: {
                name: "obsidian-cortex-server",
                version: "1.0.0",
              },
            },
          };

        case "tools/call":
          const toolName = params.name;
          const toolHandler = this.tools.get(toolName);
          if (!toolHandler) {
            throw new Error(`Tool ${toolName} not found`);
          }
          const result = await toolHandler(params.arguments);
          return { jsonrpc: "2.0", id, result };

        case "resources/read":
          const resourceUri = params.uri;
          const resourceHandler = this.resources.get(resourceUri);
          if (!resourceHandler) {
            throw new Error(`Resource ${resourceUri} not found`);
          }
          const content = await resourceHandler(params);
          return { jsonrpc: "2.0", id, result: { contents: [content] } };

        default:
          throw new Error(`Method ${method} not supported`);
      }
    } catch (error: any) {
      // Explicitly type error as any
      return {
        jsonrpc: "2.0",
        id,
        error: {
          code: -32603,
          message: error.message,
        },
      };
    }
  }

  // Register the get_supported_languages tool here
  registerLanguageServerTools() {
    this.registerTool(
      "get_supported_languages",
      async () => {
        const supportedLanguages = this.languageManager.getAvailableLanguages();
        const languageInfo: Record<string, any> = {};

        for (const lang of supportedLanguages) {
          const config = LANGUAGE_SERVER_CONFIGS[lang];
          const capabilities = await this.languageManager.getLanguageCapabilities(lang);

          languageInfo[lang] = {
            command: config.command,
            fileExtensions: config.fileExtensions,
            capabilities: capabilities,
          };
        }

        return { languages: languageInfo };
      },
      {
        description:
          "Get list of supported programming languages and their Language Server configurations",
        inputSchema: {
          type: "object",
          properties: {},
          required: [],
        },
      }
    );

    this.registerTool(
      "get_hover",
      async (args: { filePath: string; position: { line: number; character: number } }) => {
        return this.languageManager.getHover(args.filePath, args.position);
      },
      {
        description: "Get hover information for a symbol at a given position in a file.",
        inputSchema: {
          type: "object",
          properties: {
            filePath: { type: "string" },
            position: {
              type: "object",
              properties: {
                line: { type: "number" },
                character: { type: "number" },
              },
              required: ["line", "character"],
            },
          },
          required: ["filePath", "position"],
        },
      }
    );

    this.registerTool(
      "get_definition",
      async (args: { filePath: string; position: { line: number; character: number } }) => {
        return this.languageManager.getDefinition(args.filePath, args.position);
      },
      {
        description: "Get the definition of a symbol at a given position in a file.",
        inputSchema: {
          type: "object",
          properties: {
            filePath: { type: "string" },
            position: {
              type: "object",
              properties: {
                line: { type: "number" },
                character: { type: "number" },
              },
              required: ["line", "character"],
            },
          },
          required: ["filePath", "position"],
        },
      }
    );

    this.registerTool(
      "find_references",
      async (args: { filePath: string; position: { line: number; character: number } }) => {
        return this.languageManager.findReferences(args.filePath, args.position);
      },
      {
        description: "Find all references to a symbol at a given position in a file.",
        inputSchema: {
          type: "object",
          properties: {
            filePath: { type: "string" },
            position: {
              type: "object",
              properties: {
                line: { type: "number" },
                character: { type: "number" },
              },
              required: ["line", "character"],
            },
          },
          required: ["filePath", "position"],
        },
      }
    );
  }
}
