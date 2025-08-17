// ============================================================================
// LSP Client Implementation
// ============================================================================

import EventEmitter from "events";

import * as fs from 'fs/promises';
import * as path from 'path';
import { createHash } from 'crypto';
import { LSPServerConfig, MCPMessage, LSPSymbol, LSPPosition } from "./contracts";


export class LSPClient extends EventEmitter {
	private serverProcess: any;
	private requestId: number = 0;
	private pendingRequests: Map<
		number,
		{ resolve: Function; reject: Function }
	> = new Map();
	private isInitialized: boolean = false;
	private capabilities: any; // Added to store capabilities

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

		// Store capabilities upon successful initialization
		const response = await this.sendRequest('initialize', initParams);
		if (response && !response.error) {
			this.capabilities = response.result.capabilities;
			this.isInitialized = true;
		}
		return response;
	}

	async sendRequest(method: string, params: any): Promise<any> {
		const id = ++this.requestId;
		const message: MCPMessage = {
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
		});
	}

	// Corrected sendMessage method
	private sendMessage(message: MCPMessage) {
		// Implementation would send message to LSP server process
		// This is a simplified version
		console.log('Sending LSP message:', message);
		// In a real implementation, this would write to the LSP server's stdin
		// e.g., this.serverProcess.stdin.write(JSON.stringify(message) + '\\n');
	}

	// Method to get server capabilities
	getCapabilities(): any {
		return this.capabilities;
	}

	async getSymbols(uri: string): Promise<LSPSymbol[]> {
		if (!this.isInitialized) {
			throw new Error('LSP client not initialized');
		}
		return this.sendRequest('textDocument/documentSymbol', {
			textDocument: { uri }
		});
	}

	async findReferences(uri: string, position: LSPPosition): Promise<any[]> {
		if (!this.isInitialized) {
			throw new Error('LSP client not initialized');
		}
		return this.sendRequest('textDocument/references', {
			textDocument: { uri },
			position,
			context: { includeDeclaration: true }
		});
	}

	async getDefinition(uri: string, position: LSPPosition): Promise<any[]> {
		if (!this.isInitialized) {
			throw new Error('LSP client not initialized');
		}
		return this.sendRequest('textDocument/definition', {
			textDocument: { uri },
			position
		});
	}
}
