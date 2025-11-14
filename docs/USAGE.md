# Usage

This document explains how to install and use the Obsidian Cortex server.

## Installation

1.  Clone the repository:
    ```bash
    git clone <repository-url>
    cd obsidian_mcp
    ```

2.  Install the dependencies:
    ```bash
    pnpm install
    ```

3.  Build the project:
    ```bash
    pnpm run build
    ```

## Running the Server

You can run the server using the `pnpm start` command.

### Configuration

The server can be configured using a `config.yaml` file in the root of the project. The following options are available:

```yaml
server:
  port: 3000
  logLevel: "info"
  debug: false
  quiet: false
  tui: false

vault:
  path: "/path/to/your/vault"

language:
  focus: null
```

You can also override these options using command-line flags. For example:

```bash
pnpm start -- --port 4000 --vault /path/to/another/vault
```

### Command-Line Flags

-   `-p, --port <number>`: Specify the server port.
-   `-v, --vault <path>`: Specify the path to your Obsidian vault.
-   `-l, --log <level>`: Specify the log level (`error`, `warn`, `info`, or `debug`).
-   `-d, --debug`: Enable debug mode.
-   `-q, --quiet`: Disable logging.
-   `--language <lang>`: Focus on a specific language to improve performance.
-   `--tui`: Enable the Terminal User Interface.

## Terminal User Interface (TUI)

If you run the server with the `--tui` flag, you will be presented with a terminal user interface that allows you to interact with the server.

The TUI provides the following commands:

-   `help`: Show the help message.
-   `status`: Show the server status.
-   `parsers`: Show the available parsers.
-   `analyze <file>`: Analyze a file.
-   `syntax <file>`: Parse the syntax of a file.
-   `refactor <file>`: Get refactoring suggestions for a file.
-   `clear`: Clear the screen.
-   `debug`: Toggle debug mode.
-   `exit`: Exit the TUI.
