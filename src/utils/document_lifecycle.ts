// ============================================================================
// Document Lifecycle Management - DRY Principle
// ============================================================================

import * as fs from "fs/promises";
import * as path from "path";
import { LSPClient } from "../lsp_client";
import { errorHandler, handleFileError, handleLSPError } from "./error_handler";

export interface DocumentManager {
  openDocument(uri: string, content: string): Promise<void>;
  closeDocument(uri: string): Promise<void>;
  isDocumentOpen(uri: string): boolean;
}

export class DocumentLifecycleManager {
  private openDocuments: Set<string> = new Set();
  private documentContents: Map<string, string> = new Map();

  // DRY - Common document lifecycle pattern
  async withDocument<T>(
    client: LSPClient,
    filePath: string,
    operation: (fileUri: string) => Promise<T>
  ): Promise<T> {
    const fileUri = this.normalizeFileUri(filePath);
    let wasAlreadyOpen = this.openDocuments.has(fileUri);

    try {
      // Open document if not already open
      if (!wasAlreadyOpen) {
        await this.openDocument(client, filePath, fileUri);
      }

      // Execute the operation
      const result = await operation(fileUri);
      return result;

    } catch (error) {
      throw handleLSPError(error, 'unknown', 'document_operation');
    } finally {
      // Close document only if we opened it
      if (!wasAlreadyOpen && this.openDocuments.has(fileUri)) {
        try {
          await this.closeDocument(client, fileUri);
        } catch (error) {
          // Log but don't throw - cleanup errors shouldn't break the main operation
          console.warn(`Failed to close document ${fileUri}:`, error);
        }
      }
    }
  }

  private async openDocument(client: LSPClient, filePath: string, fileUri: string): Promise<void> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      await client.openDocument(fileUri, content);
      
      this.openDocuments.add(fileUri);
      this.documentContents.set(fileUri, content);
      
    } catch (error) {
      throw handleFileError(error, filePath, 'open_document');
    }
  }

  private async closeDocument(client: LSPClient, fileUri: string): Promise<void> {
    try {
      await client.closeDocument(fileUri);
      this.openDocuments.delete(fileUri);
      this.documentContents.delete(fileUri);
    } catch (error) {
      // Don't throw on close errors, just log
      console.warn(`Failed to close document ${fileUri}:`, error);
    }
  }

  private normalizeFileUri(filePath: string): string {
    return `file://${path.resolve(filePath)}`;
  }

  // Batch operations for multiple documents
  async withDocuments<T>(
    client: LSPClient,
    filePaths: string[],
    operation: (fileUris: string[]) => Promise<T>
  ): Promise<T> {
    const fileUris = filePaths.map(fp => this.normalizeFileUri(fp));
    const newlyOpened: string[] = [];

    try {
      // Open all documents that aren't already open
      for (let i = 0; i < filePaths.length; i++) {
        const filePath = filePaths[i];
        const fileUri = fileUris[i];
        
        if (!this.openDocuments.has(fileUri)) {
          await this.openDocument(client, filePath, fileUri);
          newlyOpened.push(fileUri);
        }
      }

      // Execute the operation
      const result = await operation(fileUris);
      return result;

    } catch (error) {
      throw handleLSPError(error, 'unknown', 'batch_document_operation');
    } finally {
      // Close only the documents we opened
      for (const fileUri of newlyOpened) {
        try {
          await this.closeDocument(client, fileUri);
        } catch (error) {
          console.warn(`Failed to close document ${fileUri}:`, error);
        }
      }
    }
  }

  // Cleanup all open documents
  async closeAllDocuments(client: LSPClient): Promise<void> {
    const openUris = Array.from(this.openDocuments);
    
    for (const fileUri of openUris) {
      try {
        await this.closeDocument(client, fileUri);
      } catch (error) {
        console.warn(`Failed to close document ${fileUri}:`, error);
      }
    }
  }

  // Utility methods
  isDocumentOpen(filePath: string): boolean {
    const fileUri = this.normalizeFileUri(filePath);
    return this.openDocuments.has(fileUri);
  }

  getOpenDocumentCount(): number {
    return this.openDocuments.size;
  }

  getOpenDocuments(): string[] {
    return Array.from(this.openDocuments);
  }

  // Performance monitoring
  getDocumentMetrics() {
    return {
      openDocuments: this.openDocuments.size,
      totalContentSize: Array.from(this.documentContents.values())
        .reduce((total, content) => total + content.length, 0),
      averageDocumentSize: this.documentContents.size > 0 
        ? Array.from(this.documentContents.values())
            .reduce((total, content) => total + content.length, 0) / this.documentContents.size
        : 0
    };
  }
}

// Singleton instance for global document lifecycle management
export const documentLifecycle = new DocumentLifecycleManager();
