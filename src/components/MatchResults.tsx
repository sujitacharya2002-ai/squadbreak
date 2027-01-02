import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Home, RotateCcw, Trophy } from 'lucide-react';
import { resolveFormation } from '../data/gddData';
import { getFormationVisualRows, getRowCounts, useFormationCardSize } from '../hooks/useAdaptiveArena';
import { FormationRows } from './ArenaPanels';
import { CricketGround } from './CricketPitch';
import { useGameCanvasPortalTarget } from './GameViewport';
import type { MatchRankingRow } from './GameOverlays';
import { useIsCricket, usePositionLabel } from './MatchSport';
import type { RoomSeatInfo, RoomSeriesState } from '../types/multiplayer';
import { getSeriesStandingForSeat } from '../utils/series';
import { PlayerTradingCard } from './PlayerTradingCard';

/** The part of a final standing that the result pages show. */
export type MatchResultRow = Pick<
  MatchRankingRow,
  | 'seatIndex'
  | 'name'
  | 'formationCode'
  | 'formationId'
  | 'pitchSlots'
  | 'basePoints'
  | 'teammateBonusPoints'
  | 'powerBonusPts'
  | 'netScore'
  | 'rank'
  | 'hotTeammatesCount'
  | 'remainingCoins'
  | 'isAuction'
  | 'isMysteryman'
  | 'mysteryQualified'
  | 'mysteryObjectiveName'
  | 'mysteryObjectiveCompleted'
  | 'mysteryObjectiveProgress'
  | 'questSnatches'
  | 'questHotTrades'
  | 'questFlipcards'
  | 'protectedHotCount'
>;

const signed = (points: number) =>
  points > 0 ? `+${points}` : points < 0 ? `−${Math.abs(points)}` : '0';

const isEliminated = (row: MatchResultRow) => / · ELIMINATED$/.test(row.name);
const plainName = (row: MatchResultRow) =>
  row.name.replace(/ · ELIMINATED$/, '').replace(/\s*\(you\)$/i, '');

/** Big total plus the lines that add up to it. */
const PointsPanel: React.FC<{ row: MatchResultRow; isMe: boolean; isWinner: boolean }> = ({
  row,
  isMe,
  isWinner,
}) => {
  const teammates = row.teammateBonusPoints ?? 0;
  const outcome = row.netScore - row.basePoints - teammates - row.powerBonusPts;
  const lines: Array<[string, string, boolean]> = row.isAuction
    ? [
        ['Card points', String(row.basePoints), false],
        // The bonus for 4 or 5 of them, or the penalty for fewer than 3
        ['Hot teammates', signed(teammates + outcome), teammates + outcome < 0],
        ['Power cards', signed(row.powerBonusPts), false],
      ]
    : row.isMysteryman
    ? [
        ['Card points', String(row.basePoints), false],
        ['Hot teammates', signed(teammates), false],
        ['Power cards', signed(row.powerBonusPts), false],
        ...(outcome > 0 ? [['Final Whistle', signed(outcome), false] as [string, string, boolean]] : []),
        ...(outcome < 0 ? [['Missing 3 teammates', signed(outcome), true] as [string, string, boolean]] : []),
      ]
    : [
        ['Squad', String(row.basePoints), false],
        ['Teammates', signed(teammates), false],
        ['Power cards', signed(row.powerBonusPts), false],
        [isWinner ? 'Victory' : 'Defeat', signed(outcome), outcome < 0],
      ];
  return (
    <section className="sb-ft-panel sb-ft-points">
      <h2 className="sb-ft-label">{isMe ? 'Your points' : `${plainName(row)}’s points`}</h2>
      <p className="sb-ft-total">{row.netScore}</p>
      <dl>
        {lines.map(([label, value, isLoss]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={isLoss ? 'text-[#FF8A9B]' : ''}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

const Squad: React.FC<{ row: MatchResultRow; fourLines: boolean }> = ({ row, fourLines }) => {
  const cricket = useIsCricket();
  const positionLabel = usePositionLabel();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const formation = resolveFormation(row.formationId ?? row.formationCode);
  const rows = getFormationVisualRows(formation, fourLines);
  const size = useFormationCardSize(stageRef, {
    rowCounts: getRowCounts(rows),
    interlock: true,
    rowHeaderHeight: 0,
    minCardWidth: 26,
    maxCardWidth: 164,
  });
  return (
    <section className="sb-ft-pitch" aria-label={`${plainName(row)}'s squad, ${formation.code}`}>
      {cricket ? (
        <CricketGround />
      ) : (
        <>
          <img src="/src/assets/images/dark_night_stadium_pitch_1797199464105.jpg" alt="" />
          <svg viewBox="0 0 800 620" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="#EAFBF1" strokeWidth="1.8">
            <rect x="18" y="16" width="764" height="588" />
            <line x1="18" y1="310" x2="782" y2="310" />
            <circle cx="400" cy="310" r="68" />
            <rect x="235" y="16" width="330" height="92" />
            <rect x="235" y="512" width="330" height="92" />
          </svg>
        </>
      )}
      <span className={`sb-ft-formation ${cricket ? 'cric-ft-formation' : ''}`}>{formation.code}</span>
      <div ref={stageRef} className="absolute inset-0">
        <FormationRows
          rows={rows}
          cardWidth={size.cardWidth}
          cardHeight={size.cardHeight}
          colGap={size.colGap}
          renderSlot={({ pos }, index) => {
            const slotKey = `${pos}-${index}`;
            const card = row.pitchSlots?.[slotKey] ?? null;
            return (
              <div key={`${row.seatIndex}-${slotKey}`} style={{ width: size.cardWidth, flexShrink: 0 }}>
                {card ? (
                  <PlayerTradingCard card={card} pitchSize />
                ) : (
                  <div className="aspect-[5/7] rounded-xl border border-dashed border-[#3B82F6]/60 bg-[#041236]/80 flex items-center justify-center font-display text-[11px] font-bold text-sky-200">
                    {positionLabel(pos)}
                  </div>
                )}
              </div>
            );
          }}
        />
      </div>
    </section>
  );
};

export interface MatchResultsProps {
  /** Final standings, best first. */
  rows: MatchResultRow[];
  mySeatIndex: number;
  winnerSeatIndex?: number;
  noQualifiedWinner?: boolean;
  youWon: boolean;
  isPracticeMode: boolean;
  /** Draw each squad as GK, DEF, MID and ATT lines (Mystery Mode) */
  fourLines: boolean;
  finishLabel: string;
  rematchLabel: string;
  leaveLabel: string;
  onRematch: () => void;
  onLeave: () => void;
  /** Draws a squad on another sport's field, where only cards and power cards score. */
  renderSquad?: (row: MatchResultRow) => React.ReactNode;
  backdrop?: string;
  inspectLabel?: string;
  series?: RoomSeriesState | null;
  seriesSeats?: ReadonlyArray<Pick<RoomSeatInfo, 'seatIndex' | 'displayName' | 'isBot' | 'playerId'>>;
  questSummary?: {
    objectiveName: string;
    hotPlayerName: string | null;
    roundsPlayed: number;
    incomplete: boolean;
  } | null;
}

/** The two pages after a match: the result, and Inspect Pitch with one manager's squad and points. */
export const MatchResults: React.FC<MatchResultsProps> = ({
  rows,
  mySeatIndex,
  winnerSeatIndex,
  noQualifiedWinner = false,
  youWon,
  isPracticeMode,
  fourLines,
  finishLabel,
  rematchLabel,
  leaveLabel,
  onRematch,
  onLeave,
  renderSquad,
  backdrop = '/assets/squadbreak/stadium-night.jpg',
  inspectLabel = 'Inspect pitch',
  series,
  seriesSeats,
  questSummary,
}) => {
  const [inspectedSeat, setInspectedSeat] = useState<number | null>(null);
  const portalTarget = useGameCanvasPortalTarget();

  const you = rows.find((r) => r.seatIndex === mySeatIndex) ?? rows[0];
  if (!you) return null;
  const inspected =
    inspectedSeat === null ? null : rows.find((r) => r.seatIndex === inspectedSeat) ?? you;
  const winner = rows.find((r) => r.seatIndex === winnerSeatIndex);
  const seatName = (row: MatchResultRow) => (row.seatIndex === mySeatIndex ? 'You' : plainName(row));
  const hasSeries = Boolean(series && series.bestOf > 1);
  const seriesSubtitle =
    series && series.bestOf > 1
      ? series.status === 'COMPLETE'
        ? series.championName
          ? `${series.championName} won Best of ${series.bestOf} (${series.gamesPlayed} games)`
          : `Best of ${series.bestOf} complete`
        : `Best of ${series.bestOf} · Game ${series.gamesPlayed} (first to ${series.winsNeeded})`
      : null;
  const winsForRow = (row: MatchResultRow) => {
    if (!series || series.bestOf <= 1) return null;
    const seat = seriesSeats?.find((s) => s.seatIndex === row.seatIndex);
    return getSeriesStandingForSeat(
      series,
      seat?.displayName ?? plainName(row),
      Boolean(seat?.isBot),
      seat?.playerId
    );
  };

  const rematchButton = (
    <button type="button" className="sb-ft-btn sb-ft-btn--red" onClick={onRematch}>
      <RotateCcw aria-hidden="true" />
      <span>{rematchLabel}</span>
    </button>
  );
  const leaveButton = (
    <button type="button" className="sb-ft-btn sb-ft-btn--blue" onClick={onLeave}>
      <Home aria-hidden="true" />
      <span>{leaveLabel}</span>
    </button>
  );

  const page = inspected ? (
    <div className="sb-ft-board sb-ft-inspect">
      <nav aria-label="Managers">
        {rows.map((row) => (
          <button
            key={row.seatIndex}
            type="button"
            aria-pressed={row.seatIndex === inspected.seatIndex}
            className="sb-ft-seat"
            onClick={() => setInspectedSeat(row.seatIndex)}
          >
            <span className="truncate">{seatName(row)}</span>
            <strong>{row.netScore}</strong>
          </button>
        ))}
      </nav>
      <div className={`sb-ft-side ${inspected.isMysteryman ? 'sb-ft-side--with-obj' : ''}`}>
        <PointsPanel
          row={inspected}
          isMe={inspected.seatIndex === mySeatIndex}
          isWinner={inspected.seatIndex === winnerSeatIndex}
        />
        {inspected.isMysteryman && (
          <div
            className={`sb-ft-objective-bar ${
              inspected.mysteryQualified
                ? 'sb-ft-objective-bar--met'
                : 'sb-ft-objective-bar--missed'
            }`}
            aria-label={`Objective: ${inspected.mysteryObjectiveName ?? 'Demand'}, ${
              inspected.mysteryObjectiveCompleted ? 'completed' : 'incomplete'
            }${inspected.mysteryObjectiveProgress ? `, ${inspected.mysteryObjectiveProgress}` : ''}`}
          >
            <span className="sb-ft-objective-bar__name">
              {inspected.mysteryObjectiveName ?? 'Demand'}{' '}
              {inspected.mysteryObjectiveCompleted ? '✓' : '✗'}
            </span>
            <span className="sb-ft-objective-bar__meta">
              {inspected.mysteryObjectiveProgress ? `${inspected.mysteryObjectiveProgress} · ` : ''}
              {inspected.hotTeammatesCount ?? 0} TM
              {typeof inspected.protectedHotCount === 'number' && inspected.protectedHotCount > 0
                ? ` · ${inspected.protectedHotCount} Shielded`
                : ''}
            </span>
            {(typeof inspected.questSnatches === 'number' ||
              typeof inspected.questHotTrades === 'number' ||
              typeof inspected.questFlipcards === 'number') && (
              <span className="sb-ft-objective-bar__meta opacity-80 tabular-nums">
                {inspected.questSnatches ?? 0} Snatch · {inspected.questHotTrades ?? 0} Trade ·{' '}
                {inspected.questFlipcards ?? 0} Flip
              </span>
            )}
          </div>
        )}
        {rematchButton}
        <button type="button" className="sb-ft-btn sb-ft-btn--gold" onClick={() => setInspectedSeat(null)}>
          <Trophy aria-hidden="true" />
          <span>Results</span>
        </button>
        {leaveButton}
      </div>
      {renderSquad ? renderSquad(inspected) : <Squad row={inspected} fourLines={fourLines} />}
    </div>
  ) : (
    <div className="sb-ft-board sb-ft-result">
      <header>
        <h1>
          {series?.status === 'COMPLETE'
            ? series.championPlayerId &&
              seriesSeats?.find((s) => s.seatIndex === mySeatIndex)?.playerId === series.championPlayerId
              ? 'Series win!'
              : 'Series over'
            : isPracticeMode
            ? 'Full time'
            : noQualifiedWinner
            ? questSummary
              ? 'Incomplete Quest'
              : 'No Winner'
            : youWon
            ? rows.filter((r) => (r.rank ?? 0) === 1).length > 1
              ? 'Tie for 1st!'
              : questSummary
              ? 'Quest Champion!'
              : 'Victory!'
            : 'Defeat'}
        </h1>
        <p>
          {questSummary
            ? `${questSummary.objectiveName} · ${
                questSummary.hotPlayerName ? `Hot Player: ${questSummary.hotPlayerName}` : 'Hot Player hidden'
              } · ${questSummary.roundsPlayed} rounds${
                !noQualifiedWinner && !youWon && winner ? ` · ${plainName(winner)} won` : ''
              }`
            : noQualifiedWinner
            ? 'Incomplete Quest — No cards left'
            : seriesSubtitle ?? (!youWon && !isPracticeMode && winner ? `${plainName(winner)} won` : finishLabel)}
        </p>
      </header>
      <PointsPanel row={you} isMe isWinner={youWon} />
      <div className="sb-ft-actions">
        {leaveButton}
        {rematchButton}
        <button type="button" className="sb-ft-btn sb-ft-btn--green" onClick={() => setInspectedSeat(mySeatIndex)}>
          <Eye aria-hidden="true" />
          <span>{inspectLabel}</span>
        </button>
      </div>
      <section className="sb-ft-panel sb-ft-standings">
        <h2 className="sb-ft-label">{hasSeries ? `Standings · Bo${series!.bestOf}` : 'Standings'}</h2>
        <ol>
          {rows.map((row, index) => {
            const standing = winsForRow(row);
            const displayRank = row.rank ?? index + 1;
            return (
              <li key={row.seatIndex}>
                <button
                  type="button"
                  className="sb-ft-seat"
                  aria-pressed={row.seatIndex === mySeatIndex}
                  aria-label={`${displayRank}. ${seatName(row)}, ${row.netScore} points${
                    row.isAuction
                      ? `, ${row.hotTeammatesCount ?? 0} Hot teammates, ${row.remainingCoins ?? 0} coins`
                      : ''
                  }${standing ? `, ${standing.wins} series wins` : ''}. See the squad`}
                  onClick={() => setInspectedSeat(row.seatIndex)}
                >
                  <b className={displayRank === 1 ? 'text-[#FACC15]' : ''}>{displayRank}</b>
                  <span className="sb-ft-who">
                    <span className="truncate">{seatName(row)}</span>
                    {row.isAuction && (
                      <small>
                        {row.hotTeammatesCount ?? 0} TM · {row.remainingCoins ?? 0}C
                      </small>
                    )}
                    {/* A quest ranks managers by this first, then by points */}
                    {questSummary && row.mysteryObjectiveProgress && (
                      <small>{row.mysteryQualified ? 'Quest done' : row.mysteryObjectiveProgress}</small>
                    )}
                  </span>
                  {standing && (
                    <small className="text-[#FFD23F]">
                      {standing.wins}/{series!.winsNeeded}W
                    </small>
                  )}
                  {!row.isAuction && isEliminated(row) && <small>OUT</small>}
                  <strong>{row.netScore}</strong>
                  <Eye aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={inspected ? inspectLabel : 'Match result'}
      className={`sb-fulltime ${youWon ? 'sb-fulltime--won' : ''} animate-overlay-pop`}
    >
      <img src={backdrop} alt="" referrerPolicy="no-referrer" className="sb-ft-backdrop" />
      {page}
    </div>
  );
  return portalTarget ? createPortal(content, portalTarget) : content;
};
