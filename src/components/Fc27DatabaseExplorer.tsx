import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Database, RotateCcw, Search, Upload } from 'lucide-react';
import {
  CardTier,
  LeagueName,
  PlayerCard,
  Position,
  applyCustomCsvDatabase,
  getDatabaseMeta,
  getGameModeLeagues,
  getLeagueCatalog,
  isEliteCard,
  resetCustomCsvDatabase,
} from '../data/gddData';
import { parsePlayerCsvText } from '../utils/csvPlayerImporter';
import { PlayerTradingCard } from './PlayerTradingCard';

type ExplorerTierFilter = 'ALL' | 'ELITE' | CardTier;

const POS_FILTERS: Array<'ALL' | Position> = ['ALL', 'GK', 'DEF', 'MID', 'ATK'];
const TIER_FILTERS: ExplorerTierFilter[] = ['ALL', 'LEGEND', 'ELITE', 'GOLDEN', 'SILVER', 'BRONZE'];

export const Fc27DatabaseExplorer: React.FC = () => {
  const [league, setLeague] = useState<LeagueName>('World League');
  const [positionFilter, setPositionFilter] = useState<'ALL' | Position>('ALL');
  const [tierFilter, setTierFilter] = useState<ExplorerTierFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCard, setSelectedCard] = useState<PlayerCard | null>(null);
  const [dbVersion, setDbVersion] = useState<number>(0);
  const [visibleLimit, setVisibleLimit] = useState<number>(120);
  const [importFeedback, setImportFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dbMeta = useMemo(() => {
    void dbVersion;
    return getDatabaseMeta();
  }, [dbVersion]);

  const leagueSummaries = useMemo(() => {
    void dbVersion;
    return getGameModeLeagues();
  }, [dbVersion]);

  const leagueCatalog = useMemo(() => {
    void dbVersion;
    return getLeagueCatalog(league, true);
  }, [league, dbVersion]);

  const leagueSummary = useMemo(
    () => leagueSummaries.find((m) => m.name === league) ?? leagueSummaries[0],
    [leagueSummaries, league]
  );

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leagueCatalog.filter((p) => {
      if (positionFilter !== 'ALL' && p.position !== positionFilter) return false;
      if (tierFilter === 'ELITE') {
        if (!isEliteCard(p)) return false;
      } else if (tierFilter !== 'ALL' && p.tier !== tierFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.club.toLowerCase().includes(q) ||
        p.nationality.toLowerCase().includes(q) ||
        p.fc27Position.toLowerCase().includes(q) ||
        p.playstyles.some((ps) => ps.toLowerCase().includes(q))
      );
    });
  }, [leagueCatalog, positionFilter, tierFilter, searchQuery]);

  const previewCard =
    selectedCard && selectedCard.league === league
      ? selectedCard
      : filteredPlayers[0] ?? leagueCatalog[0];

  const statLabels =
    previewCard?.position === 'GK'
      ? ['DIV', 'HAN', 'KIC', 'REF', 'SPD', 'POS']
      : ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parsePlayerCsvText(text, file.name);
      const res = applyCustomCsvDatabase(parsed);
      setDbVersion((v) => v + 1);
      setSelectedCard(null);
      const legendNote =
        parsed.legendAddedCount > 0 ? ` + ${parsed.legendAddedCount} Classic XI Legends` : '';
      setImportFeedback({
        tone: 'success',
        message: `${parsed.mode === 'REPLACE' ? 'Loaded' : 'Merged'} ${parsed.matchedLeaguePlayers.length.toLocaleString()} players${legendNote} from ${file.name} (${res.activePlayers.toLocaleString()} active cards ready for matches).`,
      });
    } catch (err) {
      setImportFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not parse CSV database file.',
      });
    }
  };

  const handleResetDefaultDb = () => {
    resetCustomCsvDatabase();
    setDbVersion((v) => v + 1);
    setSelectedCard(null);
    setImportFeedback({
      tone: 'success',
      message: 'Restored built-in EA FC 27 database.',
    });
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/75 overflow-hidden">
      {/* Header & ETL Summary Strip */}
      <div className="px-6 py-5 border-b border-white/10 bg-slate-900 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-blue-400">
            <Database className="w-3.5 h-3.5" />
            <span>
              EA SPORTS FC 27 CATALOG · {dbMeta.activeDatabasePlayers.toLocaleString()} ACTIVE CARDS
              {dbMeta.isCustomCsv && dbMeta.customFileName ? ` · ${dbMeta.customFileName}` : ''}
            </span>
          </div>
          <h3 className="font-display text-lg font-bold text-white">
            Live Player Ratings Database Explorer ({league})
          </h3>
          <p className="text-xs text-slate-400">
            {dbMeta.isCustomCsv
              ? `Custom CSV imported ${dbMeta.customImportedAt} (${dbMeta.customMode === 'REPLACE' ? 'Full Replace' : 'Ratings Merge'})`
              : `Snapshot ${dbMeta.snapshotDate} · Built-in EA FC 27 ratings + Classic XI retired Legends`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-400/45 bg-blue-500/15 text-xs font-semibold text-blue-200 hover:bg-blue-500/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV</span>
            </button>
            {dbMeta.isCustomCsv && (
              <button
                type="button"
                onClick={handleResetDefaultDb}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-white/15 bg-white/5 text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-5 gap-2 text-center font-mono text-xs w-full sm:w-auto">
            <div className="rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">Mean OVR</div>
              <div className="font-bold text-white tabular-nums">{leagueSummary.meanOvr}</div>
            </div>
            <div className="rounded-lg border border-yellow-300/40 bg-yellow-500/15 px-2.5 py-1.5">
              <div className="text-[10px] text-yellow-200">Legends</div>
              <div className="font-bold text-yellow-100 tabular-nums">{leagueSummary.legendCount}</div>
            </div>
            <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5">
              <div className="text-[10px] text-amber-300">Golden</div>
              <div className="font-bold text-amber-200 tabular-nums">{leagueSummary.goldenCount}</div>
            </div>
            <div className="rounded-lg border border-slate-300/30 bg-slate-400/10 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-300">Silver</div>
              <div className="font-bold text-white tabular-nums">{leagueSummary.silverCount}</div>
            </div>
            <div className="rounded-lg border border-orange-400/30 bg-orange-900/20 px-2.5 py-1.5">
              <div className="text-[10px] text-orange-300">Bronze</div>
              <div className="font-bold text-orange-200 tabular-nums">{leagueSummary.bronzeCount}</div>
            </div>
          </div>
        </div>
      </div>

      {importFeedback && (
        <div
          className={`px-6 py-2.5 border-b border-white/10 text-xs flex items-center justify-between gap-3 ${
            importFeedback.tone === 'success'
              ? 'bg-blue-950/60 text-blue-200'
              : 'bg-rose-950/60 text-rose-200'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{importFeedback.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            className="text-[11px] underline underline-offset-2 opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="px-6 py-4 border-b border-white/10 bg-black/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={league}
            onChange={(e) => {
              setLeague(e.target.value as LeagueName);
              setSelectedCard(null);
              setVisibleLimit(120);
            }}
            aria-label="Filter by game mode league"
            className="rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            {leagueSummaries.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name} ({m.totalPlayers})
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-lg border border-white/15 bg-slate-950 p-0.5">
            {POS_FILTERS.map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPositionFilter(pos)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                  positionFilter === pos
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>

          <div className="flex items-center rounded-lg border border-white/15 bg-slate-950 p-0.5">
            {TIER_FILTERS.map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                  tierFilter === tier
                    ? tier === 'ELITE'
                      ? 'bg-purple-400 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search player, club, PlayStyle..."
            className="w-full rounded-lg border border-white/15 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>
      </div>

      {/* Main Split: Scrollable Player Table + Live Card Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 border-b lg:border-b-0 lg:border-r border-white/10 overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-white/10 bg-slate-950 text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Player</th>
                <th className="px-3 py-2.5 font-semibold">Club</th>
                <th className="px-3 py-2.5 font-semibold">Pos</th>
                <th className="px-3 py-2.5 font-semibold">OVR</th>
                <th className="px-3 py-2.5 font-semibold">Rank</th>
                <th className="px-4 py-2.5 font-semibold">PlayStyles / Foot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredPlayers.slice(0, visibleLimit).map((player) => {
                const isSelected = previewCard?.variantId === player.variantId;
                return (
                  <tr
                    key={player.variantId}
                    onClick={() => setSelectedCard(player)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-900/45' : 'hover:bg-white/5'
                    }`}
                  >
                    <td className="px-4 py-2.5 font-semibold text-white whitespace-nowrap">
                      {player.name}
                      <span className="ml-2 text-[10px] font-normal text-slate-400">
                        {player.nationality}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-300 whitespace-nowrap">{player.club}</td>
                    <td className="px-3 py-2.5 font-mono text-blue-300 whitespace-nowrap">
                      {player.fc27Position}{' '}
                      <span className="text-slate-500">({player.position})</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-white tabular-nums">
                      {player.fifaRating}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums">
                      <span
                        className={
                          player.points === 10
                            ? 'text-[#F5E4B8] font-bold'
                            : player.points === 7
                            ? 'text-purple-300 font-bold'
                            : player.points === 5
                            ? 'text-amber-300 font-semibold'
                            : player.points === 3
                            ? 'text-slate-100 font-semibold'
                            : player.points === 2
                            ? 'text-[#F3C7A3] font-medium'
                            : 'text-[#9BB0C4] font-medium'
                        }
                      >
                        {player.points === 10
                          ? 'LEGEND'
                          : player.points === 7
                          ? 'ELITE'
                          : player.points === 5
                          ? 'GOLD'
                          : player.points === 3
                          ? 'SILVER'
                          : 'BRONZE'}{' '}
                        ({player.points}P)
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-300 truncate max-w-[220px]">
                      {player.playstyles.length > 0
                        ? player.playstyles.join(', ')
                        : `${player.preferredFoot} · ${player.skillMoves}★ SM / ${player.weakFoot}★ WF`}
                    </td>
                  </tr>
                );
              })}
              {filteredPlayers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No FC 27 players match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {filteredPlayers.length > visibleLimit && (
            <div className="px-4 py-2.5 text-[11px] font-mono text-slate-300 bg-black/40 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <span>
                Showing {visibleLimit.toLocaleString()} of {filteredPlayers.length.toLocaleString()} matching players
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + 250)}
                  className="px-2.5 py-1 rounded-md border border-blue-400/40 bg-blue-500/15 text-blue-200 hover:bg-blue-500/25 cursor-pointer"
                >
                  Load +250
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLimit(filteredPlayers.length)}
                  className="px-2.5 py-1 rounded-md border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  Show All ({filteredPlayers.length.toLocaleString()})
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Card Inspector */}
        <div className="lg:col-span-4 p-5 bg-slate-950/60 flex flex-col justify-between gap-4">
          {previewCard ? (
            <>
              <div className="max-w-[240px] mx-auto w-full">
                <PlayerTradingCard card={previewCard} />
              </div>

              <div className="space-y-2.5 border-t border-white/10 pt-3">
                <div className="grid grid-cols-6 gap-1.5 text-center font-mono">
                  {previewCard.stats.map((val, idx) => (
                    <div
                      key={statLabels[idx]}
                      className="rounded border border-white/10 bg-black/40 py-1.5"
                    >
                      <div className="text-[9px] text-slate-400">{statLabels[idx]}</div>
                      <div className="text-xs font-bold text-white tabular-nums">{val}</div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                  <span>Foot: {previewCard.preferredFoot}</span>
                  <span>Skills: {previewCard.skillMoves}★</span>
                  <span>Weak Foot: {previewCard.weakFoot}★</span>
                </div>
                {previewCard.playstyles.length > 0 && (
                  <div className="text-[11px] text-amber-200/90">
                    <span className="font-semibold text-amber-300">PlayStyles:</span>{' '}
                    {previewCard.playstyles.join(' · ')}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400 my-auto text-center">
              Select a player to inspect card stats.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
