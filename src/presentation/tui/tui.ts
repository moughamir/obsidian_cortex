import * as readline from "readline";
import { ObsidianCortexServer } from "../../application/servers/obsidian_cortex_server";

export interface TUIOptions {
  server: ObsidianCortexServer;
  debug: boolean;
}

export class SimpleTUI {
  private rl: readline.Interface;
  private server: ObsidianCortexServer;
  private debug: boolean;
  private isRunning: boolean = false;

  constructor(options: TUIOptions) {
    this.server = options.server;
    this.debug = options.debug;
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: "obsidian-cortex> ",
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.rl.on("line", async (input) => {
      await this.handleCommand(input.trim());
      if (this.isRunning) {
        this.rl.prompt();
      }
    });

    this.rl.on("close", () => {
      console.log("\nGoodbye!");
      process.exit(0);
    });

    // Handle Ctrl+C gracefully
    process.on("SIGINT", () => {
      console.log("\nReceived SIGINT. Shutting down gracefully...");
      this.stop();
    });
  }

  private async handleCommand(input: string): Promise<void> {
    const [command, ...args] = input.split(" ");

    try {
      switch (command.toLowerCase()) {
        case "help":
        case "h":
          this.showHelp();
          break;

        case "status":
        case "s":
          await this.showStatus();
          break;

        case "parsers":
        case "p":
          await this.showParsers();
          break;

        case "analyze":
        case "a":
          if (args.length === 0) {
            console.log("Usage: analyze <file-path>");
            break;
          }
          await this.analyzeFile(args.join(" "));
          break;

        case "syntax":
          if (args.length === 0) {
            console.log("Usage: syntax <file-path>");
            break;
          }
          await this.parseSyntax(args.join(" "));
          break;

        case "refactor":
        case "r":
          if (args.length === 0) {
            console.log("Usage: refactor <file-path>");
            break;
          }
          await this.suggestRefactoring(args.join(" "));
          break;

        case "clear":
        case "c":
          console.clear();
          break;

        case "debug":
          this.debug = !this.debug;
          console.log(`Debug mode: ${this.debug ? "enabled" : "disabled"}`);
          break;

        case "exit":
        case "quit":
        case "q":
          this.stop();
          break;

        case "":
          // Empty command, just show prompt again
          break;

        default:
          console.log(
            `Unknown command: ${command}. Type 'help' for available commands.`
          );
          break;
      }
    } catch (error) {
      console.error("Error executing command:", error);
      if (this.debug) {
        console.error("Stack trace:", error);
      }
    }
  }

  private showHelp(): void {
    console.log(`
Available Commands:
  help, h              Show this help message
  status, s            Show server status
  parsers, p           Show available parsers
  analyze <file>       Enhanced analysis of a file
  syntax <file>        Parse syntax of a file
  refactor <file>      Get refactoring suggestions
  clear, c             Clear the screen
  debug                Toggle debug mode
  exit, quit, q        Exit the TUI

Examples:
  analyze /path/to/file.ts
  syntax /path/to/component.tsx
  refactor /path/to/legacy.js
		`);
  }

  private async showStatus(): Promise<void> {
    try {
      console.log("Server Status: Running");
      console.log(`Debug Mode: ${this.debug ? "enabled" : "disabled"}`);
      console.log('Type "parsers" to see available language parsers');
    } catch (error) {
      console.error("Failed to get server status:", error);
    }
  }

  private async showParsers(): Promise<void> {
    try {
      const result = await this.server.handleMessage({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: {
          name: "get_parser_info",
          arguments: {},
        },
      });

      if (this.debug) {
        console.log("Raw parser info:", JSON.stringify(result, null, 2));
      } else {
        console.log("Available parsers:", result);
      }
    } catch (error) {
      console.error("Failed to get parser information:", error);
    }
  }

  private async analyzeFile(filePath: string): Promise<void> {
    try {
      console.log(`Analyzing: ${filePath}`);
      const result = await this.server.handleMessage({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: {
          name: "analyze_code_enhanced",
          arguments: { filePath },
        },
      });

      if (this.debug) {
        console.log("Analysis result:", JSON.stringify(result, null, 2));
      } else {
        console.log("Analysis completed. Use debug mode for detailed output.");
      }
    } catch (error) {
      console.error("Failed to analyze file:", error);
    }
  }

  private async parseSyntax(filePath: string): Promise<void> {
    try {
      console.log(`Parsing syntax: ${filePath}`);
      const result = await this.server.handleMessage({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: {
          name: "parse_syntax",
          arguments: { filePath },
        },
      });

      if (this.debug) {
        console.log("Syntax result:", JSON.stringify(result, null, 2));
      } else {
        console.log(
          "Syntax parsing completed. Use debug mode for detailed output."
        );
      }
    } catch (error) {
      console.error("Failed to parse syntax:", error);
    }
  }

  private async suggestRefactoring(filePath: string): Promise<void> {
    try {
      console.log(`Getting refactoring suggestions for: ${filePath}`);
      const result = await this.server.handleMessage({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: {
          name: "suggest_refactoring",
          arguments: { filePath },
        },
      });

      if (this.debug) {
        console.log(
          "Refactoring suggestions:",
          JSON.stringify(result, null, 2)
        );
      } else {
        console.log(
          "Refactoring analysis completed. Use debug mode for detailed output."
        );
      }
    } catch (error) {
      console.error("Failed to get refactoring suggestions:", error);
    }
  }

  public start(): void {
    this.isRunning = true;
    console.log("🚀 Obsidian Cortex Server TUI");
    console.log('Type "help" for available commands or "exit" to quit.');
    console.log("");
    this.rl.prompt();
  }

  public stop(): void {
    this.isRunning = false;
    this.rl.close();
  }
}
