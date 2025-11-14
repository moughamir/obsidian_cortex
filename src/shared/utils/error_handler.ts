// ============================================================================
// Error Handling Utilities - DRY Principle
// ============================================================================

export enum ErrorType {
  FILE_NOT_FOUND = 'FILE_NOT_FOUND',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  PARSE_ERROR = 'PARSE_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  LSP_ERROR = 'LSP_ERROR',
  WORKER_ERROR = 'WORKER_ERROR',
  CACHE_ERROR = 'CACHE_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

export interface ErrorContext {
  operation: string;
  filePath?: string;
  languageId?: string;
  workerId?: number;
  additionalInfo?: Record<string, any>;
}

export class AppError extends Error {
  public readonly type: ErrorType;
  public readonly context: ErrorContext;
  public readonly timestamp: number;
  public readonly recoverable: boolean;

  constructor(
    message: string,
    type: ErrorType = ErrorType.UNKNOWN_ERROR,
    context: ErrorContext,
    recoverable: boolean = false
  ) {
    super(message);
    this.name = 'AppError';
    this.type = type;
    this.context = context;
    this.timestamp = Date.now();
    this.recoverable = recoverable;
  }
}

export class ErrorHandler {
  private static instance: ErrorHandler;
  private errorCounts: Map<ErrorType, number> = new Map();
  private recentErrors: AppError[] = [];
  private maxRecentErrors = 100;

  private constructor() {}

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  // DRY - Centralized error handling
  handleError(error: any, context: ErrorContext): AppError {
    const appError = this.normalizeError(error, context);
    this.recordError(appError);
    this.logError(appError);
    return appError;
  }

  // DRY - Error normalization
  private normalizeError(error: any, context: ErrorContext): AppError {
    if (error instanceof AppError) {
      return error;
    }

    let type = ErrorType.UNKNOWN_ERROR;
    let recoverable = false;

    if (error instanceof Error) {
      // Classify error based on message patterns
      if (error.message.includes('ENOENT') || error.message.includes('not found')) {
        type = ErrorType.FILE_NOT_FOUND;
        recoverable = true;
      } else if (error.message.includes('EACCES') || error.message.includes('permission')) {
        type = ErrorType.PERMISSION_DENIED;
        recoverable = false;
      } else if (error.message.includes('network') || error.message.includes('timeout')) {
        type = ErrorType.NETWORK_ERROR;
        recoverable = true;
      } else if (error.message.includes('parse') || error.message.includes('syntax')) {
        type = ErrorType.PARSE_ERROR;
        recoverable = false;
      }

      return new AppError(error.message, type, context, recoverable);
    }

    return new AppError(String(error), type, context, recoverable);
  }

  private recordError(error: AppError): void {
    // Update error counts
    const currentCount = this.errorCounts.get(error.type) || 0;
    this.errorCounts.set(error.type, currentCount + 1);

    // Add to recent errors
    this.recentErrors.push(error);
    if (this.recentErrors.length > this.maxRecentErrors) {
      this.recentErrors.shift();
    }
  }

  private logError(error: AppError): void {
    const logLevel = error.recoverable ? 'warn' : 'error';
    const logMessage = `[${error.type}] ${error.message}`;
    const contextInfo = this.formatContext(error.context);

    console[logLevel](`${logMessage}\nContext: ${contextInfo}`);

    if (!error.recoverable) {
      console.error('Stack trace:', error.stack);
    }
  }

  private formatContext(context: ErrorContext): string {
    const parts = [`Operation: ${context.operation}`];
    
    if (context.filePath) parts.push(`File: ${context.filePath}`);
    if (context.languageId) parts.push(`Language: ${context.languageId}`);
    if (context.workerId !== undefined) parts.push(`Worker: ${context.workerId}`);
    if (context.additionalInfo) {
      parts.push(`Additional: ${JSON.stringify(context.additionalInfo)}`);
    }

    return parts.join(', ');
  }

  // Error recovery strategies
  async withRetry<T>(
    operation: () => Promise<T>,
    context: ErrorContext,
    maxRetries: number = 3,
    delayMs: number = 1000
  ): Promise<T> {
    let lastError: AppError | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = this.handleError(error, {
          ...context,
          additionalInfo: { ...context.additionalInfo, attempt }
        });

        if (!lastError.recoverable || attempt === maxRetries) {
          throw lastError;
        }

        // Exponential backoff
        const delay = delayMs * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError!;
  }

  // Graceful degradation
  async withFallback<T>(
    primaryOperation: () => Promise<T>,
    fallbackOperation: () => Promise<T>,
    context: ErrorContext
  ): Promise<T> {
    try {
      return await primaryOperation();
    } catch (error) {
      const appError = this.handleError(error, context);
      
      if (appError.recoverable) {
        console.warn(`Primary operation failed, using fallback: ${appError.message}`);
        return await fallbackOperation();
      }
      
      throw appError;
    }
  }

  // Metrics
  getErrorMetrics() {
    return {
      errorCounts: Object.fromEntries(this.errorCounts),
      recentErrorCount: this.recentErrors.length,
      mostCommonError: this.getMostCommonError(),
      errorRate: this.calculateErrorRate()
    };
  }

  private getMostCommonError(): ErrorType | null {
    let maxCount = 0;
    let mostCommon: ErrorType | null = null;

    for (const [type, count] of this.errorCounts) {
      if (count > maxCount) {
        maxCount = count;
        mostCommon = type;
      }
    }

    return mostCommon;
  }

  private calculateErrorRate(): number {
    const now = Date.now();
    const oneHourAgo = now - (60 * 60 * 1000);
    
    const recentErrors = this.recentErrors.filter(
      error => error.timestamp > oneHourAgo
    );

    return recentErrors.length;
  }
}

// Utility functions for common error handling patterns
export const errorHandler = ErrorHandler.getInstance();

export function handleFileError(error: any, filePath: string, operation: string): AppError {
  return errorHandler.handleError(error, {
    operation,
    filePath,
    additionalInfo: { errorType: 'file_operation' }
  });
}

export function handleLSPError(error: any, languageId: string, operation: string): AppError {
  return errorHandler.handleError(error, {
    operation,
    languageId,
    additionalInfo: { errorType: 'lsp_operation' }
  });
}

export function handleWorkerError(error: any, workerId: number, operation: string): AppError {
  return errorHandler.handleError(error, {
    operation,
    workerId,
    additionalInfo: { errorType: 'worker_operation' }
  });
}
