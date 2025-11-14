"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AsyncUtils = exports.ConcreteDecoratorB = exports.ConcreteDecoratorA = exports.ComponentDecorator = exports.ConcreteComponent = exports.LoggerFactory = exports.FileLogger = exports.ConsoleLogger = exports.Logger = exports.ConfigManager = exports.Observable = exports.InMemoryRepository = void 0;
// TypeScript design patterns and utilities
const events_1 = require("events");
/**
 * Generic repository implementation
 */
class InMemoryRepository {
    data = new Map();
    async findById(id) {
        return this.data.get(id) || null;
    }
    async findAll() {
        return Array.from(this.data.values());
    }
    async save(entity) {
        this.data.set(entity.id, entity);
        return entity;
    }
    async delete(id) {
        return this.data.delete(id);
    }
    getSize() {
        return this.data.size;
    }
}
exports.InMemoryRepository = InMemoryRepository;
/**
 * Observer pattern implementation
 */
class Observable extends events_1.EventEmitter {
    _value;
    constructor(initialValue) {
        super();
        this._value = initialValue;
    }
    get value() {
        return this._value;
    }
    set value(newValue) {
        const oldValue = this._value;
        this._value = newValue;
        this.emit("change", newValue, oldValue);
    }
    subscribe(callback) {
        this.on("change", callback);
        return () => this.off("change", callback);
    }
}
exports.Observable = Observable;
/**
 * Singleton pattern implementation
 */
class ConfigManager {
    static instance;
    config = {};
    constructor() { }
    static getInstance() {
        if (!ConfigManager.instance) {
            ConfigManager.instance = new ConfigManager();
        }
        return ConfigManager.instance;
    }
    set(key, value) {
        this.config[key] = value;
    }
    get(key) {
        return this.config[key];
    }
    getAll() {
        return { ...this.config };
    }
}
exports.ConfigManager = ConfigManager;
/**
 * Factory pattern for creating different types of loggers
 */
class Logger {
}
exports.Logger = Logger;
class ConsoleLogger extends Logger {
    log(message) {
        console.log(`[LOG] ${new Date().toISOString()}: ${message}`);
    }
    error(message) {
        console.error(`[ERROR] ${new Date().toISOString()}: ${message}`);
    }
}
exports.ConsoleLogger = ConsoleLogger;
class FileLogger extends Logger {
    filename;
    constructor(filename) {
        super();
        this.filename = filename;
    }
    log(message) {
        // Simulate file logging
        console.log(`[FILE:${this.filename}] ${message}`);
    }
    error(message) {
        // Simulate file error logging
        console.error(`[FILE:${this.filename}] ERROR: ${message}`);
    }
}
exports.FileLogger = FileLogger;
class LoggerFactory {
    static createLogger(type, filename) {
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
exports.LoggerFactory = LoggerFactory;
class ConcreteComponent {
    operation() {
        return "ConcreteComponent";
    }
}
exports.ConcreteComponent = ConcreteComponent;
class ComponentDecorator {
    component;
    constructor(component) {
        this.component = component;
    }
    operation() {
        return this.component.operation();
    }
}
exports.ComponentDecorator = ComponentDecorator;
class ConcreteDecoratorA extends ComponentDecorator {
    operation() {
        return `ConcreteDecoratorA(${super.operation()})`;
    }
}
exports.ConcreteDecoratorA = ConcreteDecoratorA;
class ConcreteDecoratorB extends ComponentDecorator {
    operation() {
        return `ConcreteDecoratorB(${super.operation()})`;
    }
}
exports.ConcreteDecoratorB = ConcreteDecoratorB;
/**
 * Async utility functions with error handling
 */
class AsyncUtils {
    static async retry(fn, maxAttempts = 3, delay = 1000) {
        let lastError;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                return await fn();
            }
            catch (error) {
                lastError = error;
                if (attempt === maxAttempts) {
                    throw lastError;
                }
                await this.sleep(delay * attempt);
            }
        }
        throw lastError;
    }
    static sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
    static async timeout(promise, timeoutMs) {
        const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error("Operation timed out")), timeoutMs);
        });
        return Promise.race([promise, timeoutPromise]);
    }
}
exports.AsyncUtils = AsyncUtils;
