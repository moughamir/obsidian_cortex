#!/usr/bin/env node

import { Command } from "commander";
import * as path from "path";
import * as fs from "fs";
import { CLIOptions } from "./core_types";

export class CLIParser {
  private program: Command;
  private packageJson: any;

  constructor() {
    this.program = new Command();
    this.loadPackageInfo();
    this.setupCommands();
  }

  private loadPackageInfo(): void {
    try {
      const packagePath = path.join(__dirname, "..", "package.json");
      if (fs.existsSync(packagePath)) {
        this.packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
      } else {
        this.packageJson = { name: "obsidian-mcp", version: "1.0.0" };
      }
    } catch (error) {
      this.packageJson = { name: "obsidian-mcp", version: "1.0.0" };
    }
  }

  private setupCommands(): void {
    this.program
      .name(this.packageJson.name || "obsidian-mcp")
      .description(
        "MCP LSP Obsidian Server - Enhanced code analysis with Tree-sitter and LSP integration"
      )
      .version(this.packageJson.version || "1.0.0");

    this.program
      .option("-p, --port <number>", "specify server port", "3000")
      .option(
        "-v, --vault <path>",
        "specify vault path (required)",
        this.getDefaultVaultPath()
      )
      .option("-l, --log <level>", "specify log level", "info")
      .option("-d, --debug", "enable debug mode", false)
      .option("-q, --quiet", "disable logging", false)
      .option("--language <lang>", "focus on specific language for performance")
      .option("--tui", "enable Terminal User Interface (experimental)", false);

    this.program
      .command("start")
      .description("start the MCP LSP Obsidian server")
      .action(() => {
        // TODO: This will be handled by parse() method
      });

    this.program
      .command("version")
      .description("show version information")
      .action(() => {
        console.log(`${this.packageJson.name} v${this.packageJson.version}`);
        process.exit(0);
      });

    this.program
      .command("usage")
      .alias("help")
      .description("show detailed usage examples")
      .action(() => {
        this.showUsageExamples();
        process.exit(0);
      });
  }

  private getDefaultVaultPath(): string {
    const possiblePaths = [
      "/home/odin/Documents/Vaults/prime",
      path.join(process.env.HOME || "", "Documents", "Obsidian"),
      path.join(process.cwd(), "vault"),
    ];

    for (const vaultPath of possiblePaths) {
      if (fs.existsSync(vaultPath)) {
        return vaultPath;
      }
    }

    return possiblePaths[0];
  }

  private showUsageExamples(): void {
    console.log(`
${this.packageJson.name} - Usage Examples

Basic Usage:
  ${this.packageJson.name} start --vault /path/to/obsidian/vault

Advanced Usage:
  ${this.packageJson.name} start \\
    --vault /path/to/vault \\
    --port 3001 \\
    --log debug \\
    --language typescript

Performance Focused (Single Language):
  ${this.packageJson.name} start \\
    --vault /path/to/vault \\
    --language python \\
    --quiet

Debug Mode:
  ${this.packageJson.name} start \\
    --vault /path/to/vault \\
    --debug

Terminal UI (Experimental):
  ${this.packageJson.name} start \\
    --vault /path/to/vault \\
    --tui

Options:
  -p, --port <number>     Server port (default: 3000)
  -v, --vault <path>      Obsidian vault path (required)
  -l, --log <level>       Log level: error, warn, info, debug (default: info)
  -d, --debug             Enable debug mode with verbose output
  -q, --quiet             Disable all logging output
  --language <lang>       Focus on specific language (typescript, python, etc.)
  --tui                   Enable Terminal User Interface (experimental)

Commands:
  start                   Start the MCP LSP server (default)
  version                 Show version information
  usage, help             Show this help message

Examples of Language-Specific Usage:
  # TypeScript projects
  ${this.packageJson.name} start --vault /path/to/vault --language typescript

  # Python projects  
  ${this.packageJson.name} start --vault /path/to/vault --language python

  # Multi-language with debug
  ${this.packageJson.name} start --vault /path/to/vault --debug --log debug
		`);
  }

  public parse(argv?: string[]): CLIOptions {
    this.program.parse(argv);
    const options = this.program.opts();

    if (!options.vault) {
      console.error(
        "Error: Vault path is required. Use --vault <path> or see --help for usage."
      );
      process.exit(1);
    }

    if (!fs.existsSync(options.vault)) {
      console.error(`Error: Vault path does not exist: ${options.vault}`);
      process.exit(1);
    }

    const validLogLevels = ["error", "warn", "info", "debug"];
    if (!validLogLevels.includes(options.log)) {
      console.error(
        `Error: Invalid log level '${
          options.log
        }'. Must be one of: ${validLogLevels.join(", ")}`
      );
      process.exit(1);
    }

    const port = options.port ? parseInt(options.port, 10) : undefined;
    if (port && (isNaN(port) || port < 1 || port > 65535)) {
      console.error(
        `Error: Invalid port '${options.port}'. Must be a number between 1 and 65535.`
      );
      process.exit(1);
    }

    return {
      port,
      vault: path.resolve(options.vault),
      logLevel: options.log as CLIOptions["logLevel"],
      debug: options.debug || false,
      quiet: options.quiet || false,
      language: options.language,
      tui: options.tui || false,
    };
  }

  public showHelp(): void {
    this.program.help();
  }
}
