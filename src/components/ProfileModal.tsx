import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  CareerProfile,
  loadCareerProfile,
  resetCareerProfile,
  subscribeCareerProfile,
  updateCareerManagerName,
} from '../utils/careerProfile';
import { GameSettings } from '../utils/gameSettings';
import { resetSinglePlayerProgression } from '../utils/singlePlayerProgression';
import {
  addMemberToFriendLeague,
  buildLeagueShareUrl,
  createFriendLeague,
  deleteFriendLeague,
  deleteSavedRoom,
  importFriendLeagueFromInvite,
  loadFriendLeagues,
  loadSavedRooms,
  subscribeProfileHub,
  type CreateRoomLaunchConfig,
  type FriendLeague,
  type PlayableSport,
  type SavedRoomEntry,
} from '../utils/profileHubStore';
import type { SharedSportModeId } from '../data/sportsConfig';
import { Button, Modal } from './ui';

type ProfileTab = 'profile' | 'rooms' | 'leagues';

interface ProfileModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetStats?: () => void;
  onCreateRoom?: (config: CreateRoomLaunchConfig) => void;
  onOpenSavedRoom?: (saved: SavedRoomEntry) => void;
  onStartLeagueMatch?: (league: FriendLeague) => void;
  onClose: () => void;
}

const SPORT_LABELS: Record<PlayableSport, string> = {
  soccer: 'Soccer',
  cricket: 'Cricket',
  nba: 'Basketball',
  nfl: 'Football',
};

const MODE_LABELS: Record<SharedSportModeId, string> = {
  'mode-mystery': 'Mystery',
  'mode-auction': 'Auction',
  'mode-trivia': 'Trivia',
};

export const ProfileModal: React.FC<ProfileModalProps> = ({
  settings,
  onUpdateSettings,
  onResetStats,
  onCreateRoom,
  onOpenSavedRoom,
  onStartLeagueMatch,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [career, setCareer] = useState<CareerProfile>(() => loadCareerProfile());
  const [nameDraft, setNameDraft] = useState<string>(() =>
    loadCareerProfile().managerName || settings.playerName || 'Manager'
  );
  const [savedFlag, setSavedFlag] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  // Saved rooms & create room state
  const [savedRooms, setSavedRooms] = useState<SavedRoomEntry[]>(() => loadSavedRooms());
  const [newRoomName, setNewRoomName] = useState<string>('');
  const [newRoomSport, setNewRoomSport] = useState<PlayableSport>('soccer');
  const [newRoomMode, setNewRoomMode] = useState<SharedSportModeId>('mode-mystery');

  // Friend leagues state
  const [leagues, setLeagues] = useState<FriendLeague[]>(() => loadFriendLeagues());
  const [newLeagueName, setNewLeagueName] = useState<string>('');
  const [newLeagueSport, setNewLeagueSport] = useState<PlayableSport>('soccer');
  const [newLeagueFriends, setNewLeagueFriends] = useState<string>('');
  const [joinLeagueInput, setJoinLeagueInput] = useState<string>('');
  const [leagueNotice, setLeagueNotice] = useState<string | null>(null);
  const [copiedLeagueId, setCopiedLeagueId] = useState<string | null>(null);
  const [friendDraftByLeague, setFriendDraftByLeague] = useState<Record<string, string>>({});

  useEffect(() => {
    const unsubCareer = subscribeCareerProfile(setCareer);
    const unsubHub = subscribeProfileHub(() => {
      setSavedRooms(loadSavedRooms());
      setLeagues(loadFriendLeagues());
    });
    return () => {
      unsubCareer();
      unsubHub();
    };
  }, []);

  useEffect(() => {
    if (!leagueNotice) return;
    const t = window.setTimeout(() => setLeagueNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [leagueNotice]);

  useEffect(() => {
    if (!copiedLeagueId) return;
    const t = window.setTimeout(() => setCopiedLeagueId(null), 2000);
    return () => window.clearTimeout(t);
  }, [copiedLeagueId]);

  const winRate =
    career.matchesPlayed > 0
      ? Math.round((career.wins / career.matchesPlayed) * 100)
      : 0;

  const handleSaveName = () => {
    const cleaned = nameDraft.trim().slice(0, 24) || 'Manager';
    updateCareerManagerName(cleaned);
    onUpdateSettings({ playerName: cleaned });
    setNameDraft(cleaned);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    resetCareerProfile();
    resetSinglePlayerProgression();
    onResetStats?.();
    setConfirmReset(false);
  };

  const handleCreateRoomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateRoom) return;
    onCreateRoom({
      sport: newRoomSport,
      modeId: newRoomMode,
      roomName: newRoomName.trim() || undefined,
    });
    onClose();
  };

  const handleCreateLeagueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newLeagueName.trim();
    if (!cleaned) {
      setLeagueNotice('Enter a league name.');
      return;
    }
    const friendNames = newLeagueFriends
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    createFriendLeague({
      name: cleaned,
      sport: newLeagueSport,
      creatorName: career.managerName,
      friendNames,
    });
    setNewLeagueName('');
    setNewLeagueFriends('');
    setLeagueNotice(`Created "${cleaned}".`);
  };

  const handleJoinLeagueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = importFriendLeagueFromInvite(joinLeagueInput, career.managerName);
    if (!res.league) {
      setLeagueNotice(res.error ?? 'Could not join league.');
      return;
    }
    setJoinLeagueInput('');
    setLeagueNotice(`Joined "${res.league.name}".`);
  };

  const handleCopyLeagueLink = async (league: FriendLeague) => {
    const shareUrl = buildLeagueShareUrl(league);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLeagueId(league.id);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopiedLeagueId(league.id);
      } catch {
        setLeagueNotice('Copy failed — please try again.');
      }
    }
  };

  const stats = [
    { label: 'Matches', value: career.matchesPlayed, color: '#fff' },
    { label: `Wins, ${winRate}%`, value: career.wins, color: '#ffd23f' },
    { label: 'Best score', value: career.bestScore, color: '#38bdf8' },
    { label: 'Powers used', value: career.powerCardsActivated, color: '#c9a2ff' },
  ];

  return (
    <Modal
      ariaLabel="Manager Profile, Rooms & Friend Leagues"
      size="lg"
      zLayer="priority"
      onClose={onClose}
      title="Profile"
      panelClassName="sb-pop-wide"
      bodyClassName="p-4 sm:p-6 space-y-4"
      footer={
        <div className="flex items-center justify-between gap-3">
          {activeTab === 'profile' ? (
            <Button
              variant={confirmReset ? 'danger' : 'secondary'}
              size="md"
              leftIcon={<RotateCcw />}
              onClick={handleReset}
            >
              {confirmReset ? 'Tap again to reset' : 'Reset stats'}
            </Button>
          ) : (
            <span className="text-xs text-[#a9c4fb]">
              {activeTab === 'rooms'
                ? 'Save rooms from any lobby or launch one here.'
                : 'Share an invite link so friends join your league table.'}
            </span>
          )}
          <Button variant="gold" size="md" onClick={onClose} className="min-w-32 ml-auto">
            Done
          </Button>
        </div>
      }
    >
      {/* Exclusive Profile Hub Switcher */}
      <div className="sb-segment grid grid-cols-3" role="tablist" aria-label="Profile Sections">
        <button
          type="button"
          role="tab"
          aria-pressed={activeTab === 'profile'}
          onClick={() => setActiveTab('profile')}
        >
          Profile
        </button>
        <button
          type="button"
          role="tab"
          aria-pressed={activeTab === 'rooms'}
          onClick={() => setActiveTab('rooms')}
        >
          Rooms ({savedRooms.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-pressed={activeTab === 'leagues'}
          onClick={() => setActiveTab('leagues')}
        >
          Friend Leagues ({leagues.length})
        </button>
      </div>

      {activeTab === 'profile' && (
        <div className="sb-pop-split !p-0">
          <section className="sb-profile-me">
            <div className="sb-profile-id">
              <span aria-hidden="true">{career.managerName.slice(0, 2).toUpperCase()}</span>
              <div>
                <strong>{career.managerName}</strong>
                <small>Squad Manager</small>
              </div>
            </div>

            <div>
              <label htmlFor="profile-manager-name" className="sb-pop-label">
                Your name
              </label>
              <div className="flex gap-2">
                <input
                  id="profile-manager-name"
                  type="text"
                  maxLength={24}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  className="sb-pop-input flex-1"
                />
                <Button
                  variant="primary"
                  size="md"
                  leftIcon={savedFlag ? <Check /> : undefined}
                  onClick={handleSaveName}
                >
                  {savedFlag ? 'Saved' : 'Save'}
                </Button>
              </div>
            </div>

            {onCreateRoom && (
              <form
                onSubmit={handleCreateRoomSubmit}
                className="rounded-xl border border-[#4c7be0]/40 bg-[#04123a]/80 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#a9c4fb]">
                    Quick Create Room
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Room sport"
                    value={newRoomSport}
                    onChange={(e) => setNewRoomSport(e.target.value as PlayableSport)}
                    className="sb-pop-input !w-full !h-9 text-xs"
                  >
                    {(['soccer', 'cricket', 'nba', 'nfl'] as const).map((s) => (
                      <option key={s} value={s}>
                        {SPORT_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Room mode"
                    value={newRoomMode}
                    onChange={(e) => setNewRoomMode(e.target.value as SharedSportModeId)}
                    className="sb-pop-input !w-full !h-9 text-xs"
                  >
                    {(['mode-mystery', 'mode-auction', 'mode-trivia'] as const).map((m) => (
                      <option key={m} value={m}>
                        {MODE_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={32}
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="Room name (optional)"
                    className="sb-pop-input !h-9 flex-1 text-xs"
                  />
                  <Button type="submit" variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                    Create
                  </Button>
                </div>
              </form>
            )}
          </section>

          <section className="sb-profile-record">
            <dl className="sb-stat-tiles">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dt>{stat.label}</dt>
                  <dd style={{ color: stat.color }}>{stat.value}</dd>
                </div>
              ))}
            </dl>
            <h3 className="sb-pop-label">Last matches</h3>
            {career.history.length === 0 ? (
              <p className="sb-pop-empty">No matches yet</p>
            ) : (
              <ul className="sb-profile-history">
                {career.history.slice(0, 8).map((rec) => (
                  <li key={rec.id}>
                    <b>
                      {rec.rankPosition}/{rec.totalPlayers}
                    </b>
                    <span>{rec.league}</span>
                    <strong>{rec.finalScore} points</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {activeTab === 'rooms' && (
        <div className="space-y-4">
          {onCreateRoom && (
            <form
              onSubmit={handleCreateRoomSubmit}
              className="rounded-xl border border-[#4c7be0]/45 bg-[#04123a]/85 p-3.5 space-y-2.5"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[#a9c4fb]">
                Create Room
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  maxLength={32}
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Room name"
                  aria-label="Room name"
                  className="sb-pop-input !w-full !h-10 sm:col-span-2 text-sm"
                />
                <select
                  aria-label="Sport"
                  value={newRoomSport}
                  onChange={(e) => setNewRoomSport(e.target.value as PlayableSport)}
                  className="sb-pop-input !w-full !h-10 text-sm"
                >
                  {(['soccer', 'cricket', 'nba', 'nfl'] as const).map((s) => (
                    <option key={s} value={s}>
                      {SPORT_LABELS[s]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Game mode"
                  value={newRoomMode}
                  onChange={(e) => setNewRoomMode(e.target.value as SharedSportModeId)}
                  className="sb-pop-input !w-full !h-10 text-sm"
                >
                  {(['mode-mystery', 'mode-auction', 'mode-trivia'] as const).map((m) => (
                    <option key={m} value={m}>
                      {MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
                  Create &amp; Open Room
                </Button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="sb-pop-label !mb-0 flex items-center gap-1.5">
                <Bookmark className="w-4 h-4 text-[#ffd23f]" />
                <span>Saved Rooms</span>
              </h3>
            </div>
            {savedRooms.length === 0 ? (
              <div className="sb-pop-empty text-sm px-4 text-center">
                No saved rooms yet. Open a lobby and press the Save button to keep it here.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {savedRooms.map((saved) => (
                  <div
                    key={saved.id}
                    className="rounded-xl border border-[#4c7be0]/40 bg-[#071a45] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-display text-sm font-extrabold text-white truncate">
                          {saved.roomName}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#ffd23f] px-1.5 py-0.5 rounded bg-[#020a22] border border-[#4c7be0]/35">
                          {saved.code}
                        </span>
                      </div>
                      <div className="text-xs text-[#c3d3f5] mt-0.5">
                        {SPORT_LABELS[saved.sport]} · {MODE_LABELS[saved.modeId]}
                        {saved.sport === 'soccer' ? ` · ${saved.league}` : ''}
                        {saved.seriesLength > 1 ? ` · Bo${saved.seriesLength}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onOpenSavedRoom && (
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
                          onClick={() => {
                            onOpenSavedRoom(saved);
                            onClose();
                          }}
                        >
                          Open
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete saved room ${saved.roomName}`}
                        onClick={() => deleteSavedRoom(saved.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'leagues' && (
        <div className="space-y-4">
          {leagueNotice && (
            <div className="rounded-xl border border-amber-300/60 bg-[#04123a] px-3 py-2 text-xs font-semibold text-amber-200">
              {leagueNotice}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Create Friend League */}
            <form
              onSubmit={handleCreateLeagueSubmit}
              className="rounded-xl border border-[#4c7be0]/45 bg-[#04123a]/85 p-3.5 space-y-2.5"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[#a9c4fb] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#ffd23f]" />
                <span>Create Friend League</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  maxLength={36}
                  value={newLeagueName}
                  onChange={(e) => setNewLeagueName(e.target.value)}
                  placeholder="League name"
                  aria-label="Friend league name"
                  className="sb-pop-input !w-full !h-9 sm:col-span-2 text-xs"
                />
                <select
                  aria-label="League sport"
                  value={newLeagueSport}
                  onChange={(e) => setNewLeagueSport(e.target.value as PlayableSport)}
                  className="sb-pop-input !w-full !h-9 text-xs"
                >
                  {(['soccer', 'cricket', 'nba', 'nfl'] as const).map((s) => (
                    <option key={s} value={s}>
                      {SPORT_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newLeagueFriends}
                  onChange={(e) => setNewLeagueFriends(e.target.value)}
                  placeholder="Friend names (comma separated)"
                  aria-label="Initial friend names"
                  className="sb-pop-input !h-9 flex-1 text-xs"
                />
                <Button type="submit" variant="gold" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                  Create
                </Button>
              </div>
            </form>

            {/* Join Friend League by Link */}
            <form
              onSubmit={handleJoinLeagueSubmit}
              className="rounded-xl border border-[#4c7be0]/45 bg-[#04123a]/85 p-3.5 space-y-2.5 flex flex-col justify-between"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[#a9c4fb] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span>Join Friend League</span>
              </div>
              <div className="text-xs text-[#c3d3f5]">
                Paste a friend&apos;s league invite link to import standings and join on this device.
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinLeagueInput}
                  onChange={(e) => setJoinLeagueInput(e.target.value)}
                  placeholder="Paste invite link..."
                  aria-label="Friend league invite link"
                  className="sb-pop-input !h-9 flex-1 text-xs"
                />
                <Button type="submit" variant="primary" size="sm">
                  Join
                </Button>
              </div>
            </form>
          </div>

          {leagues.length === 0 ? (
            <div className="sb-pop-empty text-sm px-4 text-center">
              No friend leagues yet. Create one above and invite your friends!
            </div>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {leagues.map((league) => (
                <div
                  key={league.id}
                  className="rounded-xl border border-[#4c7be0]/45 bg-[#071a45] p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-display text-base font-extrabold text-white truncate">
                          {league.name}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#ffd23f] px-1.5 py-0.5 rounded bg-[#020a22] border border-[#4c7be0]/35">
                          {SPORT_LABELS[league.sport]}
                        </span>
                      </div>
                      <div className="text-xs text-[#c3d3f5]">
                        {league.members.length} managers · {league.matches.length}{' '}
                        {league.matches.length === 1 ? 'match' : 'matches'} played
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={copiedLeagueId === league.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        onClick={() => void handleCopyLeagueLink(league)}
                      >
                        {copiedLeagueId === league.id ? 'Copied' : 'Invite Link'}
                      </Button>
                      {onStartLeagueMatch && (
                        <Button
                          variant="gold"
                          size="sm"
                          leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
                          onClick={() => {
                            onStartLeagueMatch(league);
                            onClose();
                          }}
                        >
                          Start Match
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete league ${league.name}`}
                        onClick={() => deleteFriendLeague(league.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                      </Button>
                    </div>
                  </div>

                  {/* Standings Table */}
                  <div className="rounded-lg border border-[#4c7be0]/30 bg-[#020a22]/80 overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#4c7be0]/25 text-[#a9c4fb] font-mono">
                        <tr>
                          <th className="px-2.5 py-1.5 w-8">#</th>
                          <th className="px-2.5 py-1.5">Manager</th>
                          <th className="px-2.5 py-1.5 text-right">W</th>
                          <th className="px-2.5 py-1.5 text-right">MP</th>
                          <th className="px-2.5 py-1.5 text-right">Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#4c7be0]/20">
                        {league.members.map((m, idx) => (
                          <tr key={m.id}>
                            <td className="px-2.5 py-1.5 font-mono font-bold text-[#ffd23f] tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-2.5 py-1.5 font-semibold text-white truncate max-w-[140px]">
                              {m.name}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono text-white tabular-nums">
                              {m.wins}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono text-[#c3d3f5] tabular-nums">
                              {m.matches}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono font-bold text-[#38bdf8] tabular-nums">
                              {m.points}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Inline Add Friend */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const draft = (friendDraftByLeague[league.id] ?? '').trim();
                      if (!draft) return;
                      addMemberToFriendLeague(league.id, draft);
                      setFriendDraftByLeague((prev) => ({ ...prev, [league.id]: '' }));
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      maxLength={24}
                      value={friendDraftByLeague[league.id] ?? ''}
                      onChange={(e) =>
                        setFriendDraftByLeague((prev) => ({ ...prev, [league.id]: e.target.value }))
                      }
                      placeholder="Add friend name..."
                      aria-label={`Add friend to ${league.name}`}
                      className="sb-pop-input !h-8 flex-1 text-xs"
                    />
                    <Button type="submit" variant="secondary" size="sm" leftIcon={<UserPlus className="w-3.5 h-3.5" />}>
                      Add Friend
                    </Button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};
