import { spawn } from 'node:child_process';
import os from 'node:os';
import type { GameModeId } from '../src/data/gameModesRegistry';
import { universalGameModeRegistry } from '../src/ai/gameRulesAdapter';
import {
  BASELINE_STRATEGY_CONFIG,
  UNIVERSAL_STRATEGIC_V1_CONFIG,
} from '../src/ai/strategyConfig';
import {
  aggregateSimulationResults,
  buildBatchMatchConfigs,
  runHeadlessMatch,
} from '../src/simulation/headlessEngine';
import { runAutomatedRuleTests } from '../src/simulation/ruleTests';
import type { SimulationMatchResult } from '../src/simulation/simulationTypes';

async function runSingleModeWorkerProcess(
  modeId: GameModeId,
  matchesPerMode: number,
  maxTurns: number,
  baseSeed: number
): Promise<SimulationMatchResult[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        '--import',
        'tsx',
        'scripts/validatePhase1.ts',
        `--worker-mode=${modeId}`,
        `--matches=${matchesPerMode}`,
        `--maxTurns=${maxTurns}`,
        `--baseSeed=${baseSeed}`,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    child.stdout.on('data', (d: Buffer) => stdoutChunks.push(d));
    child.stderr.on('data', (d: Buffer) => stderrChunks.push(d));

    child.on('close', (code) => {
      if (code !== 0) {
        reject(
          new Error(
            `Worker for ${modeId} exited with code ${code}: ${Buffer.concat(stderrChunks).toString('utf8')}`
          )
        );
        return;
      }
      const raw = Buffer.concat(stdoutChunks).toString('utf8');
      const marker = '__WORKER_JSON_START__';
      const idx = raw.indexOf(marker);
      if (idx === -1) {
        reject(new Error(`Worker for ${modeId} returned unexpected output.`));
        return;
      }
      try {
        const parsed = JSON.parse(raw.slice(idx + marker.length)) as SimulationMatchResult[];
        resolve(parsed);
      } catch (e) {
        reject(e);
      }
    });
  });
}

async function main() {
  const args = process.argv.slice(2);
  const workerModeArg = args.find((a) => a.startsWith('--worker-mode='));
  const matchesArg = args.find((a) => a.startsWith('--matches='));
  const maxTurnsArg = args.find((a) => a.startsWith('--maxTurns='));
  const baseSeedArg = args.find((a) => a.startsWith('--baseSeed='));

  const matchesPerMode = matchesArg ? Math.max(1, Number(matchesArg.split('=')[1])) : 100;
  const maxTurns = maxTurnsArg ? Math.max(10, Number(maxTurnsArg.split('=')[1])) : 90;
  const baseSeed = baseSeedArg ? Number(baseSeedArg.split('=')[1]) : 20261215;

  // Sub-process worker mode: simulate one game mode and emit JSON results
  if (workerModeArg) {
    const modeId = workerModeArg.split('=')[1] as GameModeId;
    const jobs = buildBatchMatchConfigs({
      modeIds: [modeId],
      matchesPerMode,
      baseSeed,
      playerCount: 4,
      strategies: [
        UNIVERSAL_STRATEGIC_V1_CONFIG,
        BASELINE_STRATEGY_CONFIG,
        UNIVERSAL_STRATEGIC_V1_CONFIG,
        BASELINE_STRATEGY_CONFIG,
      ],
      alternateSeatOrder: true,
      maxTurns,
      enableStrictAudit: true,
    });
    const results = jobs.map((j) => {
      const res = runHeadlessMatch(j);
      // Strip large logs in IPC except first few failures (keep compact summary)
      if (res.failureActionLog && res.failureActionLog.length > 40) {
        res.failureActionLog = res.failureActionLog.slice(-40);
      }
      return res;
    });
    process.stdout.write(`__WORKER_JSON_START__${JSON.stringify(results)}`);
    return;
  }

  console.log('=== PHASE 1: AUTOMATED RULE TESTS (ALL REGISTERED MODES) ===');
  const ruleReport = runAutomatedRuleTests();

  for (const r of ruleReport.results) {
    console.log(`[${r.passed ? 'PASS' : 'FAIL'}] ${r.name} — ${r.details}`);
  }
  console.log(
    `Rule Tests Summary: ${ruleReport.passedTests}/${ruleReport.totalTests} passed (${ruleReport.failedTests} failed).`
  );

  if (ruleReport.auditFindings.length > 0) {
    console.log('\n--- Rule & Catalog Audit Findings ---');
    for (const f of ruleReport.auditFindings) {
      console.log(`[${f.severity}] (${f.modeId}) ${f.code}: ${f.message}`);
    }
  }

  if (ruleReport.failedTests > 0) {
    console.error('\nAborting batch simulation because automated rule tests failed.');
    process.exit(1);
  }

  const allModeIds = universalGameModeRegistry.getAllModeIds();
  const cpuCount = Math.max(2, Math.min(allModeIds.length, os.cpus().length));
  console.log(
    `\n=== PHASE 1: HEADLESS BENCHMARK (${matchesPerMode} matches/mode × ${allModeIds.length} modes = ${
      matchesPerMode * allModeIds.length
    } matches | concurrency=${cpuCount}) ===`
  );
  console.log(
    'Matchup: 2x Universal Strategic Bot v1 vs 2x Legacy Baseline Bot (alternating seat order, independent deterministic seeds)'
  );

  const startedAtIso = new Date().toISOString();
  const wallStart = performance.now();

  const allResults: SimulationMatchResult[] = [];
  const queue = allModeIds.map((modeId, idx) => ({
    modeId,
    seedBase: baseSeed + idx * 100000,
  }));

  let completedModes = 0;
  const runNext = async (): Promise<void> => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      const modeRes = await runSingleModeWorkerProcess(
        item.modeId,
        matchesPerMode,
        maxTurns,
        item.seedBase
      );
      allResults.push(...modeRes);
      completedModes += 1;
      console.log(
        `  Completed mode ${completedModes}/${allModeIds.length}: ${item.modeId} (${modeRes.length} matches)`
      );
    }
  };

  await Promise.all(Array.from({ length: cpuCount }, () => runNext()));

  // Preserve canonical registry order in report
  const orderMap = new Map(allModeIds.map((id, i) => [id, i]));
  allResults.sort((a, b) => (orderMap.get(a.modeId) ?? 0) - (orderMap.get(b.modeId) ?? 0));

  const report = aggregateSimulationResults(
    allResults,
    startedAtIso,
    performance.now() - wallStart
  );

  console.log('\n=== GLOBAL SIMULATION SUMMARY ===');
  console.log(
    JSON.stringify(
      {
        totalMatches: report.totalMatches,
        completedMatches: report.completedMatches,
        stalledMatches: report.stalledMatches,
        errorMatches: report.errorMatches,
        totalTurnsSimulated: report.totalTurnsSimulated,
        totalDurationMs: report.totalDurationMs,
        matchesPerSecond: report.matchesPerSecond,
        turnsPerSecond: report.turnsPerSecond,
        totalViolations: report.totalViolations,
      },
      null,
      2
    )
  );

  console.log('\n=== PER-MODE BOT PERFORMANCE ===');
  for (const m of report.modeSummaries) {
    const strat = m.strategyStats[UNIVERSAL_STRATEGIC_V1_CONFIG.id];
    const base = m.strategyStats[BASELINE_STRATEGY_CONFIG.id];
    console.log(
      `\n[${m.modeTitle}] (${m.league}) | Done=${m.completedMatches}/${m.totalMatches}, Stalled=${m.stalledMatches}, Err=${m.errorMatches}, EmptyDeck=${m.emptyDeckMatches} | AvgTurns=${m.avgTurns} (max ${m.maxTurnsObserved}) | Speed=${m.matchesPerSecond} m/s | Violations=${m.totalViolations}`
    );
    if (strat) {
      console.log(
        `  Strategic v1 : WinRate=${strat.winRate}% (${strat.wins}W) | AvgPts=${strat.avgFinalPoints} (raw ${strat.avgRawSquadPoints}) | ObjPass=${strat.objectiveCompletionRate}% | Trades=${strat.avgLegendTrades} | Powers=${strat.avgPowerCardsUsed} | MissedWins=${strat.totalMissedImmediateWins} | Illegal=${strat.totalIllegalActions} | ByCond=${JSON.stringify(strat.winsByCondition)}`
      );
    }
    if (base) {
      console.log(
        `  Baseline  v1 : WinRate=${base.winRate}% (${base.wins}W) | AvgPts=${base.avgFinalPoints} (raw ${base.avgRawSquadPoints}) | ObjPass=${base.objectiveCompletionRate}% | Trades=${base.avgLegendTrades} | Powers=${base.avgPowerCardsUsed} | MissedWins=${base.totalMissedImmediateWins} | Illegal=${base.totalIllegalActions} | ByCond=${JSON.stringify(base.winsByCondition)}`
      );
    }
    if (m.totalViolations > 0) {
      console.log(`  ViolationsByCode: ${JSON.stringify(m.violationsByCode)}`);
    }
  }

  if (report.sampleFailedMatches.length > 0) {
    console.log('\n=== SAMPLE FAILED / STALLED / VIOLATION MATCHES ===');
    for (const fm of report.sampleFailedMatches.slice(0, 6)) {
      console.log(
        `  Mode=${fm.modeId} Seed=${fm.seed} Status=${fm.status} Turns=${fm.totalTurns} Violations=${fm.ruleViolations.length} Errors=${fm.errors.join('; ')}`
      );
      if (fm.ruleViolations.length > 0) {
        console.log(`    First violation: ${JSON.stringify(fm.ruleViolations[0])}`);
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
