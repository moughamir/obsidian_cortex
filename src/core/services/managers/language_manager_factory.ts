// ============================================================================
// Language Manager Factory - Creates appropriate Language manager instances
// ============================================================================

import { 
  LanguageManager, 
  LanguageManagerFactory, 
  LanguageManagerType, 
  LanguageManagerConfig 
} from "./language_manager_interface";
import { StandardLanguageManager } from "./standard_language_manager";
import { EnhancedConcurrentLanguageManager, EnhancedConcurrentLanguageConfig } from "./enhanced_concurrent_language_manager";

export class LanguageManagerFactoryImpl implements LanguageManagerFactory {
  createManager(type: LanguageManagerType, config: LanguageManagerConfig = {}): LanguageManager {
    switch (type) {
      case LanguageManagerType.STANDARD:
        return new StandardLanguageManager(config);
      
      case LanguageManagerType.CONCURRENT:
        return new EnhancedConcurrentLanguageManager(config as EnhancedConcurrentLanguageConfig);
      
      default:
        throw new Error(`Unknown Language manager type: ${type}`);
    }
  }

  // Convenience methods
  static createStandard(config?: LanguageManagerConfig): StandardLanguageManager {
    return new StandardLanguageManager(config);
  }

  static createConcurrent(config?: EnhancedConcurrentLanguageConfig): EnhancedConcurrentLanguageManager {
    return new EnhancedConcurrentLanguageManager(config);
  }

  // Auto-detect best manager type based on system capabilities
  static createOptimal(config?: LanguageManagerConfig): LanguageManager {
    const factory = new LanguageManagerFactoryImpl();
    
    // Check if threading is available and beneficial
    const cpuCount = require('os').cpus().length;
    const enableConcurrency = cpuCount > 2 && (config as any)?.enableMultiThreading !== false;
    
    if (enableConcurrency) {
      return factory.createManager(LanguageManagerType.CONCURRENT, {
        maxConcurrency: Math.min(cpuCount - 1, 8), // Leave one CPU free, max 8 threads
        ...config,
      });
    } else {
      return factory.createManager(LanguageManagerType.STANDARD, config);
    }
  }
}

// Export singleton instance
export const languageManagerFactory = new LanguageManagerFactoryImpl();
