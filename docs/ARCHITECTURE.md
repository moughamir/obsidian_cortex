# Architecture

This document provides a high-level overview of the Obsidian Cortex architecture.

## Components

The system is composed of the following main components:

- **Cortex Server (`CortexServer`)**: The main server that handles requests from the client. It is responsible for dispatching requests to the appropriate tools and returning the results.

- **Language Manager (`LanguageManager`)**: An abstraction for managing Language Server Protocol (LSP) clients. It provides a unified interface for interacting with different language servers. There are two implementations of this interface:
    - **`StandardLanguageManager`**: A standard, non-concurrent implementation.
    - **`EnhancedConcurrentLanguageManager`**: A concurrent implementation that uses a thread pool to run LSP operations in parallel.

- **Tree-sitter Parser (`TreeSitterParser`)**: A parser that uses Tree-sitter to parse source code into a concrete syntax tree. This allows for detailed structural analysis of the code.

- **Obsidian Vault Manager (`ObsidianVaultManager`)**: A manager for interacting with an Obsidian vault. It provides methods for reading, searching, and creating notes.

- **Unified Knowledge Context System (`UnifiedKnowledgeContextSystem`)**: This system integrates the other components to provide a unified view of the knowledge context for a given file. It combines information from the LSP, Tree-sitter, and the Obsidian vault to create a rich context that can be used for code analysis and documentation generation.

- **CLI (`CLIParser`)**: A command-line interface for starting and configuring the server.

- **TUI (`SimpleTUI`)**: A terminal user interface for interacting with the server.

## Flow

1. The user starts the server using the CLI or TUI.
2. The `ObsidianCortexServer` is initialized with the specified configuration.
3. The `ObsidianCortexServer` creates instances of the `LanguageManager`, `TreeSitterParser`, and `ObsidianVaultManager`.
4. The `ObsidianCortexServer` registers a set of tools with the `CortexServer`. These tools expose the functionality of the different components to the client.
5. The client sends a request to the `CortexServer`.
6. The `CortexServer` calls the appropriate tool to handle the request.
7. The tool interacts with the other components of the system to fulfill the request.
8. The result is returned to the client.
