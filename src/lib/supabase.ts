import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { SinglePlayerState, SpMatchHistoryItem } from '../utils/singlePlayerProgression';
import { getManagerRank, loadCareerProfile, type CareerProfile } from '../utils/careerProfile';
import { loadGameSettings, type GameSettings } from '../utils/gameSettings';

const metaEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
const supabaseUrl = (
  metaEnv?.VITE_SUPABASE_URL ||
  metaEnv?.NEXT_PUBLIC_SUPABASE_URL ||
  ''
).trim();
const supabaseAnonKey = (
  metaEnv?.VITE_SUPABASE_PUBLISHABLE_KEY ||
  metaEnv?.VITE_SUPABASE_ANON_KEY ||
  metaEnv?.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  metaEnv?.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  ''
).trim();

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && isValidHttpUrl(supabaseUrl)
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface CloudProfileRow {
  user_id: string;
  manager_name: string;
  level: number;
  xp: number;
  career_rank: string;
  selected_avatar_id?: string | null;
  selected_title?: string | null;
  unlocked_power_cards?: string[] | null;
  equipped_power_cards?: string[] | null;
  state_json: Partial<SinglePlayerState> | null;
  career_json?: Partial<CareerProfile> | null;
  settings_json?: Partial<GameSettings> | null;
  updated_at: string;
}

export async function getCurrentSupabaseUser(): Promise<User | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user ?? null;
}

export async function signInWithSupabaseEmail(
  email: string,
  password: string
): Promise<{ user: User | null; error: string | null }> {
  if (!supabase) {
    return { user: null, error: 'Supabase is not configured in this environment.' };
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { user: null, error: 'Enter both email and password.' };
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (error) {
    return { user: null, error: error.message };
  }
  return { user: data.user ?? null, error: null };
}

export async function signUpWithSupabaseEmail(
  email: string,
  password: string
): Promise<{ user: User | null; needsConfirmation: boolean; error: string | null }> {
  if (!supabase) {
    return { user: null, needsConfirmation: false, error: 'Supabase is not configured in this environment.' };
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || password.length < 6) {
    return { user: null, needsConfirmation: false, error: 'Use a valid email and a password of at least 6 characters.' };
  }
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
  });
  if (error) {
    return { user: null, needsConfirmation: false, error: error.message };
  }
  const needsConfirmation = Boolean(data.user && !data.session);
  return { user: data.user ?? null, needsConfirmation, error: null };
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export function onSupabaseAuthChange(
  cb: (session: Session | null) => void
): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    cb(session);
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

export async function fetchCloudSinglePlayerProfile(): Promise<{
  profile: CloudProfileRow | null;
  error: string | null;
}> {
  if (!supabase) return { profile: null, error: null };
  const user = await getCurrentSupabaseUser();
  if (!user) return { profile: null, error: null };

  const { data, error } = await supabase
    .from('single_player_profiles')
    .select(
      'user_id, manager_name, level, xp, career_rank, selected_avatar_id, selected_title, unlocked_power_cards, equipped_power_cards, state_json, career_json, settings_json, updated_at'
    )
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    return { profile: null, error: error.message };
  }
  return { profile: (data as CloudProfileRow | null) ?? null, error: null };
}

export async function pushCloudSinglePlayerProfile(
  state: SinglePlayerState,
  managerNameOverride?: string
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) return { ok: false, error: null };
  const user = await getCurrentSupabaseUser();
  if (!user) return { ok: false, error: null };

  const career = loadCareerProfile();
  const gameSettings = loadGameSettings();
  const managerName = (managerNameOverride ?? career.managerName ?? 'Manager').trim().slice(0, 32) || 'Manager';
  const rank = getManagerRank(state.xp);

  const { error } = await supabase.from('single_player_profiles').upsert(
    {
      user_id: user.id,
      manager_name: managerName,
      level: state.level,
      xp: state.xp,
      career_rank: rank.title,
      selected_avatar_id: state.selectedAvatarId,
      selected_title: state.selectedTitle,
      unlocked_power_cards: state.unlockedPowerCards,
      equipped_power_cards: state.equippedPowerCards,
      state_json: state,
      career_json: career,
      settings_json: gameSettings,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  // Keep normalized player_collection_cards table synchronized for SQL queries
  const collectionEntries = Object.values(state.collection);
  if (collectionEntries.length > 0) {
    const rows = collectionEntries.map((entry) => ({
      user_id: user.id,
      card_key: entry.key,
      player_name: entry.card.name,
      club: entry.card.club ?? '',
      league: entry.card.league ?? '',
      position: entry.card.position ?? '',
      tier: entry.card.tier ?? 'COMMON',
      points: entry.card.points ?? 0,
      copy_count: Math.max(1, entry.count),
      source: entry.source,
      special_edition_category: entry.specialEditionCategory ?? null,
      edition_label: entry.editionLabel ?? null,
      first_acquired_at: new Date(entry.firstAcquiredAt).toISOString(),
      last_acquired_at: new Date(entry.lastAcquiredAt).toISOString(),
    }));
    await supabase
      .from('player_collection_cards')
      .upsert(rows, { onConflict: 'user_id,card_key' });
  }

  return { ok: true, error: null };
}

export async function recordCloudMatchResult(
  match: SpMatchHistoryItem
): Promise<void> {
  if (!supabase) return;
  const user = await getCurrentSupabaseUser();
  if (!user) return;

  await supabase.from('match_results').upsert(
    {
      user_id: user.id,
      match_id: match.id,
      league: match.league,
      mode_id: match.modeId,
      formation_code: match.formationCode,
      final_score: match.finalScore,
      xp_earned: match.xpEarned,
      won: match.won,
      legal_squad: match.legalSquad,
      played_at: new Date(match.timestamp).toISOString(),
    },
    { onConflict: 'user_id,match_id', ignoreDuplicates: true }
  );
}
