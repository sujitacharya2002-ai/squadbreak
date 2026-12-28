import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Sliders,
  Users,
} from 'lucide-react';
import type { LeagueName, PlayerCard } from '../data/gddData';
import { GAME_MODES_REGISTRY, type GameModeDefinition, type GameModeId } from '../data/gameModesRegistry';
import { POWER_CARDS_REGISTRY, type PowerCardId } from '../data/powerCardsRegistry';
import {
  getHotTeammateGroupLabel,
  getPlayerAge,
  getPlayerContinent,
  getSinglePlayerCardBasePoints,
  isPlayerUnder23,
  isSpecialPlayerTeammate,
  isVerifiedEuroWinner,
  isVerifiedUclWinner,
  isVerifiedWorldCupWinner,
  VERIFIED_HISTORICAL_CLUBS,
} from '../data/playerMetadata';
import {
  getActiveTestingConfig,
  getTemporaryMatchOverrides,
  loadModeAnalytics,
  resetAllModeAnalytics,
  resetAllTestingOverrides,
  updateTestingConfig,
  updateTemporaryMatchOverrides,
} from '../config/testingConfig';
import type { SinglePlayerSquadScore } from '../engine/matchEngine';
import type { MatchPowerState } from '../engine/powerCardEngine';
import { Button, Modal, Panel, SearchBar, Tabs, type TabItem } from './ui';

interface DeveloperTestingPanelProps {
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard: PlayerCard | null;
  pitchCards: PlayerCard[];
  youScore: SinglePlayerSquadScore;
  powerState: MatchPowerState;
  onSwitchMode: (modeId: GameModeId) => void;
  onRestartMatch: () => void;
  onRefreshState: () => void;
  onClose: () => void;
}

type DevTab = 'MATCH' | 'PLAYERS' | 'OVERRIDES' | 'ANALYTICS';

const DEV_TABS: readonly TabItem<DevTab>[] = [
  { id: 'MATCH', label: 'Objectives, Powers & Victory', icon: <Sliders className="w-3.5 h-3.5" /> },
  { id: 'PLAYERS', label: 'Player Metadata Inspector', icon: <Users className="w-3.5 h-3.5" /> },
  { id: 'OVERRIDES', label: 'Mode Switcher & Temp Overrides', icon: <FlaskConical className="w-3.5 h-3.5" /> },
  { id: 'ANALYTICS', label: 'Mode Analytics Telemetry', icon: <BarChart3 className="w-3.5 h-3.5" /> },
];

export const DeveloperTestingPanel: React.FC<DeveloperTestingPanelProps> = ({
  mode,
  specialCard,
  pitchCards,
  youScore,
  powerState,
  onSwitchMode,
  onRestartMatch,
  onRefreshState,
  onClose,
}) => {
  const [tab, setTab] = useState<DevTab>('MATCH');
  const [searchQuery, setSearchQuery] = useState('');
  const [tick, setTick] = useState(0);

  const cfg = getActiveTestingConfig();
  const overrides = getTemporaryMatchOverrides();
  const analytics = useMemo(() => loadModeAnalytics(), [tick]);

  if (!cfg.testingMode) return null;

  const bump = () => {
    setTick((t) => t + 1);
    onRefreshState();
  };

  const filteredPitch = pitchCards.filter(
    (p) =>
      !searchQuery.trim() ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.club.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.nationality.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <Modal
      ariaLabel="Developer Testing Panel"
      size="lg"
      zLayer="priority"
      onClose={onClose}
      panelClassName="border-cyan-400/50 bg-[#051218]/98"
      bodyClassName="flex flex-col overflow-hidden"
      title={
        <span className="inline-flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg border border-cyan-400/40 bg-cyan-500/15 inline-flex items-center justify-center text-cyan-300 shrink-0">
            <FlaskConical className="w-4 h-4" />
          </span>
          <span>Live Rule, Metadata &amp; Telemetry Console</span>
        </span>
      }
      subtitle={`Developer Testing & Balance Inspector · ${mode.title} (Lv.${mode.level})`}
      headerRight={
        <Button
          variant="gold"
          size="sm"
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          onClick={() => {
            onRestartMatch();
            onClose();
          }}
        >
          Restart Match
        </Button>
      }
    >
      {/* Sub-Tabs */}
      <div className="shrink-0 px-4 py-2 border-b border-white/10 bg-black/25">
        <Tabs
          items={DEV_TABS}
          value={tab}
          onChange={setTab}
          variant="segmented"
          ariaLabel="Developer Testing Tabs"
          className="w-full sm:w-auto"
        />
      </div>

      {/* Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto sb-market-scroll p-4 space-y-4 text-xs">
        {tab === 'MATCH' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Score & Victory Eligibility */}
            <Panel className="space-y-2">
              <div className="font-mono text-[10.5px] font-bold uppercase text-cyan-300">
                Score Breakdown &amp; Victory Inspector
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                <div className="rounded bg-white/5 p-2">
                  <div className="text-slate-400 text-[9.5px]">BASE SQUAD PTS</div>
                  <div className="text-base font-bold text-white">{youScore.baseSquadPoints}</div>
                </div>
                <div className="rounded bg-white/5 p-2">
                  <div className="text-slate-400 text-[9.5px]">POWER BONUS PTS</div>
                  <div className="text-base font-bold text-blue-300">
                    +{youScore.directBonusPoints} / {mode.maxDirectBonus}
                  </div>
                </div>
                <div className="rounded bg-white/5 p-2">
                  <div className="text-slate-400 text-[9.5px]">ACTIVATIONS</div>
                  <div className="text-base font-bold text-amber-300">
                    {powerState.activationsUsed} / {mode.maxActivations}
                  </div>
                </div>
                <div className="rounded bg-white/5 p-2">
                  <div className="text-slate-400 text-[9.5px]">TOTAL POINTS</div>
                  <div className="text-base font-bold text-amber-200">
                    {youScore.totalMatchPoints}
                  </div>
                </div>
              </div>
              <div className="space-y-1 pt-1 font-mono text-[11px]">
                <div>
                  Legal 11-Player XI:{' '}
                  <b className={youScore.metrics.isLegalXI ? 'text-blue-300' : 'text-rose-300'}>
                    {String(youScore.metrics.isLegalXI)}
                  </b>{' '}
                  (11p={String(youScore.metrics.has11Players)}, pos=
                  {String(youScore.metrics.hasLegalPositions)}, dup=
                  {String(youScore.metrics.hasDuplicates)})
                </div>
                <div>
                  Squad Victory Ready:{' '}
                  <b className={youScore.squadVictoryEligible ? 'text-blue-300' : 'text-slate-300'}>
                    {String(youScore.squadVictoryEligible)}
                  </b>
                </div>
                <div>
                  100 KO Eligible:{' '}
                  <b className={youScore.ko100Eligible ? 'text-amber-300' : 'text-slate-300'}>
                    {String(youScore.ko100Eligible)}
                  </b>
                  {youScore.objectiveEval.koFailedLabels.length > 0 &&
                    ` (Missing KO req: ${youScore.objectiveEval.koFailedLabels.join(', ')})`}
                </div>
                <div>
                  Rule Break Eligible:{' '}
                  <b className={youScore.ruleBreakEligible ? 'text-sky-300' : 'text-slate-400'}>
                    {String(youScore.ruleBreakEligible)}
                  </b>{' '}
                  ({youScore.metrics.specialTeammatesCount}/5 Hot Teammates)
                </div>
              </div>
            </Panel>

            {/* Objective Inspector */}
            <Panel className="space-y-2">
              <div className="font-mono text-[10.5px] font-bold uppercase text-blue-300">
                Objective Breakdown
              </div>
              <div className="space-y-1.5">
                {youScore.objectiveEval.objectives.map((obj) => (
                  <div
                    key={obj.rule.id}
                    className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5"
                  >
                    <span className="text-slate-200">{obj.rule.label}</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        obj.exceededInvalid
                          ? 'text-rose-300'
                          : obj.passed
                          ? 'text-blue-300'
                          : obj.waivedByRuleBreak
                          ? 'text-sky-300'
                          : 'text-amber-300'
                      }`}
                    >
                      {obj.progressText} [{obj.statusLabel}]
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-1 font-mono text-[10.5px] text-slate-300 tabular-nums">
                Rarity Mix: G:{youScore.metrics.goldCount} · S:{youScore.metrics.silverCount} · E:
                {youScore.metrics.eliteCount} · L:{youScore.metrics.legendCount} · B:
                {youScore.metrics.bronzeCount}
              </div>
              <div className="font-mono text-[10.5px] text-slate-300 tabular-nums">
                Continents: EU:{youScore.metrics.europeCount} · AM:{youScore.metrics.americasCount}{' '}
                · AF:{youScore.metrics.africaCount} · AS:{youScore.metrics.asiaCount} · U23:
                {youScore.metrics.under23Count}
              </div>
              <div className="font-mono text-[10.5px] text-slate-300 tabular-nums">
                Honors: WC:{youScore.metrics.worldCupWinnerCount} · Euro:
                {youScore.metrics.euroWinnerCount} · UCL:{youScore.metrics.uclWinnerCount}
              </div>
            </Panel>

            {/* Power Card Status Inspector */}
            <Panel className="md:col-span-2 space-y-2">
              <div className="font-mono text-[10.5px] font-bold uppercase text-amber-300">
                All 11 Power Cards Live Runtime Status
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {POWER_CARDS_REGISTRY.map((p) => {
                  const ev = youScore.powerEvals[p.id as PowerCardId];
                  return (
                    <div
                      key={p.id}
                      className="rounded-lg border border-white/10 bg-white/5 p-2 space-y-0.5 font-mono text-[10.5px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">
                          {p.title} (Lv.{p.firstAvailableLevel})
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            ev.status === 'READY'
                              ? 'bg-blue-500/25 text-blue-200'
                              : ev.status === 'USED'
                              ? 'bg-amber-500/25 text-amber-200'
                              : ev.status === 'NO_ELIGIBLE_TRADE'
                              ? 'bg-rose-500/25 text-rose-200'
                              : 'bg-slate-700/60 text-slate-300'
                          }`}
                        >
                          {ev.status}
                        </span>
                      </div>
                      <div className="text-slate-300">
                        {ev.progressText} · Uses {ev.usesCount}/{ev.maxUses}
                      </div>
                      {p.category === 'BONUS' ? (
                        <div className="text-blue-300 tabular-nums">
                          Preview +{ev.effectiveBonusPoints} (Nom +{ev.nominalBonusPoints}
                          {ev.wasTruncatedByCap ? ' TRUNCATED' : ''})
                        </div>
                      ) : (
                        <div className="text-sky-300 tabular-nums">
                          Eligible Legend Targets: {ev.eligibleTradeCandidatesCount}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Panel>
          </div>
        )}

        {tab === 'PLAYERS' && (
          <div className="space-y-3">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Filter pitch players by name, club, or nationality..."
              ariaLabel="Filter pitch players"
              filters={
                specialCard ? (
                  <div className="px-3 py-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 font-mono text-[11px] text-amber-200">
                    Special: {specialCard.name} ({getHotTeammateGroupLabel(specialCard)})
                  </div>
                ) : undefined
              }
            />

            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left border-collapse font-mono text-[10.5px] tabular-nums">
                <thead className="bg-white/5 text-slate-300">
                  <tr>
                    <th className="p-2">Player</th>
                    <th className="p-2">Club (+Hist)</th>
                    <th className="p-2">Nation / Cont</th>
                    <th className="p-2">Age / U23</th>
                    <th className="p-2">Honors</th>
                    <th className="p-2">Teammate</th>
                    <th className="p-2">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredPitch.map((p) => {
                    const age = getPlayerAge(p);
                    const u23 = isPlayerUnder23(p);
                    const cont = getPlayerContinent(p.nationality);
                    const wc = isVerifiedWorldCupWinner(p);
                    const euro = isVerifiedEuroWinner(p);
                    const ucl = isVerifiedUclWinner(p);
                    const tm = isSpecialPlayerTeammate(p, specialCard);
                    const hist = VERIFIED_HISTORICAL_CLUBS[p.athleteId] ?? [];
                    const pts = getSinglePlayerCardBasePoints(p, specialCard?.athleteId);
                    return (
                      <tr key={p.variantId} className="hover:bg-white/5">
                        <td className="p-2 font-sans font-bold text-white">
                          {p.name} ({p.position})
                        </td>
                        <td className="p-2 text-slate-300">
                          {p.club}
                          {hist.length > 0 && (
                            <span className="text-slate-500"> · {hist.join(', ')}</span>
                          )}
                        </td>
                        <td className="p-2 text-slate-300">
                          {p.nationality} · {cont}
                        </td>
                        <td className="p-2">
                          {age === null ? (
                            <span className="text-slate-500">Unverified</span>
                          ) : (
                            <span className={u23 ? 'text-cyan-300 font-bold' : 'text-slate-300'}>
                              {age} {u23 ? '(U23)' : ''}
                            </span>
                          )}
                        </td>
                        <td className="p-2 space-x-1">
                          {wc && <span className="px-1 py-0.5 rounded bg-amber-500/20 text-amber-200">WC</span>}
                          {euro && <span className="px-1 py-0.5 rounded bg-blue-500/20 text-blue-200">EURO</span>}
                          {ucl && <span className="px-1 py-0.5 rounded bg-indigo-500/20 text-indigo-200">UCL</span>}
                          {!wc && !euro && !ucl && <span className="text-slate-500">—</span>}
                        </td>
                        <td className="p-2">
                          {tm ? (
                            <span className="text-sky-300 font-bold">YES</span>
                          ) : (
                            <span className="text-slate-500">No</span>
                          )}
                        </td>
                        <td className="p-2 font-bold text-amber-300">{pts}P</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'OVERRIDES' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Panel className="space-y-2.5">
              <div className="font-mono text-[10.5px] font-bold uppercase text-cyan-300">
                Instant Mode Switcher (All 11 Modes)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {GAME_MODES_REGISTRY.map((m) => (
                  <Button
                    key={m.id}
                    variant="chip"
                    size="sm"
                    active={m.id === mode.id}
                    onClick={() => {
                      onSwitchMode(m.id);
                      bump();
                    }}
                    className="justify-start text-[11px] px-2.5"
                  >
                    Lv.{m.level} · {m.title}
                  </Button>
                ))}
              </div>
            </Panel>

            <Panel className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] font-bold uppercase text-amber-300">
                  Temporary Match &amp; Engine Overrides
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw className="w-3 h-3" />}
                  onClick={() => {
                    resetAllTestingOverrides();
                    bump();
                  }}
                >
                  Reset Overrides
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10.5px] text-slate-300">RNG Seed (blank = random)</span>
                  <input
                    type="number"
                    value={cfg.rngSeed ?? ''}
                    onChange={(e) => {
                      updateTestingConfig({
                        rngSeed: e.target.value === '' ? null : Number(e.target.value),
                      });
                      bump();
                    }}
                    className="w-full h-8 px-2 rounded bg-black/50 border border-white/15 text-xs text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px] text-slate-300">Max Activations Override</span>
                  <input
                    type="number"
                    min={0}
                    max={11}
                    value={overrides.overrideMaxActivations ?? ''}
                    placeholder={String(mode.maxActivations)}
                    onChange={(e) => {
                      updateTemporaryMatchOverrides({
                        overrideMaxActivations:
                          e.target.value === '' ? null : Number(e.target.value),
                      });
                      bump();
                    }}
                    className="w-full h-8 px-2 rounded bg-black/50 border border-white/15 text-xs text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px] text-slate-300">Max Direct Bonus Override</span>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={overrides.overrideMaxDirectBonus ?? ''}
                    placeholder={String(mode.maxDirectBonus)}
                    onChange={(e) => {
                      updateTemporaryMatchOverrides({
                        overrideMaxDirectBonus:
                          e.target.value === '' ? null : Number(e.target.value),
                      });
                      bump();
                    }}
                    className="w-full h-8 px-2 rounded bg-black/50 border border-white/15 text-xs text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px] text-slate-300">Chemistry Bonus Override</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={overrides.overrideChemistryBonus ?? ''}
                    placeholder="15"
                    onChange={(e) => {
                      updateTemporaryMatchOverrides({
                        overrideChemistryBonus:
                          e.target.value === '' ? null : Number(e.target.value),
                      });
                      bump();
                    }}
                    className="w-full h-8 px-2 rounded bg-black/50 border border-white/15 text-xs text-white"
                  />
                </label>
              </div>

              <div className="space-y-1.5 pt-1">
                {(
                  [
                    ['bypassPowerConditions', 'Bypass power activation conditions (test only)'],
                    ['unlockAllPowerCardsTemporarily', 'Allow all 11 powers in current match'],
                    ['forceRuleBreakOverride', 'Force Rule Break active (if mode supports)'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(overrides[key])}
                      onChange={(e) => {
                        updateTemporaryMatchOverrides({ [key]: e.target.checked });
                        bump();
                      }}
                    />
                    <span className="text-slate-200">{label}</span>
                  </label>
                ))}
              </div>
            </Panel>
          </div>
        )}

        {tab === 'ANALYTICS' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10.5px] font-bold uppercase text-cyan-300">
                Playtest Telemetry Across All 11 Game Modes
              </span>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<RotateCcw className="w-3 h-3" />}
                onClick={() => {
                  resetAllModeAnalytics();
                  bump();
                }}
              >
                Reset Stats
              </Button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left border-collapse font-mono text-[10.5px] tabular-nums">
                <thead className="bg-white/5 text-slate-300">
                  <tr>
                    <th className="p-2">Mode</th>
                    <th className="p-2">Matches</th>
                    <th className="p-2">Win Rate</th>
                    <th className="p-2">Avg Pts</th>
                    <th className="p-2">Avg Pwr</th>
                    <th className="p-2">Trades</th>
                    <th className="p-2">SV / KO / FW</th>
                    <th className="p-2">No-Trade Events</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {GAME_MODES_REGISTRY.map((m) => {
                    const a = analytics[m.id];
                    const matches = a?.matchesPlayed ?? 0;
                    const winRate = matches > 0 ? Math.round((a.humanWins / matches) * 100) : 0;
                    const avgPts = matches > 0 ? (a.totalFinalPoints / matches).toFixed(1) : '—';
                    const avgPwr = matches > 0 ? (a.totalPowerActivations / matches).toFixed(1) : '—';
                    return (
                      <tr key={m.id} className="hover:bg-white/5">
                        <td className="p-2 font-sans font-bold text-white">
                          Lv.{m.level} {m.title}
                        </td>
                        <td className="p-2">{matches}</td>
                        <td className="p-2 text-blue-300">{winRate}%</td>
                        <td className="p-2 text-amber-300">{avgPts}</td>
                        <td className="p-2">{avgPwr}</td>
                        <td className="p-2">{a?.totalLegendTrades ?? 0}</td>
                        <td className="p-2">
                          {a?.squadVictoryWins ?? 0}/{a?.ko100Wins ?? 0}/
                          {a?.finalWhistleWins ?? 0}
                        </td>
                        <td className="p-2 text-rose-300">{a?.unavailableTradeChecks ?? 0}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
