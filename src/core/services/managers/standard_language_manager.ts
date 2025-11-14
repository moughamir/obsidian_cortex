// ============================================================================
// Standard Language Manager - Non-concurrent implementation
// ============================================================================

import { BaseLanguageManager } from "./base_language_manager";
import { LanguageManagerConfig, LanguageManagerCapabilities } from "./language_manager_interface";

export class StandardLanguageManager extends BaseLanguageManager {
  constructor(config: LanguageManagerConfig = {}) {
    super(config);
  }

  protected async doInitialize(): Promise<void> {
    this.log("StandardLanguageManager initialized");
  }

  getCapabilities(): LanguageManagerCapabilities {
    return {
      supportsSymbols: true,
      supportsHover: true,
      supportsDefinition: true,
      supportsReferences: true,
      supportsCompletion: true,
      supportsConcurrency: false,
    };
  }

  // Alias method for backward compatibility
  async getSymbolsForFile(filePath: string, rootUri?: string) {
    return await this.getSymbols(filePath, rootUri);
  }

  async clearCache(): Promise<void> {
    this.cache.clear();
    this.log("Standard Language manager cache cleared");
  }
}
