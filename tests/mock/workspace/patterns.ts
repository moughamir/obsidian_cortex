// TypeScript design patterns and utilities
import { EventEmitter } from "events";

/**
 * Generic interface for data repositories
 */
interface Repository<T> {
  findById(id: string): Promise<T | null>;
  findAll(): Promise<T[]>;
  save(entity: T): Promise<T>;
  delete(id: string): Promise<boolean>;
}

/**
 * User entity interface
 */
interface User {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Generic repository implementation
 */
class InMemoryRepository<T extends { id: string }> implements Repository<T> {
  private data: Map<string, T> = new Map();

  async findById(id: string): Promise<T | null> {
    return this.data.get(id) || null;
  }

  async findAll(): Promise<T[]> {
    return Array.from(this.data.values());
  }

  async save(entity: T): Promise<T> {
    this.data.set(entity.id, entity);
    return entity;
  }

  async delete(id: string): Promise<boolean> {
    return this.data.delete(id);
  }

  getSize(): number {
    return this.data.size;
  }
}

/**
 * Observer pattern implementation
 */
class Observable<T> extends EventEmitter {
  private _value: T;

  constructor(initialValue: T) {
    super();
    this._value = initialValue;
  }

  get value(): T {
    return this._value;
  }

  set value(newValue: T) {
    const oldValue = this._value;
    this._value = newValue;
    this.emit("change", newValue, oldValue);
  }

  subscribe(callback: (newValue: T, oldValue: T) => void): () => void {
    this.on("change", callback);
    return () => this.off("change", callback);
  }
}

/**
 * Singleton pattern implementation
 */
class ConfigManager {
  private static instance: ConfigManager;
  private config: Record<string, any> = {};

  private constructor() {}

  static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  set(key: string, value: any): void {
    this.config[key] = value;
  }

  get(key: string): any {
    return this.config[key];
  }

  getAll(): Record<string, any> {
    return { ...this.config };
  }
}

/**
 * Factory pattern for creating different types of loggers
 */
abstract class Logger {
  abstract log(message: string): void;
  abstract error(message: string): void;
}

class ConsoleLogger extends Logger {
  log(message: string): void {
    console.log(`[LOG] ${new Date().toISOString()}: ${message}`);
  }

  error(message: string): void {
    console.error(`[ERROR] ${new Date().toISOString()}: ${message}`);
  }
}

class FileLogger extends Logger {
  constructor(private filename: string) {
    super();
  }

  log(message: string): void {
    // Simulate file logging
    console.log(`[FILE:${this.filename}] ${message}`);
  }

  error(message: string): void {
    // Simulate file error logging
    console.error(`[FILE:${this.filename}] ERROR: ${message}`);
  }
}

class LoggerFactory {
  static createLogger(type: "console" | "file", filename?: string): Logger {
    switch (type) {
      case "console":
        return new ConsoleLogger();
      case "file":
        if (!filename) {
          throw new Error("Filename is required for file logger");
        }
        return new FileLogger(filename);
      default:
        throw new Error(`Unknown logger type: ${type}`);
    }
  }
}

/**
 * Decorator pattern for adding functionality
 */
interface Component {
  operation(): string;
}

class ConcreteComponent implements Component {
  operation(): string {
    return "ConcreteComponent";
  }
}

abstract class ComponentDecorator implements Component {
  protected component: Component;

  constructor(component: Component) {
    this.component = component;
  }

  operation(): string {
    return this.component.operation();
  }
}

class ConcreteDecoratorA extends ComponentDecorator {
  operation(): string {
    return `ConcreteDecoratorA(${super.operation()})`;
  }
}

class ConcreteDecoratorB extends ComponentDecorator {
  operation(): string {
    return `ConcreteDecoratorB(${super.operation()})`;
  }
}

/**
 * Async utility functions with error handling
 */
class AsyncUtils {
  static async retry<T>(
    fn: () => Promise<T>,
    maxAttempts: number = 3,
    delay: number = 1000
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;

        if (attempt === maxAttempts) {
          throw lastError;
        }

        await this.sleep(delay * attempt);
      }
    }

    throw lastError!;
  }

  static sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  static async timeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Operation timed out")), timeoutMs);
    });

    return Promise.race([promise, timeoutPromise]);
  }
}

export {
  Repository,
  InMemoryRepository,
  User,
  Observable,
  ConfigManager,
  Logger,
  ConsoleLogger,
  FileLogger,
  LoggerFactory,
  Component,
  ConcreteComponent,
  ComponentDecorator,
  ConcreteDecoratorA,
  ConcreteDecoratorB,
  AsyncUtils,
};
