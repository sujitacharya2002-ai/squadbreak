import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Flame, Search } from 'lucide-react';
import type { SquadPlayer } from '../../types/squad';
import { GoldenCoinIcon } from '../GoldenCoinIcon';
import { Button, Modal, Tabs } from '../ui';
import { RANK_LABELS, SquadCard, describeSquadPlayer, squadPositions, type SquadSport } from './squadSport';

export interface SquadPickerItem {
  player: SquadPlayer;
  price?: number;
  /** Why this player can't be picked */
  blocked?: string;
  isTeammate?: boolean;
}

export interface SquadPickerList {
  id: string;
  label: string;
  items: SquadPickerItem[];
  empty: string;
}

interface SquadPlayerPickerProps {
  sport: SquadSport;
  title: string;
  lists: SquadPickerList[];
  headerRight?: React.ReactNode;
  hint: string;
  confirmLabel: (item: SquadPickerItem) => string;
  confirmDisabled?: (item: SquadPickerItem) => boolean;
  hideConfirm?: boolean;
  /** Shown beside the confirm button, for a second way to pick */
  extraAction?: React.ReactNode;
  /** Shown beside the confirm button based on the currently highlighted player */
  secondaryAction?: (item: SquadPickerItem | null) => React.ReactNode;
  /** Off for a list where everyone has the same rank */
  hasRanks?: boolean;
  /** Adds a filter for the Hot Player's teammates */
  hasTeammates?: boolean;
  onConfirm: (item: SquadPickerItem) => void;
  onClose: () => void;
}

/** Drawing every card at once takes over a second, so more are added while scrolling. */
const BATCH = 60;

const RANKS: Array<'ALL' | SquadPlayer['rarity']> = ['ALL', 'ELITE', 'GOLD', 'SILVER', 'BRONZE'];

interface FilterGroupProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  text?: (option: T) => string;
}

function FilterGroup<T extends string>({ label, options, value, onChange, text = (o) => o }: FilterGroupProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center gap-0.5 rounded-xl border border-[#2563EB]/45 bg-[#041133] p-0.5 shrink-0"
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={`h-9 px-2.5 rounded-lg font-display text-sm font-extrabold transition-colors cursor-pointer ${
            value === option ? 'bg-[#E11D38] text-white' : 'text-sky-100 hover:bg-white/10'
          }`}
        >
          {text(option)}
        </button>
      ))}
    </div>
  );
}

interface PickerCardProps extends SquadPickerItem {
  sport: SquadSport;
  isPicked: boolean;
  onPress: (playerId: string) => void;
}

/** The auction lists hundreds of these, so a card is only drawn again when it changes. */
const PickerCard = memo<PickerCardProps>(({ sport, player, price, blocked, isTeammate, isPicked, onPress }) => (
  <button
    type="button"
    disabled={Boolean(blocked)}
    aria-pressed={isPicked}
    aria-label={describeSquadPlayer(player)}
    title={blocked}
    onClick={() => onPress(player.player_id)}
    className={`relative w-[var(--pick-w)] flex flex-col items-center gap-1 rounded-xl p-1.5 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
      blocked
        ? 'border-white/10 bg-[#04102E]/60 opacity-50 cursor-not-allowed'
        : isPicked
        ? 'border-amber-300 bg-[#0D2E78] ring-2 ring-amber-300/90 cursor-pointer'
        : 'border-[#2563EB]/40 bg-[#061844]/75 hover:border-amber-300 hover:bg-[#0A2464] cursor-pointer'
    }`}
  >
    {isPicked && (
      <span className="absolute -top-1.5 -right-1.5 z-20 w-5 h-5 rounded-full bg-amber-400 text-slate-950 grid place-items-center">
        <Check className="w-3 h-3 stroke-[3]" />
      </span>
    )}
    <span className="block w-full">
      <SquadCard sport={sport} player={player} isTeammate={isTeammate} compact />
    </span>
    {price !== undefined && (
      <span className="w-full rounded-md border border-amber-400/55 bg-[#030C24] px-1 py-0.5 flex items-center justify-center gap-1 font-display text-xs font-extrabold text-amber-300 tabular-nums">
        <GoldenCoinIcon className="w-3 h-3 shrink-0" />
        {price}
      </span>
    )}
  </button>
));

/** Full-screen list of player cards: search, filter by position and rank, pick one, confirm. */
export const SquadPlayerPicker: React.FC<SquadPlayerPickerProps> = ({
  sport,
  title,
  lists,
  headerRight,
  hint,
  confirmLabel,
  confirmDisabled,
  hideConfirm = false,
  extraAction,
  secondaryAction,
  hasRanks = true,
  hasTeammates = false,
  onConfirm,
  onClose,
}) => {
  const [listId, setListId] = useState(lists[0].id);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState('ALL');
  const [rank, setRank] = useState<(typeof RANKS)[number]>('ALL');
  const [teammatesOnly, setTeammatesOnly] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);

  const list = lists.find((l) => l.id === listId) ?? lists[0];
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.items.filter(
      ({ player, isTeammate }) =>
        (!teammatesOnly || isTeammate) &&
        (position === 'ALL' || player.eligible_positions.includes(position)) &&
        (rank === 'ALL' || player.rarity === rank) &&
        (!q ||
          `${player.player_name} ${player.franchise_name ?? ''} ${player.nationality}`.toLowerCase().includes(q))
    );
  }, [list.items, query, position, rank, teammatesOnly]);
  const teammateCount = list.items.filter((item) => item.isTeammate).length;
  const [limit, setLimit] = useState(BATCH);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setLimit(BATCH);
    scroller.current?.scrollTo({ top: 0 });
  }, [listId, query, position, rank, teammatesOnly]);
  // The list can change while it is open, for example when a rival signs the player
  const picked = list.items.find((item) => item.player.player_id === pickedId) ?? null;

  // A second tap on the picked card confirms it
  const latest = useRef({ picked, onConfirm, confirmDisabled, hideConfirm });
  useEffect(() => {
    latest.current = { picked, onConfirm, confirmDisabled, hideConfirm };
  });
  const press = useCallback((playerId: string) => {
    const {
      picked: current,
      onConfirm: confirm,
      confirmDisabled: isConfirmDisabled,
      hideConfirm: hidden,
    } = latest.current;
    if (current?.player.player_id === playerId && !hidden && !isConfirmDisabled?.(current)) {
      confirm(current);
    } else {
      setPickedId(playerId);
    }
  }, []);

  return (
    <Modal
      ariaLabel={title}
      title={title}
      headerRight={headerRight}
      size="xl"
      zLayer="overlay"
      onClose={onClose}
      panelClassName="sb-picker-modal"
      bodyClassName="flex flex-col overflow-hidden"
    >
      <div className="sb-picker-body flex-1 min-h-0 flex flex-col overflow-hidden p-2.5 sm:p-3 gap-2">
        <div className="shrink-0 flex flex-wrap items-center gap-2 phone:contents">
          <div
            className={`sb-picker-tools flex-1 min-w-0 flex flex-wrap lg:flex-nowrap items-center gap-2 ${hasTeammates ? 'lg:basis-full' : ''}`}
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-sky-300/85 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search player, team or country"
                aria-label="Search player, team or country"
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#2563EB]/65 bg-[#041133] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#60A5FA] focus:ring-2 focus:ring-[#3B82F6]/35"
              />
            </div>
            {lists.length > 1 && (
              <Tabs
                ariaLabel="Player lists"
                variant="segmented"
                value={list.id}
                onChange={(id: string) => {
                  setListId(id);
                  setPickedId(null);
                }}
                items={lists.map((l) => ({ id: l.id, label: `${l.label} (${l.items.length})` }))}
              />
            )}
            {hasTeammates && (
              <button
                type="button"
                aria-pressed={teammatesOnly}
                aria-label={`Hot teammates only (${teammateCount})`}
                onClick={() => setTeammatesOnly(!teammatesOnly)}
                className={`h-10 px-3 rounded-xl border font-display text-sm font-extrabold inline-flex items-center justify-center gap-1.5 phone:w-full transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  teammatesOnly
                    ? 'border-sky-300 bg-sky-500/30 text-white'
                    : 'border-[#2563EB]/45 bg-[#061844] text-sky-100 hover:border-[#60A5FA]/70'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                Hot teammates ({teammateCount})
              </button>
            )}
          </div>
          <div className="sb-picker-filters shrink-0 flex items-center gap-2">
            <FilterGroup label="Position" options={['ALL', ...sport.positions]} value={position} onChange={setPosition} />
            {hasRanks && (
              <FilterGroup
                label="Rank"
                options={RANKS}
                value={rank}
                onChange={setRank}
                text={(option) => (option === 'ALL' ? option : RANK_LABELS[option])}
              />
            )}
          </div>
        </div>

        <div className="sb-picker-list flex-1 min-h-0 flex flex-col rounded-2xl border border-[#2563EB]/45 bg-[#020B24]/88 overflow-hidden">
          <div
            ref={scroller}
            onScroll={({ currentTarget: el }) => {
              const nearEnd = el.scrollHeight - el.scrollTop < el.clientHeight * 3;
              if (nearEnd && limit < shown.length) setLimit(limit + BATCH);
            }}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain sb-market-scroll p-2.5 sm:p-3"
          >
            {shown.length === 0 ? (
              <p className="h-full grid place-items-center text-base text-sky-100/85">
                {list.items.length === 0 ? list.empty : 'No player matches. Try another search or filter.'}
              </p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(var(--pick-w),1fr))] gap-1.5 lg:gap-2.5 justify-items-center">
                {shown.slice(0, limit).map((item) => (
                  <PickerCard
                    key={item.player.player_id}
                    sport={sport}
                    {...item}
                    isPicked={item.player.player_id === pickedId}
                    onPress={press}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="sb-picker-footer shrink-0 flex items-center justify-between gap-3 rounded-2xl border border-[#3B82F6]/50 bg-[#041033] px-4 py-2">
          <div className="min-w-0 truncate font-display text-base font-extrabold text-white">
            {picked ? `${picked.player.player_name}, ${squadPositions(picked.player)}` : hint}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {extraAction}
            {secondaryAction?.(picked)}
            {!hideConfirm && (
              <Button
                variant="gold"
                size="md"
                disabled={!picked || Boolean(picked.blocked) || Boolean(picked && confirmDisabled?.(picked))}
                onClick={() => picked && !confirmDisabled?.(picked) && onConfirm(picked)}
              >
                {picked ? confirmLabel(picked) : 'Pick a player'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
