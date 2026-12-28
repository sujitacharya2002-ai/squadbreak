import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './editor.css';
import { PlayerTradingCard, SpecialHeroCard, getShieldTierSpec } from '../../src/components/PlayerTradingCard';
import {
  KIT_CARD_DESIGNS,
  KitCardDesignContext,
  type KitCardColours,
  type KitCardDesign,
  type KitCardDesigns,
  type KitCardPart,
  type KitCardPlacement,
  type KitCardRank,
} from '../../src/data/kitCardDesign';
import { getShowcaseCards, type CardKit } from '../../src/data/showcaseCards';
import type { PlayerCard } from '../../src/data/gddData';

type Shape = CardKit['shape'];
type Selection = KitCardPart | 'card';
type Conference = NonNullable<CardKit['conference']>;
interface Sample {
  card: PlayerCard;
  kit: CardKit;
}

const DRAFT_KEY = 'squadbreak-card-editor-draft';
const RANKS: Array<[KitCardRank, string]> = [
  ['BRONZE', 'Bronze'],
  ['SILVER', 'Silver'],
  ['GOLD', 'Gold'],
  ['ELITE', 'Elite'],
  ['LEGEND', 'Legend'],
  ['HOT', 'Hot Player'],
];
const RANK_POINTS = { BRONZE: 2, SILVER: 3, GOLD: 5, ELITE: 7, LEGEND: 10, HOT: 7 } as const;
const PARTS: Array<[Selection, string]> = [
  ['card', 'Card'],
  ['flag', 'Flag'],
  ['position', 'Position'],
  ['conference', 'Conference'],
  ['jersey', 'Jersey'],
  ['number', 'Number'],
  ['firstName', 'First name'],
  ['name', 'Last name'],
  ['line', 'Line'],
  ['club', 'Team'],
  ['plate', 'Rank plate'],
  ['crown', 'Crown'],
];
const COLOURS: Partial<Record<Selection, Array<[keyof KitCardColours, string]>>> = {
  card: [['frame', 'Frame'], ['background', 'Background']],
  jersey: [['jersey', 'Cloth'], ['trim', 'Trim'], ['piping', 'Thin lines']],
  number: [['number', 'Number'], ['numberEdge', 'Outline']],
  position: [['position', 'Text']],
  firstName: [['name', 'First and last name']],
  name: [['name', 'First and last name']],
  line: [['line', 'Line']],
  club: [['club', 'Text']],
  plate: [['plate', 'Plate'], ['plateText', 'Text']],
};
const CONFERENCES: Record<Shape, Array<[Conference, string, string]>> = {
  basketball: [['EAST', 'East', '#1D4ED8'], ['WEST', 'West', '#C8102E']],
  football: [['AFC', 'AFC', '#C8102E'], ['NFC', 'NFC', '#1D4ED8']],
};
/** The colours that the Hot Player card starts with. */
const HOT_COLOURS: Required<KitCardColours> = {
  frame: '#C084FC', background: '#3B0764', jersey: '#F97316', trim: '#1E0536', piping: '#FEF08A',
  number: '#FFFFFF', numberEdge: '#1E0536', position: '#FFFFFF', name: '#FFFFFF', line: '#FDE047',
  club: '#FFFFFF', plate: '#F59E0B', plateText: '#231002',
};

const startColours = (rank: KitCardRank): Required<KitCardColours> => {
  if (rank === 'HOT') return HOT_COLOURS;
  const spec = getShieldTierSpec(RANK_POINTS[rank]);
  return {
    frame: spec.outerStops[1], background: spec.interiorStops[1], jersey: spec.jerseyStops[1],
    trim: spec.jerseyCollarTrim, piping: spec.jerseyCollarPiping, number: spec.jerseyNumberFill,
    numberEdge: spec.jerseyNumberStroke, position: spec.posColor, name: spec.nameColor, line: spec.dividerColor,
    club: spec.clubColor, plate: spec.footerStops[1], plateText: spec.footerTextColor,
  };
};

const makeSamples = (shape: Shape): Sample[] => {
  const samples = getShowcaseCards(shape === 'basketball' ? 'nba' : 'nfl').map(({ card, kit }) => ({ card, kit: kit! }));
  const [first] = samples;
  // A long name and team show whether the text still fits.
  const [name, team, position, number, conference, nationality] =
    shape === 'basketball'
      ? (['Shai Gilgeous-Alexander', 'Oklahoma City Thunder', 'PG', 2, 'WEST', 'Canada'] as const)
      : (['Amon-Ra St. Brown', 'Detroit Lions', 'WR', 14, 'NFC', 'USA'] as const);
  samples.push({
    card: { ...first.card, variantId: 'long-name', athleteId: 'long-name', name, club: team, fc27Position: position, nationality },
    kit: { shape, number, conference },
  });
  return samples;
};
const SAMPLES: Record<Shape, Sample[]> = { basketball: makeSamples('basketball'), football: makeSamples('football') };

const inRank = (sample: Sample, rank: KitCardRank): PlayerCard => ({
  ...sample.card,
  points: RANK_POINTS[rank],
  tier: (rank === 'HOT' ? 'ELITE' : rank) as PlayerCard['tier'],
});

const Card: React.FC<{ sample: Sample; rank: KitCardRank; small?: boolean }> = ({ sample, rank, small }) => {
  const card = inRank(sample, rank);
  return rank === 'HOT' ? (
    <SpecialHeroCard card={card} kit={sample.kit} interactive={false} />
  ) : (
    <PlayerTradingCard card={card} kit={sample.kit} pitchSize={small} disableInspect />
  );
};

const clean = (value: unknown): KitCardDesigns => {
  const from = (value ?? {}) as Partial<KitCardDesigns>;
  const one = (shape: Shape): KitCardDesign => ({ parts: {}, colours: {}, conferences: {}, ...from[shape] });
  return JSON.parse(JSON.stringify({ basketball: one('basketball'), football: one('football') }));
};
const readDraft = (): KitCardDesigns | null => {
  try {
    const text = window.localStorage.getItem(DRAFT_KEY);
    return text ? clean(JSON.parse(text)) : null;
  } catch {
    return null;
  }
};
const round = (value: number) => Math.round(value * 2) / 2;
const limit = (value: number, most: number) => Math.max(-most, Math.min(most, round(value)));

interface SavedStore {
  doc(path: string): {
    get(): Promise<{ exists: boolean; data(): { design?: string } }>;
    set(data: { design: string; savedAt: string }): Promise<unknown>;
  };
}
const SAVED_PATH = 'designs/current';
const wait = (ms: number) => new Promise<null>((done) => setTimeout(() => done(null), ms));
/** The page's storage. It can turn up some time after the page has loaded. */
const getStore = async (): Promise<SavedStore | null> => {
  for (let tries = 0; tries < 20; tries++) {
    const { claude } = window as { claude?: { use(name: string): Promise<SavedStore | null> } };
    if (claude) return claude.use('db');
    await wait(500);
  }
  return null;
};
let queue: Promise<unknown> = Promise.resolve();
/** Saves one after the other, so that an older design never lands on top of a newer one. */
const store = (designs: KitCardDesigns) => {
  const run = async () => {
    const saved = await Promise.race([getStore(), wait(20000)]);
    if (!saved) throw new Error('storage is not available');
    await saved.doc(SAVED_PATH).set({ design: JSON.stringify(designs), savedAt: new Date().toISOString() });
  };
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
};

const Editor: React.FC = () => {
  const [shape, setShape] = useState<Shape>('basketball');
  const [rank, setRank] = useState<KitCardRank>('GOLD');
  const [player, setPlayer] = useState(0);
  const [selected, setSelected] = useState<Selection>('conference');
  const [allRanks, setAllRanks] = useState(false);
  const [designs, setDesigns] = useState<KitCardDesigns>(() => readDraft() ?? clean(KIT_CARD_DESIGNS));
  const [past, setPast] = useState<KitCardDesigns[]>([]);
  const [future, setFuture] = useState<KitCardDesigns[]>([]);
  const [status, setStatus] = useState('');
  const [copyText, setCopyText] = useState('');
  const touched = useRef(readDraft() !== null);
  const lastEdit = useRef({ key: '', at: 0 });
  const stageRef = useRef<HTMLDivElement>(null);
  const [outline, setOutline] = useState<React.CSSProperties | null>(null);
  const drag = useRef<{ x: number; y: number; from: KitCardPlacement; part: KitCardPart; key: string } | null>(null);

  const design = designs[shape];
  const sample = SAMPLES[shape][player];
  const place: KitCardPlacement = selected === 'card' ? {} : design.parts[selected] ?? {};
  const label = PARTS.find(([id]) => id === selected)![1];

  useEffect(() => {
    getStore()
      .then((store) => store?.doc(SAVED_PATH).get())
      .then((saved) => {
        const text = saved?.exists ? saved.data().design : undefined;
        if (text && !touched.current) setDesigns(clean(JSON.parse(text)));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!touched.current) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(designs));
    } catch {
      // The page still works without a draft
    }
  }, [designs]);

  /** Changes of the same control in quick succession are one step for Undo. */
  const change = useCallback(
    (key: string, edit: (design: KitCardDesign) => void) => {
      const now = Date.now();
      const sameStep = lastEdit.current.key === key && now - lastEdit.current.at < 900;
      lastEdit.current = { key, at: now };
      touched.current = true;
      const next = clean(designs);
      edit(next[shape]);
      if (!sameStep) setPast((steps) => [...steps.slice(-79), designs]);
      setFuture([]);
      setStatus('');
      setCopyText('');
      setDesigns(next);
    },
    [designs, shape]
  );

  const setPlace = (part: KitCardPart, value: KitCardPlacement, key: string) =>
    change(key, (d) => {
      const next = { ...d.parts[part], ...value };
      if (!next.x) delete next.x;
      if (!next.y) delete next.y;
      if (next.size === 1) delete next.size;
      if (!next.hidden) delete next.hidden;
      if (Object.keys(next).length) d.parts[part] = next;
      else delete d.parts[part];
    });

  const nudge = (dx: number, dy: number) => {
    if (selected === 'card') return;
    setPlace(selected, { x: limit((place.x ?? 0) + dx, 200), y: limit((place.y ?? 0) + dy, 300) }, `move-${shape}-${selected}`);
  };

  const step = (back: boolean) => {
    const from = back ? past : future;
    const target = from[from.length - 1];
    if (!target) return;
    lastEdit.current = { key: '', at: 0 };
    touched.current = true;
    (back ? setPast : setFuture)((steps) => steps.slice(0, -1));
    (back ? setFuture : setPast)((steps) => [...steps, designs]);
    setDesigns(target);
    setStatus('');
    setCopyText('');
  };

  const setColour = (field: keyof KitCardColours, value: string | null) =>
    change(`colour-${shape}-${field}-${rank}-${allRanks}`, (d) => {
      for (const [id] of allRanks ? RANKS : RANKS.filter(([r]) => r === rank)) {
        const colours = { ...d.colours[id] };
        if (value) colours[field] = value;
        else delete colours[field];
        if (Object.keys(colours).length) d.colours[id] = colours;
        else delete d.colours[id];
      }
    });

  const reset = () =>
    change(`reset-${Date.now()}`, (d) => {
      if (selected !== 'card') delete d.parts[selected];
      if (selected === 'conference') d.conferences = {};
      for (const [field] of COLOURS[selected] ?? [])
        for (const [id] of allRanks ? RANKS : RANKS.filter(([r]) => r === rank)) {
          delete d.colours[id]?.[field];
          if (d.colours[id] && !Object.keys(d.colours[id]!).length) delete d.colours[id];
        }
    });

  const measure = useCallback(() => {
    const stage = stageRef.current;
    const el = selected !== 'card' && stage?.querySelector(`[data-card-part="${selected}"]`);
    if (!stage || !el) return setOutline(null);
    const a = stage.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    setOutline({ left: b.left - a.left - 4, top: b.top - a.top - 4, width: b.width + 8, height: b.height + 8 });
  }, [selected]);
  useLayoutEffect(measure, [measure, designs, shape, rank, player]);
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    if (stageRef.current) observer.observe(stageRef.current);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [measure]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const area = (box: DOMRect) => box.width * box.height;
    const hit = [...e.currentTarget.querySelectorAll('[data-card-part]')]
      .map((el) => ({ part: el.getAttribute('data-card-part') as KitCardPart, box: el.getBoundingClientRect() }))
      .filter(({ box }) => e.clientX >= box.left - 5 && e.clientX <= box.right + 5 && e.clientY >= box.top - 5 && e.clientY <= box.bottom + 5)
      .sort((a, b) => area(a.box) - area(b.box))[0];
    e.currentTarget.focus({ preventScroll: true });
    setSelected(hit?.part ?? 'card');
    if (!hit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastEdit.current = { key: '', at: 0 };
    drag.current = { x: e.clientX, y: e.clientY, from: design.parts[hit.part] ?? {}, part: hit.part, key: `drag-${hit.part}-${Date.now()}` };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const move = drag.current;
    if (!move) return;
    const dx = e.clientX - move.x;
    const dy = e.clientY - move.y;
    if (lastEdit.current.key !== move.key && Math.hypot(dx, dy) < 4) return;
    // One drag is one Undo step, however long it takes.
    if (lastEdit.current.key === move.key) lastEdit.current.at = Date.now();
    const box = e.currentTarget.getBoundingClientRect();
    setPlace(
      move.part,
      { x: limit((move.from.x ?? 0) + (dx / box.width) * 220, 200), y: limit((move.from.y ?? 0) + (dy / box.height) * 330, 300) },
      move.key
    );
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const by = e.shiftKey ? 5 : 1;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] };
    if (!moves[e.key] || selected === 'card') return;
    e.preventDefault();
    nudge(...moves[e.key]);
  };

  const save = useCallback(async () => {
    setStatus('Saving');
    try {
      await store(designs);
      setStatus('Saved. Write "done" in the thread to put this design in the game.');
    } catch (error) {
      setCopyText(JSON.stringify(designs));
      setStatus(`Saving did not work (${error instanceof Error ? error.message : String(error)}). Copy this text and paste it in the thread.`);
    }
  }, [designs]);

  // Every change saves itself, and so does a draft from an earlier visit.
  useEffect(() => {
    if (!touched.current) return;
    const timer = setTimeout(save, 1200);
    return () => clearTimeout(timer);
  }, [save]);

  const copy = async () => {
    const text = JSON.stringify(designs);
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied. Paste it in the thread.');
    } catch {
      setCopyText(text);
      setStatus('Copy this text and paste it in the thread.');
    }
  };

  const colours = useMemo(() => ({ ...startColours(rank), ...design.colours[rank] }), [rank, design]);
  const fields = COLOURS[selected] ?? [];

  return (
    <KitCardDesignContext.Provider value={designs}>
      <header>
        <h1>Card editor</h1>
        <div className="tabs" role="group" aria-label="Sport">
          {(['basketball', 'football'] as const).map((id) => (
            <button key={id} type="button" aria-pressed={shape === id} onClick={() => setShape(id)}>
              {id === 'basketball' ? 'NBA' : 'NFL'}
            </button>
          ))}
        </div>
        <div className="actions">
          <button type="button" onClick={() => step(true)} disabled={!past.length}>Undo</button>
          <button type="button" onClick={() => step(false)} disabled={!future.length}>Redo</button>
          <button type="button" onClick={copy}>Copy</button>
          <button type="button" className="save" onClick={save}>Save now</button>
        </div>
      </header>
      <p className="status" role="status">{status}</p>
      {copyText && <textarea id="design-text" readOnly value={copyText} aria-label="Your design as text" onFocus={(e) => e.target.select()} />}

      <main>
        <section className="stage" aria-label="Card preview">
          <div
            ref={stageRef}
            className="big"
            tabIndex={0}
            role="application"
            aria-label={`Card. ${label} is selected. Drag it, or move it with the arrow keys.`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={onKeyDown}
          >
            <Card sample={sample} rank={rank} />
            {outline && <span className="outline" style={outline} />}
          </div>
          <label className="player" htmlFor="player">
            Player shown
            <select id="player" value={player} onChange={(e) => setPlayer(Number(e.target.value))}>
              {SAMPLES[shape].map(({ card }, i) => (
                <option key={card.variantId} value={i}>{card.name}</option>
              ))}
            </select>
          </label>
        </section>

        <section className="panel" aria-label="Settings">
          <h2>Part</h2>
          <div className="chips">
            {PARTS.map(([id, name]) => (
              <button
                key={id}
                type="button"
                aria-pressed={selected === id}
                onClick={() => {
                  setSelected(id);
                  if (id === 'crown') setRank('LEGEND');
                }}
              >
                {name}
              </button>
            ))}
          </div>

          {selected !== 'card' && (
            <>
              <h2>{label}: place and size</h2>
              <div className="place">
                <div className="pad">
                  <button type="button" className="up" aria-label="Move up" onClick={() => nudge(0, -1)}>↑</button>
                  <button type="button" className="left" aria-label="Move left" onClick={() => nudge(-1, 0)}>←</button>
                  <button type="button" className="right" aria-label="Move right" onClick={() => nudge(1, 0)}>→</button>
                  <button type="button" className="down" aria-label="Move down" onClick={() => nudge(0, 1)}>↓</button>
                </div>
                <div className="size">
                  <label htmlFor="size">Size <output>{Math.round((place.size ?? 1) * 100)}%</output></label>
                  <input
                    id="size"
                    type="range"
                    min={50}
                    max={180}
                    value={Math.round((place.size ?? 1) * 100)}
                    onChange={(e) => setPlace(selected, { size: Number(e.target.value) / 100 }, `size-${shape}-${selected}`)}
                  />
                  <label className="check" htmlFor="show">
                    <input
                      id="show"
                      type="checkbox"
                      checked={!place.hidden}
                      onChange={(e) => setPlace(selected, { hidden: !e.target.checked }, `show-${Date.now()}`)}
                    />
                    Show on the card
                  </label>
                </div>
              </div>
              <p className="note">
                You can also drag it on the card. Place and size are the same for every {shape === 'basketball' ? 'NBA' : 'NFL'} card.
                {['firstName', 'name', 'club'].includes(selected) && ' Long text still shrinks to fit the card.'}
              </p>
            </>
          )}

          {(fields.length > 0 || selected === 'conference') && (
            <>
              <h2>{label}: colours</h2>
              <div className="colours">
                {selected === 'conference'
                  ? CONFERENCES[shape].map(([id, name, start]) => (
                      <label key={id} htmlFor={`conference-${id}`}>
                        <input
                          id={`conference-${id}`}
                          type="color"
                          value={design.conferences[id] ?? start}
                          onChange={(e) => {
                            const { value } = e.target;
                            change(`conference-${id}`, (d) => {
                              d.conferences[id] = value;
                            });
                          }}
                        />
                        {name}
                      </label>
                    ))
                  : fields.map(([field, name]) => (
                      <label key={field} htmlFor={`colour-${field}`}>
                        <input id={`colour-${field}`} type="color" value={colours[field]} onChange={(e) => setColour(field, e.target.value)} />
                        {name}
                      </label>
                    ))}
              </div>
              {fields.length > 0 && (
                <label className="check" htmlFor="all-ranks">
                  <input id="all-ranks" type="checkbox" checked={allRanks} onChange={(e) => setAllRanks(e.target.checked)} />
                  Use for all ranks, not only {RANKS.find(([id]) => id === rank)![1]}
                </label>
              )}
            </>
          )}
          <div className="resets">
            <button type="button" onClick={reset}>Reset {label.toLowerCase()}</button>
            <button
              type="button"
              onClick={() =>
                change(`reset-all-${Date.now()}`, (d) => {
                  d.parts = {};
                  d.colours = {};
                  d.conferences = {};
                })
              }
            >
              Reset all {shape === 'basketball' ? 'NBA' : 'NFL'} changes
            </button>
          </div>
        </section>
      </main>

      <section className="ranks" aria-label="All ranks">
        <h2>Every rank at match size</h2>
        <p className="note">Press one to edit its colours.</p>
        <div className="row">
          {RANKS.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={rank === id} onClick={() => setRank(id)}>
              <span className="mini"><Card sample={sample} rank={id} small /></span>
              {name}
            </button>
          ))}
        </div>
      </section>
    </KitCardDesignContext.Provider>
  );
};

createRoot(document.getElementById('root')!).render(<Editor />);
