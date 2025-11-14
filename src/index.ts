import { ObsidianCortexServer } from "./application/servers/obsidian_cortex_server";
import { CLIParser } from "./presentation/cli/cli";
import { SimpleTUI } from "./presentation/tui/tui";
import { CLIOptions } from "./core/domain/types";

export async function main() {
  const cliParser = new CLIParser();
  const options: CLIOptions = cliParser.parse();

  if (options.quiet) {
    console.log = () => {};
  }

  if (options.debug) {
    console.log("Debug mode enabled");
    console.log("CLI Options:", options);
  }

  const server = new ObsidianCortexServer(
    options.vault,
    options.port,
    options.language,
    !options.language // disable multi-threading if a language is specified
  );

  if (!options.quiet) {
    console.log(`🚀 Starting Obsidian Cortex Server`);
    console.log(`📁 Vault: ${options.vault}`);
    if (options.language) {
      console.log(`🎯 Language Focus: ${options.language}`);
    }
    if (options.port) {
      console.log(`🌐 Port: ${options.port}`);
    }
  }

  await server.initialize();
  await server.start(options.port);

  if (options.tui) {
    if (!options.quiet) {
      console.log("🖥️  Starting Terminal User Interface...");
    }
    const tui = new SimpleTUI({
      server,
      debug: options.debug,
    });
    tui.start();
  } else {
    if (!options.quiet) {
      console.log("🔍 Running example operations...");
    }

    try {
      const parsersResult = await server.handleMessage({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "get_parser_info",
          arguments: {},
        },
      });

      if (options.debug) {
        console.log("Parser information:", parsersResult);
      } else if (!options.quiet) {
        console.log("✅ Parser information retrieved");
      }

      if (!options.language) {
        const enhancedAnalysisResult = await server.handleMessage({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: {
            name: "analyze_code_enhanced",
            arguments: {
              filePath: "/path/to/project/src/complex-component.tsx",
            },
          },
        });

        if (options.debug) {
          console.log("Enhanced analysis result:", enhancedAnalysisResult);
        } else if (!options.quiet) {
          console.log("✅ Enhanced analysis example completed");
        }

        const syntaxResult = await server.handleMessage({
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: {
            name: "parse_syntax",
            arguments: {
              filePath: "/path/to/project/src/utils.py",
            },
          },
        });

        if (options.debug) {
          console.log("Syntax analysis:", syntaxResult);
        } else if (!options.quiet) {
          console.log("✅ Syntax analysis example completed");
        }

        const refactoringSuggestions = await server.handleMessage({
          jsonrpc: "2.0",
          id: 4,
          method: "tools/call",
          params: {
            name: "suggest_refactoring",
            arguments: {
              filePath: "/path/to/project/src/legacy-code.js",
            },
          },
        });

        if (options.debug) {
          console.log("Refactoring suggestions:", refactoringSuggestions);
        } else if (!options.quiet) {
          console.log("✅ Refactoring suggestions example completed");
        }
      } else {
        if (!options.quiet) {
          console.log(`🎯 Language-focused mode: ${options.language}`);
          console.log("Skipping multi-language examples for performance");
        }
      }

      if (!options.quiet) {
        console.log("🎉 Server is ready and examples completed!");
        console.log("Use --tui flag to start interactive mode");
      }
    } catch (error) {
      console.error("❌ Error during example operations:", error);
      if (options.debug) {
        console.error("Stack trace:", error);
      }
    }
  }
}

main().catch(console.error);
