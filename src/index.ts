// ============================================================================
// Usage Example with Tree-sitter
// ============================================================================
import { EventEmitter } from 'events';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createHash } from 'crypto';
import { MCPLSPObsidianServer } from './integrator';
export async function main() {
	const server = new MCPLSPObsidianServer('/path/to/obsidian/vault');

	await server.initialize();
	await server.start();

	// Example: Get parser information
	const parsersResult = await server.handleMessage({
		jsonrpc: '2.0',
		id: 1,
		method: 'tools/call',
		params: {
			name: 'get_parser_info',
			arguments: {}
		}
	});

	console.log('Parser information:', parsersResult);

	// Example: Enhanced analysis with both LSP and Tree-sitter
	const enhancedAnalysisResult = await server.handleMessage({
		jsonrpc: '2.0',
		id: 2,
		method: 'tools/call',
		params: {
			name: 'analyze_code_enhanced',
			arguments: {
				filePath: '/path/to/project/src/complex-component.tsx'
			}
		}
	});

	console.log('Enhanced analysis result:', enhancedAnalysisResult);

	// Example: Parse syntax with Tree-sitter
	const syntaxResult = await server.handleMessage({
		jsonrpc: '2.0',
		id: 3,
		method: 'tools/call',
		params: {
			name: 'parse_syntax',
			arguments: {
				filePath: '/path/to/project/src/utils.py'
			}
		}
	});

	console.log('Syntax analysis:', syntaxResult);

	// Example: Get refactoring suggestions
	const refactoringSuggestions = await server.handleMessage({
		jsonrpc: '2.0',
		id: 4,
		method: 'tools/call',
		params: {
			name: 'suggest_refactoring',
			arguments: {
				filePath: '/path/to/project/src/legacy-code.js'
			}
		}
	});

	console.log('Refactoring suggestions:', refactoringSuggestions);
}

// Uncomment to run
// main().catch(console.error);
