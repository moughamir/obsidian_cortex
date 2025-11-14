import { Command } from "commander";
import * as path from "path";
import * as fs from "fs";
import * as yaml from "js-yaml";
import { CLIOptions } from "../../core/domain/types";

export class CLIParser {
  private program: Command;
  private packageJson: any;
  private config: any;

  constructor() {
    this.program = new Command();
    this.loadPackageInfo();
    this.loadConfig();
    this.setupCommands();
  }

  private loadPackageInfo(): void {
    try {
      const packagePath = path.join(__dirname, "..", "..", "package.json");
      if (fs.existsSync(packagePath)) {
        this.packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
      } else {
        this.packageJson = { name: "obsidian-cortex", version: "1.0.0" };
      }
    } catch (error) {
      this.packageJson = { name: "obsidian-cortex", version: "1.0.0" };
    }
  }

  private loadConfig(): void {
    try {
      const configPath = path.join(process.cwd(), "config.yaml");
      if (fs.existsSync(configPath)) {
        this.config = yaml.load(fs.readFileSync(configPath, "utf8"));
      } else {
        this.config = {};
      }
    } catch (error) {
      console.error("Error loading config.yaml:", error);
      this.config = {};
    }
  }

  private setupCommands(): void {
    const serverConfig = this.config.server || {};
    const vaultConfig = this.config.vault || {};
    const languageConfig = this.config.language || {};

    this.program
      .name(this.packageJson.name || "obsidian-cortex")
      .description(
        "Obsidian Cortex Server - Enhanced code analysis with Tree-sitter and LSP integration"
      )
      .version(this.packageJson.version || "1.0.0");

    this.program
      .option("-p, --port <number>", "specify server port", serverConfig.port?.toString() || "3000")
      .option(
        "-v, --vault <path>",
        "specify vault path (required)",
        vaultConfig.path || this.getDefaultVaultPath()
      )
      .option("-l, --log <level>", "specify log level", serverConfig.logLevel || "info")
      .option("-d, --debug", "enable debug mode", serverConfig.debug || false)
      .option("-q, --quiet", "disable logging", serverConfig.quiet || false)
      .option("--language <lang>", "focus on specific language for performance", languageConfig.focus)
      .option("--tui", "enable Terminal User Interface (experimental)", serverConfig.tui || false);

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
  ${this.packageJson.name} start \
    --vault /path/to/vault \
    --port 3001 \
    --log debug \
    --language typescript

Performance Focused (Single Language):
  ${this.packageJson.name} start \
    --vault /path/to/vault \
    --language python \
    --quiet

Debug Mode:
  ${this.packageJson.name} start \
    --vault /path/to/vault \
    --debug

Terminal UI (Experimental):
  ${this.packageJson.name} start \
    --vault /path/to/vault \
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

    const finalOptions = {
      ...this.config.server,
      ...this.config,
      ...options,
    };

    if (!finalOptions.vault) {
      console.error(
        "Error: Vault path is required. Use --vault <path> or see --help for usage."
      );
      process.exit(1);
    }

    if (!fs.existsSync(finalOptions.vault)) {
      console.error(`Error: Vault path does not exist: ${finalOptions.vault}`);
      process.exit(1);
    }

    const validLogLevels = ["error", "warn", "info", "debug"];
    if (!validLogLevels.includes(finalOptions.logLevel)) {
      console.error(
        `Error: Invalid log level '${
          finalOptions.logLevel
        }'. Must be one of: ${validLogLevels.join(", ")}`
      );
      process.exit(1);
    }

    const port = finalOptions.port ? parseInt(finalOptions.port, 10) : undefined;
    if (port && (isNaN(port) || port < 1 || port > 65535)) {
      console.error(
        `Error: Invalid port '${finalOptions.port}'. Must be a number between 1 and 65535.`
      );
      process.exit(1);
    }

    return {
      port,
      vault: path.resolve(finalOptions.vault),
      logLevel: finalOptions.logLevel as CLIOptions["logLevel"],
      debug: finalOptions.debug || false,
      quiet: finalOptions.quiet || false,
      language: finalOptions.language,
      tui: finalOptions.tui || false,
    };
  }

  public showHelp(): void {
    this.program.help();
  }
}
