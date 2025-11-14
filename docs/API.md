# API Reference

The Obsidian Cortex server exposes a set of tools that can be called by a client through the Model Context Protocol (MCP).

## Tools

### `get_supported_languages`

-   **Description**: Get a list of supported programming languages and their Language Server configurations.
-   **Input**: None
-   **Output**: A JSON object containing information about the supported languages.

### `get_hover`

-   **Description**: Get hover information for a symbol at a given position in a file.
-   **Input**:
    -   `filePath` (string): The path to the file.
    -   `position` (object): An object with `line` and `character` properties.
-   **Output**: The hover information provided by the language server.

### `get_definition`

-   **Description**: Get the definition of a symbol at a given position in a file.
-   **Input**:
    -   `filePath` (string): The path to the file.
    -   `position` (object): An object with `line` and `character` properties.
-   **Output**: The definition information provided by the language server.

### `find_references`

-   **Description**: Find all references to a symbol at a given position in a file.
-   **Input**:
    -   `filePath` (string): The path to the file.
    -   `position` (object): An object with `line` and `character` properties.
-   **Output**: A list of references provided by the language server.

### `analyze_code_enhanced`

-   **Description**: Perform an enhanced code analysis using both LSP and Tree-sitter.
-   **Input**:
    -   `filePath` (string): The path to the code file to analyze.
-   **Output**: A JSON object containing the analysis context.

### `parse_syntax`

-   **Description**: Parse the structure of a file using Tree-sitter.
-   **Input**:
    -   `filePath` (string): The path to the code file to parse.
-   **Output**: A JSON object containing the syntax analysis.

### `search_code_patterns`

-   **Description**: Search for specific code patterns across the knowledge base.
-   **Input**:
    -   `pattern` (string): The code pattern to search for.
    -   `languages` (array of strings, optional): A list of languages to filter by.
-   **Output**: A list of notes that match the search criteria.

### `create_enhanced_knowledge_note`

-   **Description**: Create a comprehensive knowledge base note using LSP and Tree-sitter analysis.
-   **Input**:
    -   `filePath` (string): The path to the code file.
-   **Output**: The path to the newly created note.

### `suggest_refactoring`

-   **Description**: Generate refactoring suggestions based on code analysis.
-   **Input**:
    -   `filePath` (string): The path to the code file.
-   **Output**: A list of refactoring suggestions.

### `search_knowledge`

-   **Description**: Search the Obsidian knowledge base.
-   **Input**:
    -   `query` (string): The search query.
    -   `tags` (array of strings, optional): A list of tags to filter by.
-   **Output**: A list of notes that match the search criteria.

### `get_related_notes`

-   **Description**: Find notes related to a specific note.
-   **Input**:
    -   `notePath` (string): The path to the note.
    -   `maxResults` (number, optional): The maximum number of results to return.
-   **Output**: A list of related notes.

### `get_parser_info`

-   **Description**: Get information about the supported LSP and Tree-sitter parsers.
-   **Input**: None
-   **Output**: A JSON object containing information about the parsers.
