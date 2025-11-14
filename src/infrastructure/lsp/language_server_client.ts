import EventEmitter from "events";
import { spawn, ChildProcess } from "child_process";
import * as path from "path";
import * as fs from "fs";

import {
  LanguageServerConfig,
  CortexMessage,
  LanguageSymbol,
  LanguagePosition,
} from "../../core/domain/types";

export class LanguageClient extends EventEmitter {
  private serverProcess: ChildProcess | null = null;
  private requestId: number = 0;
  private pendingRequests: Map<
    number,
    { resolve: Function; reject: Function }
  > = new Map();
  private isInitialized: boolean = false;
  private capabilities: any = null;
  private messageBuffer: string = "";
  private isShuttingDown: boolean = false;

  constructor(private config: LanguageServerConfig) {
    super();
    this.setupProcessHandlers();
  }

  private setupProcessHandlers() {
    process.on('exit', () => this.shutdown());
    process.on('SIGINT', () => this.shutdown());
    process.on('SIGTERM', () => this.shutdown());
  }

  async initialize(rootUri: string): Promise<any> {
    try {
      // Start the Language server process
      await this.startServer();
      
      const initParams = {
        processId: process.pid,
        rootUri,
        capabilities: {
          textDocument: {
            hover: { contentFormat: ["markdown", "plaintext"] },
            definition: { linkSupport: true },
            references: { context: { includeDeclaration: true } },
            documentSymbol: { hierarchicalDocumentSymbolSupport: true },
            workspaceSymbol: { symbolKind: { valueSet: [1, 2, 3, 4, 5, 6] } },
            completion: {
              completionItem: {
                snippetSupport: true,
                documentationFormat: ["markdown", "plaintext"]
              }
            }
          },
          workspace: {
            workspaceFolders: true,
            symbol: { symbolKind: { valueSet: [1, 2, 3, 4, 5, 6] } },
            configuration: true
          },
        },
        initializationOptions: this.config.initializationOptions || {},
        workspaceFolders: [{
          uri: rootUri,
          name: path.basename(rootUri)
        }]
      };

      const response = await this.sendRequest("initialize", initParams);
      if (response && !response.error) {
        this.capabilities = response.result?.capabilities;
        
        // Send initialized notification
        await this.sendNotification("initialized", {});
        this.isInitialized = true;
        
        console.log(`Language client initialized for ${this.config.languageId}`);
      } else {
        throw new Error(`Language initialization failed: ${response?.error?.message || 'Unknown error'}`);
      }
      return response;
    } catch (error) {
      console.error(`Failed to initialize Language client for ${this.config.languageId}:`, error);
      throw error;
    }
  }

  private async startServer(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        console.log(`Starting Language server: ${this.config.command} ${this.config.args.join(' ')}`);
        
        this.serverProcess = spawn(this.config.command, this.config.args, {
          stdio: ['pipe', 'pipe', 'pipe'],
          env: { ...process.env, ...this.config.env }
        });

        this.serverProcess.on('error', (error) => {
          console.error(`Language server process error for ${this.config.languageId}:`, error);
          reject(error);
        });

        this.serverProcess.on('exit', (code, signal) => {
          if (!this.isShuttingDown) {
            console.warn(`Language server exited unexpectedly for ${this.config.languageId}. Code: ${code}, Signal: ${signal}`);
            this.emit('serverExit', { code, signal });
          }
        });

        // Handle stdout for Language responses
        this.serverProcess.stdout?.on('data', (data) => {
          this.handleServerOutput(data.toString());
        });

        // Handle stderr for logging
        this.serverProcess.stderr?.on('data', (data) => {
          console.error(`Language server stderr for ${this.config.languageId}:`, data.toString());
        });

        // Give the server a moment to start
        setTimeout(() => resolve(), 100);
      } catch (error) {
        reject(error);
      }
    });
  }

  private handleServerOutput(data: string) {
    this.messageBuffer += data;
    
    while (true) {
      const headerEnd = this.messageBuffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) break;
      
      const headers = this.messageBuffer.substring(0, headerEnd);
      const contentLengthMatch = headers.match(/Content-Length: (\d+)/);
      
      if (!contentLengthMatch) {
        console.error('Invalid Language message: missing Content-Length header');
        this.messageBuffer = this.messageBuffer.substring(headerEnd + 4);
        continue;
      }
      
      const contentLength = parseInt(contentLengthMatch[1]);
      const messageStart = headerEnd + 4;
      
      if (this.messageBuffer.length < messageStart + contentLength) {
        break; // Wait for more data
      }
      
      const messageContent = this.messageBuffer.substring(messageStart, messageStart + contentLength);
      this.messageBuffer = this.messageBuffer.substring(messageStart + contentLength);
      
      try {
        const message = JSON.parse(messageContent);
        this.handleMessage(message);
      } catch (error) {
        console.error('Failed to parse Language message:', error, messageContent);
      }
    }
  }

  private handleMessage(message: any) {
    if (message.id !== undefined && this.pendingRequests.has(message.id)) {
      // This is a response to a request
      const { resolve, reject } = this.pendingRequests.get(message.id)!;
      this.pendingRequests.delete(message.id);
      
      if (message.error) {
        reject(new Error(message.error.message || 'Language request failed'));
      } else {
        resolve(message);
      }
    } else if (message.method) {
      // This is a notification or request from server
      this.emit('notification', message);
    }
  }

  async sendRequest(method: string, params: any): Promise<any> {
    if (!this.serverProcess) {
      throw new Error('Language server not started');
    }

    const id = ++this.requestId;
    const message = {
      jsonrpc: "2.0",
      id,
      method,
      params,
    };

    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject });
      this.sendMessage(message);

      // Timeout after 30 seconds
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error(`Language request timeout for method: ${method}`));
        }
      }, 30000);
    });
  }

  async sendNotification(method: string, params: any): Promise<void> {
    if (!this.serverProcess) {
      throw new Error('Language server not started');
    }

    const message = {
      jsonrpc: "2.0",
      method,
      params,
    };

    this.sendMessage(message);
  }

  private sendMessage(message: any) {
    if (!this.serverProcess?.stdin) {
      throw new Error('Language server stdin not available');
    }

    const content = JSON.stringify(message);
    const header = `Content-Length: ${Buffer.byteLength(content, 'utf8')}\r\n\r\n`;
    const fullMessage = header + content;
    
    this.serverProcess.stdin.write(fullMessage, 'utf8');
  }

  // Method to get server capabilities
  getCapabilities(): any {
    return this.capabilities;
  }

  async openDocument(uri: string, content: string): Promise<void> {
    if (!this.isInitialized) {
      throw new Error("Language client not initialized");
    }
    
    await this.sendNotification("textDocument/didOpen", {
      textDocument: {
        uri,
        languageId: this.config.languageId,
        version: 1,
        text: content
      }
    });
  }

  async closeDocument(uri: string): Promise<void> {
    if (!this.isInitialized) {
      throw new Error("Language client not initialized");
    }
    
    await this.sendNotification("textDocument/didClose", {
      textDocument: { uri }
    });
  }

  async getSymbols(uri: string): Promise<LanguageSymbol[]> {
    if (!this.isInitialized) {
      throw new Error("Language client not initialized");
    }
    
    const response = await this.sendRequest("textDocument/documentSymbol", {
      textDocument: { uri },
    });
    
    return response.result || [];
  }

  async findReferences(uri: string, position: LanguagePosition): Promise<any[]> {
    if (!this.isInitialized) {
      throw new Error("Language client not initialized");
    }
    
    const response = await this.sendRequest("textDocument/references", {
      textDocument: { uri },
      position,
      context: { includeDeclaration: true },
    });
    
    return response.result || [];
  }

  async getDefinition(uri: string, position: LanguagePosition): Promise<any[]> {
    if (!this.isInitialized) {
      throw new Error("Language client not initialized");
    }
    
    const response = await this.sendRequest("textDocument/definition", {
      textDocument: { uri },
      position,
    });
    
    return response.result || [];
  }

  async getHover(uri: string, position: LanguagePosition): Promise<any> {
    if (!this.isInitialized) {
      throw new Error("Language client not initialized");
    }
    
    const response = await this.sendRequest("textDocument/hover", {
      textDocument: { uri },
      position,
    });
    
    return response.result;
  }

  async getCompletion(uri: string, position: LanguagePosition): Promise<any[]> {
    if (!this.isInitialized) {
      throw new Error("Language client not initialized");
    }
    
    const response = await this.sendRequest("textDocument/completion", {
      textDocument: { uri },
      position,
    });
    
    return response.result?.items || response.result || [];
  }

  async getDiagnostics(uri: string): Promise<any[]> {
    // Diagnostics are typically sent as notifications from the server
    // This method would return cached diagnostics
    return [];
  }

  isServerRunning(): boolean {
    return this.serverProcess !== null && !this.serverProcess.killed;
  }

  async shutdown(): Promise<void> {
    if (this.isShuttingDown) return;
    
    this.isShuttingDown = true;
    
    try {
      if (this.isInitialized) {
        await this.sendRequest("shutdown", {});
        await this.sendNotification("exit", {});
      }
    } catch (error) {
      console.warn('Error during Language shutdown:', error);
    }
    
    if (this.serverProcess) {
      this.serverProcess.kill();
      this.serverProcess = null;
    }
    
    this.isInitialized = false;
    this.pendingRequests.clear();
    console.log(`Language client shutdown for ${this.config.languageId}`);
  }
}
