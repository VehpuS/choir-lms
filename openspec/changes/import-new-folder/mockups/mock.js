const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (d, s = 22) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const FOLDER = '<path d="M3 7V5.5h6L11 8h10v11H3z"/>';
const I = {
  find: svg('<circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 5 5"/>', 20),
  up: svg('<path d="m5 15 7-6.5L19 15"/>', 16),
  down: svg('<path d="m5 9 7 6.5L19 9"/>', 16),
  sum: svg(
    '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 9.5h6M9 13h6M9 16.5h4"/>',
    20,
  ),
  back: svg('<path d="M14.5 5 8 12l6.5 7"/>', 20),
  next: svg('<path d="m9 5 6.5 7L9 19"/>', 16),
  folder: svg(FOLDER),
  plus: svg(FOLDER + '<path d="M12 11v5M9.5 13.5h5"/>', 18),
  x: svg('<path d="m6 6 12 12M18 6 6 18"/>', 16),
  note: svg(
    '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    20,
  ),
  user: svg(
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5c2-4 9-4 11 0"/>',
    22,
  ),
};
const OWN = 'Imported Spring concert 2026-12-29';
const ITEMS = [
  { n: 'Ubi caritas', p: 'My Drive / Choir', folder: 1, t: 4, r: 0 },
  { n: 'Warm-up scales', p: 'My Drive / Choir', folder: 1, t: 3, r: 1 },
  { n: 'Hallelujah alto.mp3', p: 'My Drive / Choir', folder: 0, t: 1, r: 0 },
  {
    n: 'Sicut cervus alto.mp3',
    p: 'Shared with me / Section',
    folder: 0,
    t: 1,
    r: 0,
  },
];
const make = (kind, over) => ({
  kind,
  tree: {
    Library: [
      'Choir 2026',
      'Concerts',
      'Lessons',
      'Section leaders',
      'Warm-ups',
    ],
    'Choir 2026': ['Autumn', 'Spring'],
    Concerts: ['Christmas 2025'],
  },
  path: ['Library'],
  dest: null,
  naming: false,
  name: '',
  clash: '',
  done: '',
  open: false,
  busy: false,
  flat: false,
  items: ITEMS,
  lay: 'phone',
  ...over,
});
const here = (s) => s.path[s.path.length - 1];
const chrome = (s) => `
  <div><div class="nav"><button class="back" data-do="back" aria-label="${s.path.length > 1 ? 'Back' : 'Already at root'}" ${s.path.length > 1 ? '' : 'disabled'}>${I.back}</button>
  <div><div class="k">${esc(s.path.length > 1 ? s.path[s.path.length - 2] : 'Library')}</div><div class="nt">${esc(here(s))}</div></div>${s.lay === 'land' ? `<span class="ib" style="margin-left:auto">${I.find}</span>` : ''}</div></div>
  ${s.path.length > 1 ? `<div class="crumb">${s.path.map((p, i) => (i < s.path.length - 1 ? `<button data-do="jump" data-i="${i}">${esc(p)}</button><i>/</i>` : `<span>${esc(p)}</span>`)).join('')}</div>` : ''}
  ${
    s.lay === 'land'
      ? ''
      : `<div class="search">${s.path.length > 1 ? 'Search this folder' : 'Search the whole library'}</div>
  <div><div class="k">Recent</div><div class="chips"><button class="chip ${here(s) === 'Concerts' ? 'on' : ''}" data-do="recent">Concerts</button></div></div>`
  }`;
const rows = (s) =>
  (s.tree[here(s)] ?? [])
    .map(
      (f) =>
        `<button class="f" data-do="folder" data-f="${esc(f)}">${I.folder}<span>${esc(f)}</span>${I.next}</button>`,
    )
    .join('') ||
  `<div class="empty">No folders here.${s.kind === 'now' ? '' : ` ${s.kind === 'sheet' ? 'Add' : s.kind === 'c' ? 'Choose' : 'Import'} here, or make a new folder.`}</div>`;
const card = (
  s,
) => `<div class="card ${s.clash ? 'w' : ''}"><div class="ct">${s.clash ? 'Could not create folder' : 'New folder'}</div>
  <div class="cm">${s.clash ? `An item named “${esc(s.clash)}” already exists in this folder.` : `Inside ${esc(here(s))}.`}</div>
  <input aria-label="Folder name" placeholder="Folder name" value="${esc(s.name)}" maxlength="60">
  <div class="r"><button class="b" data-do="cancel">Cancel</button>${s.clash ? `<button class="b" data-do="use">Use “${esc(s.clash)} Copy”</button>` : ''}<button class="b a" data-do="create" ${s.name.trim() ? '' : 'disabled'}>Create</button></div></div>`;
const newButton =
  '<button class="b" data-do="new">' + I.plus + 'New folder</button>';
const sheet = (
  s,
) => `<div class="behind">Library</div><div class="sheet"><div class="grab"></div>
  <div><div class="k">Add “Spring concert”</div><div class="st">Choose a folder</div></div>
  ${
    s.done
      ? `<div class="list done">Added in ${esc(s.done)}.</div><div class="r n"><button class="b fill" data-do="reset">Start again</button></div>`
      : `
  ${chrome(s)}<div class="list">${rows(s)}</div>
  ${s.naming ? card(s) : ''}
  <div class="note">The import goes in its own folder here, “${OWN}”. Your existing folders and tracks are not changed.</div>
  ${s.naming ? '' : newButton}
  <div class="r n"><button class="b" data-do="reset">Cancel</button><button class="b a fill" data-do="add">Add here</button></div>`
  }</div>`;
const count = (l, n) =>
  `<div class="c ${n ? '' : 'z'}"><span>${l}</span><span>${n}</span></div>`;
const totals = (s) => {
  const t = s.items.reduce((n, i) => n + i.t, 0),
    r = s.items.reduce((n, i) => n + i.r, 0);
  return {
    folders: s.flat ? 0 : s.items.filter((i) => i.folder).length,
    fresh: t - r,
    reused: r,
  };
};
const n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`;
const line = (s) => {
  const t = totals(s);
  return (
    n(t.fresh, 'new track') +
    (t.folders ? `, ${n(t.folders, 'new folder')}` : '') +
    (t.reused ? `, ${t.reused} reused` : '')
  );
};
const counts = (s) => {
  const t = totals(s);
  return `<div>${count('Folders to create', t.folders)}${count('New tracks', t.fresh)}${count('Reused tracks', t.reused)}${count('Already in destination', 0)}${count('Unsupported files skipped', 0)}${count('Overlapping selections collapsed', 0)}</div>`;
};
const structure = (s) =>
  s.items.some((i) => i.folder)
    ? `<div class="sec"><div class="k">Folder structure</div><div class="m"><button class="${s.flat ? '' : 'on'}" aria-pressed="${!s.flat}" data-do="keep">Preserve structure</button><button class="${s.flat ? 'on' : ''}" aria-pressed="${s.flat}" data-do="flat">Flatten</button></div></div>`
    : '';
const items = (s) =>
  `<div class="sec"><div class="k">Selected items</div><div>${s.items.map((i, k) => `<div class="item ${k ? '' : 'x'}">${i.folder ? I.folder : I.note}<div><b>${esc(i.n)}</b><small>${esc(i.p)}</small></div><button class="ib" data-do="drop" data-i="${k}" aria-label="Remove ${esc(i.n)} from selection">${I.x}</button></div>`).join('')}</div></div>`;
const summary = (s) =>
  `<div class="sec"><div class="k">Import summary</div>${counts(s)}</div>`;
const details = (s) => summary(s) + structure(s) + items(s);
const head = (s, extra = '') =>
  `<div class="hd"><div class="dt">Review import</div>${extra}<span class="ib">${I.user}</span></div>`;
const foot = (s, label, off) =>
  `<div class="foot"><button class="b" data-do="reset">Back</button><button class="b" data-do="reset">Cancel</button><button class="b a fill" data-do="add" ${off ? 'disabled' : ''}>${label}</button></div>`;
const nav = (s, inner) =>
  s.lay === 'land'
    ? `<div class="rail"><span>Library</span><span class="on">Add</span><span>Recents</span><span>Tools</span></div><div class="main">${inner}</div>`
    : `<div class="main">${inner}</div><div class="tabs"><span>Library</span><span class="on">Add</span><span>Recents</span><span>Practice tools</span></div>`;
const finish = (s) =>
  `<div class="scr">${head(s)}<div class="mid done">Imported to ${esc(s.done)}.</div></div><div class="foot"><button class="b fill a" data-do="reset">Start again</button></div>`;
const browse = (s) => `${chrome(s)}<div class="list">${rows(s)}</div>`;
const A = (s) => {
  const wide = s.lay !== 'phone';
  const bar = s.busy
    ? `<div class="sum"><i class="spin"></i><div><b>Calculating import summary</b><small>1 of 2 folders</small></div></div>`
    : `<button class="sum" data-do="open" data-toggle aria-expanded="${s.open}"><div><b>${line(s)}</b><small>${n(s.items.length, 'item')} selected</small></div><em>${s.open ? `Hide ${I.down}` : `Details ${I.up}`}</em></button>`;
  const low =
    (s.naming ? card(s) : '') + (wide ? '' : bar) + (s.naming ? '' : newButton);
  return `<div class="scr">${head(s)}${
    wide
      ? `<div class="cols"><div class="mid">${browse(s)}${low}</div><div class="side">${details(s)}</div></div>`
      : `<div class="mid">${s.open ? `<div class="det">${details(s)}</div>` : browse(s)}</div>${low}`
  }</div>${foot(s, 'Import here', s.busy)}`;
};
const B = (
  s,
) => `<div class="scr">${head(s, `<button class="ib ${s.open ? 'on' : ''}" data-do="open" data-toggle aria-expanded="${s.open}" aria-label="Import summary, ${n(s.items.length, 'item')} selected">${I.sum}<span class="badge">${s.items.length}</span></button>`)}
  <div class="mid">${browse(s)}</div>${s.naming ? card(s) : newButton}</div>${foot(s, 'Import here')}`;
const popup = (s) =>
  !s.open
    ? ''
    : s.lay === 'desktop'
      ? `<div class="pop" role="dialog" aria-label="Import summary">${details(s)}</div>`
      : `<button class="scrim" data-do="shut" aria-label="Close"></button><div class="sheet fitc" role="dialog" aria-label="Import summary"><div class="grab"></div><div class="st">Import summary</div><div class="det">${counts(s)}${structure(s)}${items(s)}</div><button class="b" data-do="shut">Done</button></div>`;
const C = (s) => {
  const d = s.dest ?? ['Library'];
  return `<div class="page">${head(s)}<div class="twoc">
  <div class="sec"><div class="k">Library destination</div><button class="into" data-do="open" data-toggle>${I.folder}<div><b>${esc(d[d.length - 1])}</b><small>${esc(d.length > 1 ? d.slice(0, -1).join(' / ') : 'Top of your library')}</small></div><em>Change</em>${I.next}</button></div>
  ${structure(s)}${summary(s)}${items(s)}</div></div>${foot(s, 'Confirm import')}`;
};
const chooser = (s) =>
  !s.open
    ? ''
    : `<button class="scrim" data-do="shut" aria-label="Close"></button><div class="sheet"><div class="grab"></div>
  <div><div class="k">Import ${n(s.items.length, 'item')}</div><div class="st">Choose a folder</div></div>${browse(s)}${s.naming ? card(s) : newButton}
  <div class="r n"><button class="b" data-do="shut">Cancel</button><button class="b a fill" data-do="set">Choose here</button></div></div>`;
const now = (s) =>
  `<div class="page">${head(s)}${items(s)}<div class="sec dest"><div class="k">Library destination</div>${chrome(s)}<div class="list" style="height:240px;flex:none">${rows(s)}</div></div>${structure(s)}${summary(s)}</div>${foot(s, 'Confirm import')}`;
const empty = `<div class="scr"><div class="mid note">Nothing is selected, so the app goes back to Add.</div></div><div class="foot"><button class="b fill a" data-do="reset">Start again</button></div>`;
const draw = (s) => {
  if (s.kind === 'sheet') return sheet(s);
  if (s.done) return nav(s, finish(s));
  if (!s.items.length) return nav(s, empty);
  const over = s.kind === 'b' ? popup(s) : s.kind === 'c' ? chooser(s) : '';
  return nav(s, { a: A, b: B, c: C, now }[s.kind](s)) + over;
};
const at = (kind, o) =>
  make(kind, {
    path: ['Library', 'Concerts'],
    dest: ['Library', 'Concerts'],
    ...o,
  });
const naming = { naming: true, name: 'Spring concert' };
const opened = (kind, o) => {
  const s = at(kind, o);
  s.tree.Concerts = ['Christmas 2025', 'Spring concert'];
  s.path = ['Library', 'Concerts', 'Spring concert'];
  return s;
};
const FRAMES = [
  ['a', 'phone', 'The summary is one line', () => make('a')],
  ['a', 'phone', 'Press Details', () => make('a', { open: true })],
  ['a', 'phone', 'New folder, as in Move', () => at('a', naming)],
  [
    'a',
    'phone',
    'While it reads the Drive folders',
    () => make('a', { busy: true }),
  ],
  ['al', 'land', 'Phone on its side', () => make('a')],
  ['ad', 'desktop', 'Computer', () => make('a')],
  ['b', 'phone', 'The icon counts your items', () => make('b')],
  ['b', 'phone', 'Press the icon', () => make('b', { open: true })],
  ['b', 'phone', 'New folder, as in Move', () => at('b', naming)],
  ['bl', 'land', 'Phone on its side', () => make('b')],
  [
    'bd',
    'desktop',
    'Computer, with the summary open',
    () => make('b', { open: true }),
  ],
  ['c', 'phone', 'The folder is one row', () => at('c')],
  ['c', 'phone', 'Press Change', () => at('c', { open: true })],
  [
    'c',
    'phone',
    'New folder, in the same sheet',
    () => at('c', { open: true, ...naming }),
  ],
  ['cl', 'land', 'Phone on its side', () => at('c')],
  ['cd', 'desktop', 'Computer', () => at('c')],
  ['n', 'phone', 'Top of the page', () => make('now')],
  ['n', 'phone', 'Scrolled down to the summary', () => make('now'), 640],
  ['s', 'phone', 'New folder, above the actions', () => make('sheet')],
  ['s', 'phone', 'Name it', () => at('sheet', naming)],
  ['s', 'phone', 'It opens, ready for Add here', () => opened('sheet')],
  [
    's',
    'phone',
    'A name already in use',
    () => make('sheet', { naming: true, name: 'Concerts', clash: 'Concerts' }),
  ],
  ['sd', 'desktop', 'Computer', () => at('sheet', naming)],
];
if (typeof module !== 'undefined') module.exports = { FRAMES, draw, make };
if (typeof document !== 'undefined') {
  const all = [];
  const WIDTH = { phone: 390, land: 844, desktop: 1440 },
    LEAST = { phone: 0, land: 620, desktop: 760 };
  FRAMES.forEach(([host, lay, label, init, scroll = 0]) => {
    const fig = document.createElement('figure');
    fig.innerHTML = `<figcaption>${esc(label)}</figcaption><div class="app ${lay}"></div>`;
    document.getElementById(host).append(fig);
    const el = fig.lastElementChild;
    let s;
    const paint = (top) => {
      const at = top ?? el.querySelector('.page')?.scrollTop ?? 0;
      el.innerHTML = draw(s);
      const page = el.querySelector('.page');
      if (page) page.scrollTop = at;
    };
    const start = () => {
      s = { ...init(), lay };
      paint(scroll);
    };
    const fit = () => {
      const room = Math.max(
        LEAST[lay],
        document.getElementById(host).clientWidth - 40,
      );
      el.style.zoom = Math.min(1, room / WIDTH[lay]);
    };
    const clear = () => {
      s.naming = false;
      s.name = s.clash = '';
    };
    const add = (name) => {
      const v = name.trim();
      if (!v) return;
      const list = (s.tree[here(s)] ??= []);
      if (list.some((x) => x.toLowerCase() === v.toLowerCase())) {
        s.clash = v;
        s.name = v;
        paint();
        return;
      }
      list.push(v);
      list.sort();
      s.path = [...s.path, v];
      clear();
      paint();
    };
    const move = (p) => {
      s.path = p;
      clear();
      paint();
    };
    const shut = () => {
      s.open = false;
      clear();
      if (s.kind === 'c') s.path = s.dest ?? ['Library'];
      paint();
    };
    const DO = {
      back: () => move(s.path.slice(0, -1)),
      jump: (b) => move(s.path.slice(0, +b.dataset.i + 1)),
      folder: (b) => move([...s.path, b.dataset.f]),
      recent: () => move(['Library', 'Concerts']),
      open: () => {
        if (s.open) return shut();
        s.open = true;
        paint();
      },
      shut,
      set: () => {
        s.dest = s.path;
        shut();
      },
      new: () => {
        s.naming = true;
        if (s.kind === 'a') s.open = false;
        paint();
        el.querySelector('.card input').focus({ preventScroll: true });
      },
      cancel: () => {
        clear();
        paint();
      },
      create: () => add(s.name),
      use: () => add(`${s.clash} Copy`),
      keep: () => {
        s.flat = false;
        paint();
      },
      flat: () => {
        s.flat = true;
        paint();
      },
      drop: (b) => {
        s.items = s.items.filter((_, k) => k !== +b.dataset.i);
        paint();
      },
      add: () => {
        s.done = (s.kind === 'c' ? (s.dest ?? ['Library']) : s.path).join(
          ' / ',
        );
        s.open = false;
        paint(0);
      },
      reset: start,
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]');
      if (b && !b.disabled) DO[b.dataset.do](b);
    });
    el.addEventListener('input', (e) => {
      s.name = e.target.value;
      el.querySelector('[data-do=create]').disabled = !s.name.trim();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('input')) add(s.name);
      if (e.key === 'Escape') {
        if (s.naming) DO.cancel();
        else if (s.open) shut();
      }
    });
    fit();
    start();
    all.push(fit);
  });
  addEventListener('resize', () => all.forEach((f) => f()));
}
