import React, { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import type { Nba10Player, Nba10Position } from '../../types/nba10';
import { GoldenCoinIcon } from '../GoldenCoinIcon';
import { Button, Modal, Tabs } from '../ui';
import { NbaCard, describeNbaPlayer, nbaPositions } from './NbaCard';

export interface NbaPickerItem {
  player: Nba10Player;
  price?: number;
  /** Why this player can't be picked */
  blocked?: string;
  isTeammate?: boolean;
}

export interface NbaPickerList {
  id: string;
  label: string;
  items: NbaPickerItem[];
  empty: string;
}

interface NbaPlayerPickerProps {
  title: string;
  lists: NbaPickerList[];
  headerRight?: React.ReactNode;
  hint: string;
  confirmLabel: (item: NbaPickerItem) => string;
  /** Shown beside the confirm button, for a second way to pick */
  extraAction?: React.ReactNode;
  onConfirm: (item: NbaPickerItem) => void;
  onClose: () => void;
}

const POSITIONS: Array<'ALL' | Nba10Position> = ['ALL', 'PG', 'SG', 'SF', 'PF', 'C'];

/** Full-screen list of player cards: search, filter by position, pick one, confirm. */
export const NbaPlayerPicker: React.FC<NbaPlayerPickerProps> = ({
  title,
  lists,
  headerRight,
  hint,
  confirmLabel,
  extraAction,
  onConfirm,
  onClose,
}) => {
  const [listId, setListId] = useState(lists[0].id);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<(typeof POSITIONS)[number]>('ALL');
  const [pickedId, setPickedId] = useState<string | null>(null);

  const list = lists.find((l) => l.id === listId) ?? lists[0];
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.items.filter(
      ({ player }) =>
        (position === 'ALL' || player.eligible_positions.includes(position)) &&
        (!q ||
          `${player.player_name} ${player.franchise_name ?? ''} ${player.nationality}`.toLowerCase().includes(q))
    );
  }, [list.items, query, position]);
  // The list can change while it is open, for example when a rival signs the player
  const picked = list.items.find((item) => item.player.player_id === pickedId) ?? null;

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
        <div className="shrink-0 flex items-center gap-2 phone:contents">
          <div className="sb-picker-tools flex-1 min-w-0 flex flex-wrap lg:flex-nowrap items-center gap-2">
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
          </div>
          <div className="sb-picker-filters shrink-0 flex items-center">
            <div
              role="group"
              aria-label="Position"
              className="inline-flex items-center gap-0.5 rounded-xl border border-[#2563EB]/45 bg-[#041133] p-0.5 shrink-0"
            >
              {POSITIONS.map((pos) => (
                <button
                  key={pos}
                  type="button"
                  aria-pressed={position === pos}
                  onClick={() => setPosition(pos)}
                  className={`h-9 px-2.5 rounded-lg font-display text-sm font-extrabold transition-colors cursor-pointer ${
                    position === pos ? 'bg-[#E11D38] text-white' : 'text-sky-100 hover:bg-white/10'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sb-picker-list flex-1 min-h-0 flex flex-col rounded-2xl border border-[#2563EB]/45 bg-[#020B24]/88 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain sb-market-scroll p-2.5 sm:p-3">
            {shown.length === 0 ? (
              <p className="h-full grid place-items-center text-base text-sky-100/85">
                {list.items.length === 0 ? list.empty : 'No player matches. Try another search or position.'}
              </p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(var(--pick-w),1fr))] gap-1.5 lg:gap-2.5 justify-items-center">
                {shown.map((item) => {
                  const { player, price, blocked, isTeammate } = item;
                  const isPicked = player.player_id === pickedId;
                  return (
                    <button
                      key={player.player_id}
                      type="button"
                      disabled={Boolean(blocked)}
                      aria-pressed={isPicked}
                      aria-label={describeNbaPlayer(player)}
                      title={blocked}
                      onClick={() => (isPicked ? onConfirm(item) : setPickedId(player.player_id))}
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
                        <NbaCard player={player} isTeammate={isTeammate} compact />
                      </span>
                      {price !== undefined && (
                        <span className="w-full rounded-md border border-amber-400/55 bg-[#030C24] px-1 py-0.5 flex items-center justify-center gap-1 font-display text-xs font-extrabold text-amber-300 tabular-nums">
                          <GoldenCoinIcon className="w-3 h-3 shrink-0" />
                          {price}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="sb-picker-footer shrink-0 flex items-center justify-between gap-3 rounded-2xl border border-[#3B82F6]/50 bg-[#041033] px-4 py-2">
          <div className="min-w-0 truncate font-display text-base font-extrabold text-white">
            {picked ? `${picked.player.player_name}, ${nbaPositions(picked.player)}` : hint}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {extraAction}
            <Button
              variant="gold"
              size="md"
              disabled={!picked || Boolean(picked.blocked)}
              onClick={() => picked && onConfirm(picked)}
            >
              {picked ? confirmLabel(picked) : 'Pick a player'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
