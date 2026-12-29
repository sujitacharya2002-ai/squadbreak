{
/* The scenes are the real arena, taken from the game with capture.cjs. An edit is kept in percent of the
 * screen, so that one change fits the laptop and the phone screen. */
const $ = (id) => document.getElementById(id);
const DRAFT = 'squadbreak-arena-editor-draft';
const SAVED = 'designs/current';
const MODES = [['auction', 'Auction'], ['bid', 'Live bidding'], ['mystery', 'Mystery'], ['trivia', 'Trivia']];
const SIZES = [['laptop', 'Laptop'], ['phone', 'Phone']];
const SCREEN = { laptop: [1280, 720, 'wide'], phone: [844, 390, 'phone'] };
const ALL = ['auction', 'bid', 'mystery', 'trivia'];

const panel = [
  ['head', 'Header', '.sb-auction-panel-hdr', 'background'],
  ['headText', 'Header text', '.sb-auction-panel-hdr-title', 'color'],
  ['back', 'Background', '', 'background', ':scope > :last-child'],
  ['edge', 'Border', '', 'border-color'],
];
const self = [['back', 'Background', '', 'background'], ['edge', 'Border', '', 'border-color']];
/* id, name, where it is, on which screens, how it resizes (box: width and height, scale: size), colours */
const PARTS = [
  ['topbar', 'Top bar', '.sb-auction-topbar', ALL, 'box', self],
  ['players', 'Player names', '.sb-auction-participants-bar', ALL, 'box', []],
  ['points', 'Squad points', '.sb-auction-left > :nth-child(1)', ALL, 'box', [...self, ['text', 'Number', ':scope > div', 'color']]],
  ['objectives', 'Objectives', '.sb-auction-left > :nth-child(2)', ALL, 'box', panel],
  ['hot', 'Hot Player box', '.sb-auction-left > :nth-child(3)', ALL, 'box', panel],
  ['hotCard', 'Hot Player card', '.sb-auction-left > :nth-child(3) .sb-auction-card-stage > *', ALL, 'scale', []],
  ['mates', 'Hot teammates', '.sb-auction-left > :nth-child(4)', ALL, 'box', panel],
  ['pitch', 'Cricket ground', '.sb-pitch-stage', ALL, 'box', [
    ['grass', 'Grass', '.cric-field > rect:nth-of-type(1)', 'fill'],
    ['stripes', 'Grass stripes', '.cric-field > g:nth-of-type(1)', 'fill'],
    ['strip', 'Pitch', '.cric-field > rect:nth-of-type(2)', 'fill'],
    ['lines', 'Boundary', '.cric-field > g:nth-of-type(2)', 'stroke'],
    ['edge', 'Border', '', 'border-color'],
  ]],
  ['cards', 'All player cards', '.cric-zone > div > *', ALL, 'scale', []],
  ...['Top order', 'Middle order', 'Lower order'].map((name, i) => [
    `row${i + 1}`, `${name} cards`, `.cric-zone:nth-child(${i + 1}) > div`, ALL, 'scale', [['zone', 'Zone', `.cric-zone:nth-child(${i + 1})`, '--zone']],
  ]),
  ...['Top order', 'Middle order', 'Lower order'].map((name, i) => [
    `label${i + 1}`, `${name} name`, `.cric-zone:nth-child(${i + 1}) > span`, ALL, 'box', [['back', 'Background', '', 'background'], ['text', 'Text', '', 'color']],
  ]),
  ['plan', 'Squad plan name', '.sb-auction-formation-tag', ALL, 'scale', [['back', 'Background', '', 'background'], ['text', 'Text', '', 'color']]],
  ['power', 'Power card box', '.sb-auction-center > :nth-child(2)', ALL, 'box', self],
  ['powerCards', 'All power cards', '.sb-auction-power-slot', ALL, 'scale', []],
  ['roulette', 'Transfer Roulette', '.abl-bar--roulette', ['auction'], 'box', [['back', 'Background', '', 'background'], ['text', 'Text', '', 'color']]],
  ['deck', "Player's deck", '.sb-auction-deck-panel', ['auction'], 'box', panel],
  ['deckCard', 'Deck card', '.sb-auction-deck-panel .sb-auction-card-stage > *', ['auction'], 'scale', []],
  ['discard', 'Open discard and bid', '.sb-auction-discard-panel', ['auction'], 'box', panel],
  ['bidding', 'Live bidding box', '.sb-auction-bidding-panel', ['bid'], 'box', self],
  ['lot', 'Card on sale', '.sb-auction-lot-card', ['bid'], 'scale', []],
  ['bidControls', 'Bid buttons', '.sb-auction-bid-controls', ['bid'], 'scale', []],
  ['bidders', 'Bidders', '.sb-auction-bidder-grid', ['bid'], 'scale', []],
  ['abilities', 'Hot Rush and Snatch', '.sb-mystery-ability-row', ['mystery'], 'box', []],
  ['decks', 'Four decks', '.sb-auction-right > :nth-child(2)', ['mystery'], 'box', panel],
  ['open', 'Open discard', '.sb-auction-right > :nth-child(3)', ['mystery'], 'box', panel],
  ['openCard', 'Open discard card', '.sb-auction-right > :nth-child(3) .sb-auction-card-stage > *', ['mystery'], 'scale', []],
  ['trivia', 'Trivia box', '.trv-panel', ['trivia'], 'box', [['head', 'Header', '.trv-hdr', 'background'], ...self]],
  ['lifelines', 'Hint and other helpers', '.trv-lifelines', ['trivia'], 'scale', []],
  ['whistle', 'Final Whistle', '.sb-auction-right > :last-child', ALL, 'box', [
    ['back', 'Background', ':scope > *', 'background'], ['edge', 'Border', ':scope > *', 'border-color'], ['text', 'Text', ':scope > *', 'color'],
  ]],
].map(([id, name, at, modes, kind, colours]) => ({ id, name, at, modes, kind, colours }));
const VIEWS = MODES.flatMap(([m]) => SIZES.map(([s]) => `${m}-${s}`));

const copyOf = (value) => JSON.parse(JSON.stringify(value));
const clean = (value) => Object.fromEntries(VIEWS.map((v) => [v, value?.[v] && typeof value[v] === 'object' ? copyOf(value[v]) : {}]));
const readDraft = () => { try { const t = localStorage.getItem(DRAFT); return t && clean(JSON.parse(t)); } catch { return null; } };

let mode = 'auction', size = 'laptop', picked = 'pitch', everywhere = true;
let design = clean(), past = [], future = [], touched = false, last = { key: '', at: 0 };
let zoom = 1, loadedView = '', drag = null;
const scenes = {}, found = new Map();
const view = () => `${mode}-${size}`;
const part = (id = picked) => PARTS.find((p) => p.id === id);
const here = () => PARTS.filter((p) => p.modes.includes(mode) && found.has(p.id));
const edit = () => design[view()][picked] ?? {};
const say = (text) => { $('status').textContent = text; };

/* ---------- Showing the design ---------- */
const inside = (el, at) => (at ? [...el.querySelectorAll(at)] : [el]);
const colourNodes = (p, colour) => {
  const [, , at, , also] = colour;
  if (at.startsWith('.cric-zone')) return [...$('scene').querySelectorAll(at)];
  return found.get(p.id).els.flatMap(({ el }) => [...inside(el, at), ...(also ? inside(el, also) : [])]);
};
const paint = () => {
  const [W, H] = SCREEN[size];
  for (const [el, css] of found.get('*')) el.style.cssText = css;
  for (const p of here()) {
    const e = design[view()][p.id];
    if (!e) continue;
    for (const { el, w, h, mr, mb } of found.get(p.id).els) {
      const set = (name, value) => el.style.setProperty(name, value, 'important');
      if (e.x || e.y) set('translate', `${((e.x ?? 0) * W) / 100}px ${((e.y ?? 0) * H) / 100}px`);
      if (e.x || e.y || e.w || e.h || e.size) { set('z-index', '20'); if (getComputedStyle(el).position === 'static') set('position', 'relative'); }
      if (e.size) set('scale', String(e.size));
      // The part grows without pushing its neighbours
      if (e.w) { const d = Math.max(16 - w, (e.w * W) / 100); set('width', `${w + d}px`); set('min-width', '0'); set('max-width', 'none'); set('margin-right', `${mr - d}px`); }
      if (e.h) { const d = Math.max(16 - h, (e.h * H) / 100); set('height', `${h + d}px`); set('min-height', '0'); set('max-height', 'none'); set('margin-bottom', `${mb - d}px`); }
      if (e.hidden) set('visibility', 'hidden');
      if (e.hidden) for (const child of el.querySelectorAll('*')) { if (!found.get('*').has(child)) found.get('*').set(child, child.style.cssText); child.style.setProperty('visibility', 'hidden', 'important'); }
    }
    for (const colour of p.colours) {
      const value = e.colours?.[colour[0]];
      if (!value) continue;
      for (const el of colourNodes(p, colour)) {
        el.style.setProperty(colour[3], value, 'important');
        if (colour[3] === 'color') for (const child of el.querySelectorAll('*')) { if (!found.get('*').has(child)) found.get('*').set(child, child.style.cssText); child.style.setProperty('color', value, 'important'); }
      }
    }
  }
  outline();
};
const boxOf = (p) => {
  // A row of cards has no height of its own
  const boxes = (found.get(p.id)?.els ?? []).flatMap(({ el }) => (el.offsetHeight === 0 ? [...el.children] : [el])).map((el) => el.getBoundingClientRect()).filter((b) => b.width && b.height);
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map((b) => b.left)), top = Math.min(...boxes.map((b) => b.top));
  return { left, top, width: Math.max(...boxes.map((b) => b.right)) - left, height: Math.max(...boxes.map((b) => b.bottom)) - top };
};
const outline = () => {
  const box = boxOf(part()), stage = $('stage').getBoundingClientRect(), o = $('outline');
  o.hidden = !box;
  if (!box) return;
  // Stays inside the picture, so that the handles can always be reached
  const l = Math.max(2, box.left - stage.left - 3), t = Math.max(2, box.top - stage.top - 3);
  const r = Math.min(stage.width - 10, box.left - stage.left + box.width + 3), b = Math.min(stage.height - 10, box.top - stage.top + box.height + 3);
  Object.assign(o.style, { left: `${l}px`, top: `${t}px`, width: `${Math.max(12, r - l)}px`, height: `${Math.max(12, b - t)}px` });
  o.classList.toggle('scales', part().kind === 'scale');
};

const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const hex = (value) => {
  if (!value) return null;
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = '#010203';
  canvas.fillStyle = value;
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
  return a < 20 ? null : `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
};
const colourNow = (p, colour) => {
  const el = colourNodes(p, colour)[0];
  if (!el) return null;
  const style = getComputedStyle(el), prop = colour[3];
  if (prop.startsWith('--')) return hex(style.getPropertyValue(prop).trim());
  if (prop === 'border-color') return hex(style.borderTopColor) ?? '#000000';
  if (prop === 'background') return hex(style.backgroundImage.match(/(?:rgba?|oklab|oklch|color)\([^)]*\)/)?.[0]) ?? hex(style.backgroundColor) ?? '#071948';
  return hex(style.getPropertyValue(prop)) ?? '#ffffff';
};

/* ---------- The controls ---------- */
const slider = (id, name, value, min, max, unit, key, base) => {
  const wrap = document.createElement('div');
  const label = document.createElement('label'), out = document.createElement('span'), input = document.createElement('input');
  label.htmlFor = id;
  label.append(name, out);
  Object.assign(input, { type: 'range', id, min, max, step: 0.5, value });
  const show = () => { out.textContent = `${Number(input.value) > 0 && !base ? '+' : ''}${input.value}${unit}`; };
  show();
  input.addEventListener('input', () => { show(); change(`${key}-${picked}`, (e) => { e[key] = base ? Number(input.value) / 100 : Number(input.value); }, false); });
  wrap.append(label, input);
  return wrap;
};
const controls = () => {
  const list = here();
  if (!list.some((p) => p.id === picked)) picked = 'pitch';
  $('part').replaceChildren(...list.map((p) => new Option(p.name + (design[view()][p.id]?.hidden ? ' (hidden)' : ''), p.id, false, p.id === picked)));
  const p = part(), e = edit();
  $('sliders').replaceChildren(
    ...(p.kind === 'scale'
      ? [slider('size', 'Size', Math.round((e.size ?? 1) * 100), 40, 200, '%', 'size', true)]
      : [slider('width', 'Width', e.w ?? 0, -60, 60, '%', 'w'), slider('height', 'Height', e.h ?? 0, -80, 80, '%', 'h')])
  );
  $('hide').checked = !!e.hidden;
  $('colours').replaceChildren(...p.colours.filter((c) => colourNodes(p, c).length).map((c) => {
    const label = document.createElement('label'), input = document.createElement('input');
    Object.assign(input, { type: 'color', id: `colour-${c[0]}`, value: e.colours?.[c[0]] ?? colourNow(p, c) ?? '#ffffff' });
    input.addEventListener('input', () => change(`colour-${c[0]}-${picked}`, (d) => { d.colours = { ...d.colours, [c[0]]: input.value }; }, false));
    label.append(input, c[1]);
    return label;
  }));
  buttons();
};
const buttons = () => {
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
  for (const [box, now] of [['modes', mode], ['sizes', size]])
    for (const b of $(box).children) b.setAttribute('aria-pressed', String(b.dataset.id === now));
};

/* ---------- Changing the design ---------- */
const keep = () => {
  try { localStorage.setItem(DRAFT, JSON.stringify(design)); } catch { /* works without a draft */ }
  saveSoon();
};
/* Every change saves itself a moment later, so that nothing depends on the button. */
let soon = 0;
const saveSoon = () => { clearTimeout(soon); soon = setTimeout(save, 1200); };
const tidy = (e) => {
  for (const k of ['x', 'y', 'w', 'h']) { if (e[k] !== undefined) e[k] = Math.round(e[k] * 100) / 100; if (!e[k]) delete e[k]; }
  if (e.size !== undefined) e.size = Math.round(e.size * 1000) / 1000;
  if (e.size === 1 || !e.size) delete e.size;
  if (!e.hidden) delete e.hidden;
  if (e.colours && !Object.keys(e.colours).length) delete e.colours;
};
const viewsOf = (id) => (everywhere ? VIEWS.filter((v) => part(id).modes.includes(v.split('-')[0])) : [view()]);
/* Quick changes of one control are one step for Undo. */
const remember = (key) => {
  const now = Date.now(), same = key && last.key === key && now - last.at < 900;
  last = { key, at: now };
  if (!same) { past.push(copyOf(design)); if (past.length > 80) past.shift(); }
  future = [];
  touched = true;
  $('design-text').hidden = true;
  say('Saving soon.');
};
const change = (key, fn, redraw = true) => {
  remember(key);
  // The part gets the same look on every chosen screen
  const next = copyOf(edit());
  fn(next);
  tidy(next);
  for (const v of viewsOf(picked)) {
    if (Object.keys(next).length) design[v][picked] = copyOf(next);
    else delete design[v][picked];
  }
  paint(); keep();
  if (redraw) controls(); else buttons();
};
const step = (from, to) => {
  if (!from.length) return;
  to.push(copyOf(design));
  design = from.pop();
  last = { key: '', at: 0 };
  touched = true;
  $('design-text').hidden = true;
  say('Saving soon.');
  paint(); keep(); controls();
};
const limit = (n, most) => Math.max(-most, Math.min(most, n));
const nudge = (dx, dy) => change(`move-${picked}`, (e) => { e.x = limit((e.x ?? 0) + dx, 100); e.y = limit((e.y ?? 0) + dy, 100); });

/* ---------- The picture ---------- */
const fit = () => {
  const [W, H] = SCREEN[size], stage = $('stage');
  zoom = stage.clientWidth / W;
  stage.style.height = `${H * zoom}px`;
  Object.assign($('scene').style, { width: `${W}px`, height: `${H}px`, transform: `scale(${zoom})` });
  if (found.size) outline();
};
const show = async () => {
  const name = view(), [W, H, screen] = SCREEN[size];
  buttons();
  if (loadedView === name) return;
  loadedView = name;
  try {
    scenes[name] ??= fetch(`./scenes/${name}.html`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.text(); });
    const html = await scenes[name];
    if (loadedView !== name) return;
    const root = document.documentElement;
    root.dataset.screen = screen;
    for (const [k, v] of Object.entries({ vw: W / 100, sw: W / 100, vh: H / 100, sh: H / 100 })) root.style.setProperty(`--${k}`, `${v}px`);
    for (const k of ['top', 'right', 'bottom', 'left']) root.style.setProperty(`--sb-safe-${k}`, '0px');
    for (const k of ['z', 'cq-fix', 'cq-fix-small', 'cq-fix-large']) root.style.setProperty(`--${k}`, '1');
    found.clear();
    // The scene file is part of this page: it holds no text from anyone else
    $('scene').innerHTML = html;
    fit();
    await document.fonts?.ready;
    if (loadedView !== name) return;
    const styles = new Map();
    for (const el of $('scene').querySelectorAll('*')) if (el.hasAttribute('style')) styles.set(el, el.style.cssText);
    found.set('*', styles);
    for (const p of PARTS) {
      if (!p.modes.includes(mode)) continue;
      const els = [...$('scene').querySelectorAll(p.at)].map((el) => {
        const s = getComputedStyle(el);
        return { el, w: el.offsetWidth, h: el.offsetHeight, mr: parseFloat(s.marginRight) || 0, mb: parseFloat(s.marginBottom) || 0 };
      });
      if (!els.length) continue;
      found.set(p.id, { els });
      for (const { el } of els) for (const node of [el, ...p.colours.flatMap((c) => colourNodes(p, c))]) if (!styles.has(node)) styles.set(node, node.style.cssText);
    }
    paint(); controls();
  } catch (error) {
    delete scenes[name];
    loadedView = '';
    say(`This screen did not load (${error.message}). Open it again.`);
  }
};

const stage = $('stage');
stage.addEventListener('pointerdown', (ev) => {
  if (!found.size || drag) return;
  const handle = ev.target.dataset?.handle;
  if (!handle) {
    const hit = here()
      .filter((p) => !['cards', 'powerCards'].includes(p.id))
      .map((p) => ({ id: p.id, box: boxOf(p) }))
      .filter(({ box }) => box && ev.clientX >= box.left && ev.clientX <= box.left + box.width && ev.clientY >= box.top && ev.clientY <= box.top + box.height)
      .sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height);
    if (!hit.length) return;
    // A part that is already selected stays selected, so that "All player cards" can be dragged too
    if (!(['cards', 'powerCards'].includes(picked) && hit.some((h) => h.id === (picked === 'cards' ? 'pitch' : 'power')))) picked = hit[0].id;
    else if (!['row1', 'row2', 'row3', 'power'].includes(hit[0].id)) picked = hit[0].id;
    controls(); outline();
  }
  stage.focus({ preventScroll: true });
  stage.setPointerCapture(ev.pointerId);
  drag = { x: ev.clientX, y: ev.clientY, handle, from: copyOf(edit()), box: boxOf(part()), moved: false, pointer: ev.pointerId };
});
stage.addEventListener('pointermove', (ev) => {
  if (!drag || ev.pointerId !== drag.pointer) return;
  const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  const [W, H] = SCREEN[size], px = (dx / zoom / W) * 100, py = (dy / zoom / H) * 100, { from, handle, box } = drag;
  if (!drag.moved) last = { key: '', at: 0 };
  else last.at = Date.now();
  drag.moved = true;
  change('drag', (e) => {
    if (!handle) { e.x = limit((from.x ?? 0) + px, 100); e.y = limit((from.y ?? 0) + py, 100); }
    else if (part().kind === 'scale') e.size = Math.max(0.4, Math.min(2, (from.size ?? 1) * (1 + (dx / box.width + dy / box.height))));
    else {
      if (handle !== 'bottom') e.w = limit((from.w ?? 0) + px, 100);
      if (handle !== 'right') e.h = limit((from.h ?? 0) + py, 100);
    }
  }, false);
});
for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, (ev) => {
  if (!drag || ev.pointerId !== drag.pointer) return;
  if (drag.moved) controls();
  drag = null;
  last = { key: '', at: 0 };
});
stage.addEventListener('keydown', (ev) => {
  const by = ev.shiftKey ? 2 : 0.25;
  const move = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[ev.key];
  if (!move) return;
  ev.preventDefault();
  nudge(...move);
});
addEventListener('keydown', (ev) => {
  if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== 'z') return;
  ev.preventDefault();
  if (ev.shiftKey) step(future, past); else step(past, future);
});

/* ---------- Saving ---------- */
const wait = (ms) => new Promise((done) => setTimeout(() => done(null), ms));
let store = null;
const getStore = () => (store ??= (async () => {
  for (let i = 0; i < 20 && !self_claude(); i++) await wait(500);
  return self_claude() ? self_claude().use('db') : null;
})());
const self_claude = () => window.claude;
let queue = Promise.resolve();
const save = () => {
  const text = JSON.stringify(design);
  clearTimeout(soon);
  $('save').disabled = true;
  say('Saving');
  queue = queue.then(async () => {
    try {
      const db = await Promise.race([getStore(), wait(20000)]);
      if (!db) throw new Error('storage is not available');
      const done = await Promise.race([db.doc(SAVED).set({ design: text, savedAt: new Date().toISOString() }).then(() => true), wait(15000)]);
      if (!done) throw new Error('no answer');
      try { localStorage.setItem(`${DRAFT}-saved`, text); } catch { /* it only saves once more next time */ }
      if (JSON.stringify(design) === text) say('Saved. Write "done" in the thread to put this design in the game.');
    } catch (error) {
      store = null;
      $('design-text').value = text;
      $('design-text').hidden = false;
      say(`Saving did not work (${error.message}). Copy this text and paste it in the thread.`);
    }
    $('save').disabled = false;
  });
};

$('modes').append(...MODES.map(([id, name]) => Object.assign(document.createElement('button'), { type: 'button', textContent: name, onclick: () => { mode = id; show(); } })));
$('sizes').append(...SIZES.map(([id, name]) => Object.assign(document.createElement('button'), { type: 'button', textContent: name, onclick: () => { size = id; show(); } })));
[...$('modes').children].forEach((b, i) => { b.dataset.id = MODES[i][0]; });
[...$('sizes').children].forEach((b, i) => { b.dataset.id = SIZES[i][0]; });
$('part').addEventListener('change', () => { picked = $('part').value; controls(); outline(); });
for (const b of document.querySelectorAll('[data-move]')) b.addEventListener('click', () => nudge(...b.dataset.move.split(',').map((n) => n / 2)));
$('hide').addEventListener('change', () => change('', (e) => { e.hidden = $('hide').checked; }));
$('scope-all').addEventListener('change', () => { everywhere = true; });
$('scope-one').addEventListener('change', () => { everywhere = false; });
$('undo').addEventListener('click', () => step(past, future));
$('redo').addEventListener('click', () => step(future, past));
$('reset-part').addEventListener('click', () => change('', (e) => { for (const k of Object.keys(e)) delete e[k]; }));
$('reset-all').addEventListener('click', () => { remember(''); design = clean(); paint(); keep(); controls(); say('Everything is back to the current game. Undo brings your design back.'); });
$('save').addEventListener('click', save);
$('copy').addEventListener('click', async () => {
  $('design-text').value = JSON.stringify(design);
  $('design-text').hidden = false;
  try { await navigator.clipboard.writeText($('design-text').value); say('Copied. Paste it in the thread.'); } catch { say('Copy this text and paste it in the thread.'); }
});
new ResizeObserver(fit).observe(stage);

const start = (state) => {
  const draft = readDraft();
  if (state?.design || draft) { design = clean(state?.design ?? draft); touched = true; }
  if (state) { mode = MODES.some(([m]) => m === state.mode) ? state.mode : mode; size = SCREEN[state.size] ? state.size : size; picked = part(state.picked) ? state.picked : picked; everywhere = state.everywhere !== false; $(everywhere ? 'scope-all' : 'scope-one').checked = true; }
  show();
  let savedHere = '';
  try { savedHere = localStorage.getItem(`${DRAFT}-saved`); } catch { /* no draft either */ }
  // Changes from an earlier visit that never reached the storage
  if (touched && JSON.stringify(design) !== savedHere) save();
  // A design saved from another device shows only where nothing was changed yet
  getStore().then((db) => db?.doc(SAVED).get()).then((saved) => {
    const text = saved?.exists && saved.data().design;
    if (text && !touched) { design = clean(JSON.parse(text)); if (found.size) { paint(); controls(); } say('This is the design you saved.'); }
  }).catch(() => {});
};
const hot = window.claude?.hot;
hot?.snapshot(() => ({ design, mode, size, picked, everywhere }));
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
