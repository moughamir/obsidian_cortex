# MCP-LSP-Obsidian Integration System

This project provides an intelligent backend service designed to integrate with an AI assistant, enabling a sophisticated, knowledge-based code analysis and development workflow. It combines a Model-Context-Protocol (MCP), the Language Server Protocol (LSP), the Tree-sitter parsing library, and an Obsidian vault.

## Features

- **Multi-Language Code Analysis**: Leverages LSP and Tree-sitter for deep semantic and syntactic analysis across numerous programming languages.
- **Knowledge Base Integration**: Connects code to a documentation corpus within an Obsidian vault, finding related notes, documentation, and patterns.
- **Advanced Code Understanding**: Calculates cyclomatic complexity, identifies code patterns, and assesses documentation coverage.
- **Automated Documentation**: Can automatically generate detailed Markdown notes for code files within the knowledge base.
- **Refactoring Suggestions**: Provides actionable recommendations to improve code quality based on its analysis.
- **Extensible Tooling**: Exposes a rich set of tools via the MCP protocol for an AI assistant to use.

## Architecture

The system is comprised of four main components:

1.  **MCP Server**: The primary interface for the AI assistant. It handles requests and orchestrates calls to the various tools.
2.  **Multi-Language LSP Manager**: Manages connections to language servers (e.g., `typescript-language-server`, `pylsp`) to provide semantic analysis of code.
3.  **Tree-sitter Parser**: Parses source code into a concrete syntax tree, allowing for detailed structural analysis, complexity calculation, and pattern matching.
4.  **Obsidian Vault Manager**: Manages the connection to a local Obsidian vault, enabling the system to read, search, and create Markdown-based documentation.

## Project Setup and Installation

### Prerequisites

- Node.js (v18 or higher)
- pnpm

### Installation

1.  Clone the repository:
    ```bash
    git clone <repository-url>
    cd obsidian_mcp
    ```

2.  Install the required npm packages:
    ```bash
    pnpm install
    ```

3.  **Install External Language Servers (Required)**:
    This project relies on external command-line tools for language analysis. You must install the ones relevant to your projects. Examples:

    - **Rust**: `rustup component add rust-analyzer`
    - **Go**: `go install golang.org/x/tools/gopls@latest`
    - **Python**: `pip install 'python-lsp-server[all]'`
    - **Terraform**: Install `terraform-ls` from the official HashiCorp documentation.

    Refer to the `LSP_CONFIGS` object in `mcp_lsp_obsidian.ts` for a full list of required commands.

## Usage

1.  **Configure the Vault Path**: Before running, you must edit the `main` function in `mcp_lsp_obsidian.ts` and replace `'/path/to/obsidian/vault'` with the actual absolute path to your Obsidian vault.

2.  **Build the Project**:
    Compile the TypeScript code into JavaScript:
    ```bash
    pnpm run build
    ```

3.  **Start the Server**:
    Run the compiled code:
    ```bash
    pnpm run start
    ```

    The server will start and be ready to handle requests from an MCP client.

## Available Tools

The following tools are registered with the MCP server and can be called by an AI assistant:

- `analyze_code_enhanced`: Performs a deep analysis of a code file using LSP and Tree-sitter.
- `parse_syntax`: Parses a file's structure using Tree-sitter and returns the AST, complexity, and patterns.
- `create_enhanced_knowledge_note`: Generates a comprehensive Markdown note in the vault based on a file's analysis.
- `suggest_refactoring`: Analyzes a file and returns a list of actionable refactoring suggestions.
- `search_knowledge`: Searches the Obsidian vault for notes matching a query.
- `get_related_notes`: Finds and returns notes related to a specific note path.
- `get_parser_info`: Provides details on which languages are supported by the integrated LSP and Tree-sitter parsers.
