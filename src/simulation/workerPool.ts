import {
  aggregateSimulationResults,
  buildBatchMatchConfigs,
  runHeadlessMatch,
} from './headlessEngine';
import type {
  BatchSimulationConfig,
  BatchSimulationReport,
  SimulationMatchConfig,
  SimulationMatchResult,
} from './simulationTypes';
import type { WorkerBatchMessage, WorkerBatchRequest } from './simulationWorker';

export interface ParallelRunOptions {
  onProgress?: (completed: number, total: number) => void;
  signal?: AbortSignal;
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function canUseWebWorkers(): boolean {
  return typeof Worker !== 'undefined' && typeof window !== 'undefined';
}

function getDefaultConcurrency(): number {
  if (typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number') {
    return Math.max(2, Math.min(8, navigator.hardwareConcurrency - 1));
  }
  return 4;
}

/**
 * Parallel Simulation Runner using Web Workers in browser environments,
 * with automatic chunked local fallback in headless Node.js / non-Worker environments.
 */
export async function runParallelSimulationBatch(
  config: BatchSimulationConfig,
  options?: ParallelRunOptions
): Promise<BatchSimulationReport> {
  const startedAtIso = new Date().toISOString();
  const startWall = nowMs();
  const jobs = buildBatchMatchConfigs(config);
  const total = jobs.length;

  if (total === 0) {
    return aggregateSimulationResults([], startedAtIso, 0);
  }

  // Fallback for Node.js CLI or environments without Web Workers
  if (!canUseWebWorkers() || (config.concurrency ?? 2) <= 1 || total < 4) {
    const results: SimulationMatchResult[] = [];
    for (let i = 0; i < total; i++) {
      if (options?.signal?.aborted) {
        throw new Error('Simulation batch aborted.');
      }
      results.push(runHeadlessMatch(jobs[i]));
      if (options?.onProgress && ((i + 1) % 5 === 0 || i + 1 === total)) {
        options.onProgress(i + 1, total);
      }
    }
    return aggregateSimulationResults(results, startedAtIso, nowMs() - startWall);
  }

  const workerCount = Math.min(
    total,
    Math.max(1, config.concurrency ?? getDefaultConcurrency())
  );

  // Split jobs evenly across workers
  const chunks: SimulationMatchConfig[][] = Array.from({ length: workerCount }, () => []);
  for (let i = 0; i < jobs.length; i++) {
    chunks[i % workerCount].push(jobs[i]);
  }

  const progressByWorker = new Array<number>(workerCount).fill(0);
  const workers: Worker[] = [];

  const cleanupWorkers = () => {
    for (const w of workers) {
      try {
        w.terminate();
      } catch {
        // ignore termination cleanup errors
      }
    }
    workers.length = 0;
  };

  if (options?.signal) {
    options.signal.addEventListener('abort', cleanupWorkers, { once: true });
  }

  try {
    const chunkPromises = chunks.map((chunk, idx) => {
      return new Promise<SimulationMatchResult[]>((resolve, reject) => {
        const worker = new Worker(new URL('./simulationWorker.ts', import.meta.url), {
          type: 'module',
        });
        workers.push(worker);
        const jobId = `worker-${idx}-${Date.now()}`;

        worker.onmessage = (event: MessageEvent<WorkerBatchMessage>) => {
          const msg = event.data;
          if (msg.jobId !== jobId) return;

          if (msg.type === 'PROGRESS') {
            progressByWorker[idx] = msg.completedInChunk;
            if (options?.onProgress) {
              const sum = progressByWorker.reduce((a, b) => a + b, 0);
              options.onProgress(sum, total);
            }
          } else if (msg.type === 'RESULT') {
            worker.terminate();
            resolve(msg.results);
          } else if (msg.type === 'ERROR') {
            worker.terminate();
            reject(new Error(msg.error));
          }
        };

        worker.onerror = (err) => {
          worker.terminate();
          reject(new Error(err.message || 'Simulation Web Worker failed.'));
        };

        const req: WorkerBatchRequest = { jobId, matches: chunk };
        worker.postMessage(req);
      });
    });

    const chunkResults = await Promise.all(chunkPromises);
    const flatResults = chunkResults.flat();
    return aggregateSimulationResults(flatResults, startedAtIso, nowMs() - startWall);
  } finally {
    cleanupWorkers();
  }
}
