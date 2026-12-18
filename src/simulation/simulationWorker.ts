/// <reference lib="webworker" />

import { runHeadlessMatch } from './headlessEngine';
import type { SimulationMatchConfig, SimulationMatchResult } from './simulationTypes';

export interface WorkerBatchRequest {
  jobId: string;
  matches: SimulationMatchConfig[];
}

export type WorkerBatchMessage =
  | {
      type: 'PROGRESS';
      jobId: string;
      completedInChunk: number;
      totalInChunk: number;
    }
  | {
      type: 'RESULT';
      jobId: string;
      results: SimulationMatchResult[];
    }
  | {
      type: 'ERROR';
      jobId: string;
      error: string;
    };

const ctx: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (event: MessageEvent<WorkerBatchRequest>) => {
  const { jobId, matches } = event.data;
  try {
    const results: SimulationMatchResult[] = [];
    for (let i = 0; i < matches.length; i++) {
      results.push(runHeadlessMatch(matches[i]));
      if ((i + 1) % 5 === 0 || i + 1 === matches.length) {
        const progressMsg: WorkerBatchMessage = {
          type: 'PROGRESS',
          jobId,
          completedInChunk: i + 1,
          totalInChunk: matches.length,
        };
        ctx.postMessage(progressMsg);
      }
    }

    const doneMsg: WorkerBatchMessage = {
      type: 'RESULT',
      jobId,
      results,
    };
    ctx.postMessage(doneMsg);
  } catch (err) {
    const errMsg: WorkerBatchMessage = {
      type: 'ERROR',
      jobId,
      error: err instanceof Error ? err.message : String(err),
    };
    ctx.postMessage(errMsg);
  }
};
