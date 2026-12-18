import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cloud, LogIn, LogOut, RefreshCw, UserPlus } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  getCurrentSupabaseUser,
  isSupabaseConfigured,
  onSupabaseAuthChange,
  signInWithSupabaseEmail,
  signOutSupabase,
  signUpWithSupabaseEmail,
} from '../lib/supabase';
import { syncSinglePlayerWithSupabase } from '../utils/singlePlayerProgression';

export const SupabaseAccountCard: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'SIGN_IN' | 'SIGN_UP'>('SIGN_IN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'emerald' | 'amber' } | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    getCurrentSupabaseUser().then((u) => {
      if (active) setUser(u);
    });
    const unsub = onSupabaseAuthChange((session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (authMode === 'SIGN_IN') {
        const res = await signInWithSupabaseEmail(email, password);
        if (res.error) {
          setFeedback({ text: res.error, tone: 'amber' });
        } else {
          setPassword('');
          const syncRes = await syncSinglePlayerWithSupabase();
          setFeedback({
            text: syncRes.ok
              ? 'Signed in and Single Player career synced.'
              : syncRes.error ?? 'Signed in successfully.',
            tone: 'emerald',
          });
        }
      } else {
        const res = await signUpWithSupabaseEmail(email, password);
        if (res.error) {
          setFeedback({ text: res.error, tone: 'amber' });
        } else if (res.needsConfirmation) {
          setPassword('');
          setFeedback({
            text: 'Account created! Check your email to confirm before signing in.',
            tone: 'emerald',
          });
        } else {
          setPassword('');
          await syncSinglePlayerWithSupabase();
          setFeedback({
            text: 'Account created and Single Player career backed up to the cloud.',
            tone: 'emerald',
          });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleManualSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await syncSinglePlayerWithSupabase();
      if (res.ok) {
        setFeedback({
          text:
            res.direction === 'pulled'
              ? 'Loaded latest career progress from cloud.'
              : 'Saved current career progress to cloud.',
          tone: 'emerald',
        });
      } else {
        setFeedback({
          text: res.error ?? 'Unable to sync right now. Your local save is safe.',
          tone: 'amber',
        });
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await signOutSupabase();
      setFeedback({ text: 'Signed out. Progress continues saving locally.', tone: 'emerald' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-blue-400/35 bg-[#041033]/90 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          <Cloud className="w-4 h-4 text-blue-300 shrink-0" />
          <div>
            <div className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-blue-300">
              Supabase Cloud Save
            </div>
            <h3 className="font-display text-sm sm:text-base font-extrabold text-white leading-tight">
              Cross-Device Career Sync
            </h3>
          </div>
        </div>
        {user && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/45 bg-blue-500/15 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-blue-200">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>Cloud Active</span>
          </span>
        )}
      </div>

      {!isSupabaseConfigured ? (
        <p className="text-xs text-slate-300 leading-relaxed">
          Your Single Player level, challenges, Power Cards, and player collection are saved on this device right now. Once you add your Supabase environment variables in your deployment settings and run the SQL schema, players can sign in here to sync careers across devices.
        </p>
      ) : user ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-400">Signed in as</div>
            <div className="font-mono text-xs sm:text-sm font-bold text-white truncate">
              {user.email}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncing}
              onClick={handleManualSync}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-blue-600 text-white font-display text-xs font-extrabold hover:bg-blue-500 disabled:opacity-60 cursor-pointer whitespace-nowrap shadow-md"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing…' : 'Sync Now'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-white/20 bg-black/35 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleAuthSubmit} className="space-y-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAuthMode('SIGN_IN');
                setFeedback(null);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                authMode === 'SIGN_IN'
                  ? 'bg-blue-600 text-white'
                  : 'border border-white/15 bg-black/30 text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('SIGN_UP');
                setFeedback(null);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                authMode === 'SIGN_UP'
                  ? 'bg-blue-600 text-white'
                  : 'border border-white/15 bg-black/30 text-slate-300 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="sm:col-span-5 h-9 rounded-xl border border-white/20 bg-black/35 px-3 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-400"
            />
            <input
              type="password"
              required
              minLength={6}
              autoComplete={authMode === 'SIGN_IN' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (6+ characters)"
              className="sm:col-span-4 h-9 rounded-xl border border-white/20 bg-black/35 px-3 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-400"
            />
            <button
              type="submit"
              disabled={busy}
              className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-blue-600 text-white font-display text-xs font-extrabold hover:bg-blue-500 disabled:opacity-60 cursor-pointer whitespace-nowrap shadow-md"
            >
              {authMode === 'SIGN_IN' ? (
                <>
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>{busy ? 'Signing in…' : 'Sign In'}</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>{busy ? 'Creating…' : 'Create Account'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
            feedback.tone === 'emerald'
              ? 'border-blue-400/45 bg-blue-500/15 text-blue-100'
              : 'border-amber-400/45 bg-amber-500/15 text-amber-100'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
};
