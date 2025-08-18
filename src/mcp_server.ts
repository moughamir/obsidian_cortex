// ============================================================================
// MCP Server Implementation
// ============================================================================

import EventEmitter from "events";
import { MCPMessage } from "./core_types";
import { MultiLanguageLSPManager } from "./multi_lang_lsp_manager";
import { LSP_CONFIGS } from "./lsp_config";

export class MCPServer extends EventEmitter {
  private capabilities: any;
  private tools: Map<string, Function> = new Map();
  private resources: Map<string, Function> = new Map();
  private lspManager: MultiLanguageLSPManager; // Added to access LSP manager

  constructor(lspManager: MultiLanguageLSPManager) {
    // LSP manager passed in constructor
    super();
    this.lspManager = lspManager; // Initialize LSP manager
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

  async handleRequest(message: MCPMessage): Promise<MCPMessage> {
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
                name: "mcp-lsp-obsidian-server",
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
  registerLspTools() {
    this.registerTool(
      "get_supported_languages",
      async () => {
        const supportedLanguages = this.lspManager.getAvailableLanguages();
        const languageInfo: Record<string, any> = {};

        for (const lang of supportedLanguages) {
          const config = LSP_CONFIGS[lang];
          // Ensure client is initialized to get capabilities, or use config as fallback
          const client = this.lspManager.getLspClient(lang); // Assuming a method to get client
          const capabilities = client
            ? client.getCapabilities()
            : config.initializationOptions || config.settings || {};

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
          "Get list of supported programming languages and their LSP configurations",
        inputSchema: {
          type: "object",
          properties: {},
          required: [],
        },
      }
    );
  }
}
