// ============================================================================
// Thread Pool Manager - Multi-threading support with SOLID Principles
// ============================================================================

import { Worker, isMainThread, parentPort, workerData } from "worker_threads";
import * as path from "path";
import * as os from "os";
import { WorkerTask, ThreadPoolOptions, WorkerResult } from "./core_types";
import { BaseManager, ManagerConfig } from "./abstractions/base_manager";
import { ErrorHandler, ErrorType } from "./utils/error_handler";
import { DEFAULT_CONFIG } from "./utils/constants";

export interface ThreadPoolManagerConfig extends ManagerConfig {
  maxWorkers?: number;
  maxQueueSize?: number;
  workerTimeout?: number;
  enableMetrics?: boolean;
}

export class ThreadPoolManager extends BaseManager<WorkerResult> {
  private workers: Map<number, Worker> = new Map();
  private availableWorkers: Set<number> = new Set();
  private busyWorkers: Set<number> = new Set();
  private taskQueue: WorkerTask[] = [];
  private pendingTasks: Map<
    string,
    {
      resolve: (result: any) => void;
      reject: (error: Error) => void;
      startTime: number;
    }
  > = new Map();

  private maxWorkers: number;
  private maxQueueSize: number;
  private workerTimeout: number;
  private enableMetrics: boolean;
  private isShuttingDown: boolean = false;

  // Metrics
  private metrics = {
    tasksCompleted: 0,
    tasksErrored: 0,
    totalExecutionTime: 0,
    averageExecutionTime: 0,
    queueLength: 0,
    activeWorkers: 0,
  };

  constructor(options: ThreadPoolOptions = {}) {
    const config: ThreadPoolManagerConfig = {
      enableCaching: false, // Thread pool doesn't need caching
      enableLogging: true,
      maxWorkers: options.maxWorkers || Math.max(2, os.cpus().length - 1),
      maxQueueSize: options.maxQueueSize || DEFAULT_CONFIG.THREAD_POOL_MAX_QUEUE_SIZE,
      workerTimeout: options.workerTimeout || DEFAULT_CONFIG.THREAD_POOL_WORKER_TIMEOUT,
      enableMetrics: options.enableMetrics ?? true,
      ...options
    };

    super(config);

    this.maxWorkers = config.maxWorkers!;
    this.maxQueueSize = config.maxQueueSize!;
    this.workerTimeout = config.workerTimeout!;
    this.enableMetrics = config.enableMetrics!;
  }

  // Template method implementation - SOLID Open/Closed Principle
  protected async doInitialize(): Promise<void> {
    try {
      this.initializeWorkers();
      this.log(`ThreadPoolManager initialized with ${this.maxWorkers} workers`);
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, {
        operation: 'initialize_thread_pool',
        additionalInfo: { maxWorkers: this.maxWorkers }
      });
      throw error;
    }
  }

  private initializeWorkers(): void {
    const workerScript = path.join(__dirname, "workers", "worker.js");

    for (let i = 0; i < this.maxWorkers; i++) {
      this.createWorker(i);
    }
  }

  private createWorker(workerId: number): void {
    try {
      const worker = new Worker(path.join(__dirname, "workers", "worker.js"), {
        workerData: { workerId },
      });

      worker.on("message", (result: WorkerResult) => {
        this.handleWorkerResult(workerId, result);
      });

      worker.on("error", (error) => {
        ErrorHandler.getInstance().handleError(error, {
          operation: 'worker_error',
          workerId,
          additionalInfo: { workerId }
        });
        this.handleWorkerError(workerId, error);
      });

      worker.on("exit", (code) => {
        if (code !== 0 && !this.isShuttingDown) {
          this.log(`Worker ${workerId} exited with code ${code}, restarting...`);
          this.restartWorker(workerId);
        }
      });

      this.workers.set(workerId, worker);
      this.availableWorkers.add(workerId);

      this.log(`Worker ${workerId} created and ready`);
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, {
        operation: 'create_worker',
        workerId,
        additionalInfo: { workerId }
      });
    }
  }

  private restartWorker(workerId: number): void {
    // Clean up the old worker
    const oldWorker = this.workers.get(workerId);
    if (oldWorker) {
      oldWorker.terminate();
      this.workers.delete(workerId);
    }

    this.availableWorkers.delete(workerId);
    this.busyWorkers.delete(workerId);

    // Create a new worker
    setTimeout(() => {
      if (!this.isShuttingDown) {
        this.createWorker(workerId);
      }
    }, 1000);
  }

  private handleWorkerResult(workerId: number, result: WorkerResult): void {
    // Move worker back to available pool
    this.busyWorkers.delete(workerId);
    this.availableWorkers.add(workerId);

    // Update metrics
    if (this.enableMetrics) {
      if (result.success) {
        this.metrics.tasksCompleted++;
        this.metrics.totalExecutionTime += result.executionTime;
        this.metrics.averageExecutionTime =
          this.metrics.totalExecutionTime / this.metrics.tasksCompleted;
      } else {
        this.metrics.tasksErrored++;
      }
      this.metrics.activeWorkers = this.busyWorkers.size;
    }

    // Resolve the pending task
    const pendingTask = this.pendingTasks.get(result.taskId);
    if (pendingTask) {
      this.pendingTasks.delete(result.taskId);

      if (result.success) {
        pendingTask.resolve(result.result);
      } else {
        pendingTask.reject(new Error(result.error || "Worker task failed"));
      }
    }

    // Process next task in queue
    this.processNextTask();

    this.emit("taskCompleted", result);
  }

  private handleWorkerError(workerId: number, error: Error): void {
    console.error(`Worker ${workerId} encountered error:`, error);

    // Find and reject any pending tasks for this worker
    for (const [taskId, pendingTask] of this.pendingTasks.entries()) {
      // This is a simplified approach - in a real implementation,
      // you'd track which worker is handling which task
      pendingTask.reject(error);
      this.pendingTasks.delete(taskId);
    }

    this.restartWorker(workerId);
  }

  public async executeTask(task: WorkerTask): Promise<any> {
    return new Promise((resolve, reject) => {
      if (this.isShuttingDown) {
        reject(new Error("Thread pool is shutting down"));
        return;
      }

      if (this.taskQueue.length >= this.maxQueueSize) {
        reject(new Error("Task queue is full"));
        return;
      }

      // Add task to pending tasks
      this.pendingTasks.set(task.id, {
        resolve,
        reject,
        startTime: Date.now(),
      });

      // Add task to queue
      this.taskQueue.push(task);
      this.metrics.queueLength = this.taskQueue.length;

      // Try to process immediately
      this.processNextTask();

      // Set timeout for task
      setTimeout(() => {
        if (this.pendingTasks.has(task.id)) {
          this.pendingTasks.delete(task.id);
          reject(
            new Error(`Task ${task.id} timed out after ${this.workerTimeout}ms`)
          );
        }
      }, this.workerTimeout);
    });
  }

  private processNextTask(): void {
    if (this.taskQueue.length === 0 || this.availableWorkers.size === 0) {
      return;
    }

    // Sort tasks by priority (higher priority first)
    this.taskQueue.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    const task = this.taskQueue.shift()!;
    const workerIdIterator = this.availableWorkers.values().next();
    
    if (workerIdIterator.done) {
      return; // No available workers
    }
    
    const workerId: number = workerIdIterator.value;

    // Move worker to busy pool
    this.availableWorkers.delete(workerId);
    this.busyWorkers.add(workerId);

    // Send task to worker
    const worker = this.workers.get(workerId);
    if (worker) {
      worker.postMessage(task);
      this.metrics.queueLength = this.taskQueue.length;
      this.metrics.activeWorkers = this.busyWorkers.size;
    }
  }

  public async executeParallel<T>(tasks: WorkerTask[]): Promise<T[]> {
    const promises = tasks.map((task) => this.executeTask(task));
    return Promise.all(promises);
  }

  public async executeConcurrent<T>(
    tasks: WorkerTask[],
    concurrencyLimit?: number
  ): Promise<T[]> {
    const limit = concurrencyLimit || this.maxWorkers;
    const results: T[] = [];

    for (let i = 0; i < tasks.length; i += limit) {
      const batch = tasks.slice(i, i + limit);
      const batchResults = await this.executeParallel<T>(batch);
      results.push(...batchResults);
    }

    return results;
  }

  public getMetrics() {
    return {
      ...this.metrics,
      queueLength: this.taskQueue.length,
      activeWorkers: this.busyWorkers.size,
      availableWorkers: this.availableWorkers.size,
      totalWorkers: this.workers.size,
    };
  }

  public getStatus() {
    return {
      isShuttingDown: this.isShuttingDown,
      workers: {
        total: this.workers.size,
        available: this.availableWorkers.size,
        busy: this.busyWorkers.size,
      },
      queue: {
        length: this.taskQueue.length,
        maxSize: this.maxQueueSize,
      },
      metrics: this.getMetrics(),
    };
  }

  public async shutdown(): Promise<void> {
    this.log("Shutting down thread pool...");
    this.isShuttingDown = true;

    try {
      // Wait for all pending tasks to complete or timeout
      const shutdownTimeout = DEFAULT_CONFIG.SHUTDOWN_TIMEOUT;
      const startTime = Date.now();

      while (
        this.pendingTasks.size > 0 &&
        Date.now() - startTime < shutdownTimeout
      ) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      // Terminate all workers
      const terminationPromises = Array.from(this.workers.values()).map(
        (worker) => worker.terminate()
      );

      await Promise.all(terminationPromises);

      this.workers.clear();
      this.availableWorkers.clear();
      this.busyWorkers.clear();
      this.taskQueue.length = 0;
      this.pendingTasks.clear();

      this.log("Thread pool shutdown complete");
    } catch (error) {
      ErrorHandler.getInstance().handleError(error, {
        operation: 'thread_pool_shutdown',
        additionalInfo: { 
          pendingTasks: this.pendingTasks.size,
          totalWorkers: this.workers.size 
        }
      });
      throw error;
    }
  }
}

// Singleton instance
let threadPoolInstance: ThreadPoolManager | null = null;

export function getThreadPool(options?: ThreadPoolOptions): ThreadPoolManager {
  if (!threadPoolInstance) {
    threadPoolInstance = new ThreadPoolManager(options);
  }
  return threadPoolInstance;
}

export async function shutdownThreadPool(): Promise<void> {
  if (threadPoolInstance) {
    await threadPoolInstance.shutdown();
    threadPoolInstance = null;
  }
}
