/* ---------- Version 26: one set of line icons, drawn here, in the tab bar's style ---------- */
// 24 x 24, round caps and joins, stroke only (the stylesheet sets the stroke). Original drawings, no brand artwork.
// Emoji stay where they are personal or celebratory: avatars, badges, celebrations.
const ICONS = {
  lift: 'M4 9.5v5M7 6.5v11M17 6.5v11M20 9.5v5M7 12h10',
  express: 'M13 3 5.5 13H11l-1 8 7.5-10H12z',
  cardio: 'M3 12.5h4l2.2-5.5 4.300 11 2.300-5.500H21',
  recovery: 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7.5-7.5',
  rest: 'M19.5 14.500A8 8 0 1 1 9.500 4.500a6.500 6.500 0 0 0 10 10z',
  work: 'M4 8h16v11H4zM9 8V5.5h6V8M4 13h16',
  stretch: 'M12 3.800a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM4.500 9.500 12 11l7.500-1.500M12 11v4l-3.500 5.500M12 15l3.500 5.500',
  core: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 11.800v.400',
  sauna: 'M7.500 20c-1.800-2 1.800-3.500 0-5.500s1.800-3.500 0-5.500M12 20c-1.800-2 1.800-3.500 0-5.500s1.800-3.500 0-5.500M16.500 20c-1.800-2 1.800-3.500 0-5.500s1.800-3.500 0-5.500M7.500 5.500V4M12 5.500V4M16.500 5.500V4',
  pool: 'M3 16c2 0 2.200-1.500 4.500-1.500S9.800 16 12 16s2.200-1.500 4.500-1.500S19 16 21 16M3 20c2 0 2.200-1.500 4.500-1.500S9.800 20 12 20s2.200-1.500 4.500-1.500S19 20 21 20M8 13V6a2 2 0 0 1 4 0M15 13V6a2 2 0 0 0-3 0M8 9h7',
  track: 'M8 5.500h8a6.500 6.500 0 0 1 0 13H8a6.500 6.500 0 0 1 0-13zM8 9.500h8a2.500 2.500 0 0 1 0 5H8a2.500 2.500 0 0 1 0-5z',
  water: 'M12 3.500c3.500 4.500 6 7.800 6 10.800a6 6 0 0 1-12 0C6 11.300 8.500 8 12 3.500z',
  food: 'M5 3.500v4a2.200 2.200 0 0 0 4.400 0v-4M7.200 3.500v17M17.500 20.500v-17c-2 1.400-3 3.800-3 7v2.500h3',
  sleep: 'M3 18.500V6.500M3 13.500h18v5M21 18.500V15a3 3 0 0 0-3-3h-7.500v1.500M6.500 10a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200z',
  walk: 'M13.500 3.500a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200zM8 12l3-3.500 3.500 2 3 .5M11 8.500 10 14l3 2.500 1 4.500M10 14l-2.500 6.500',
  bike: 'M6 12.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM18 12.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM6 16l3.500-7h5.500L18 16M9.500 9 12.500 16H18M13 6h3',
  mind: 'M12 20c-4.200 0-7.500-3-7.500-6.500 3 0 5.500 1.200 7.500 3.500 2-2.300 4.500-3.500 7.500-3.500 0 3.500-3.300 6.500-7.500 6.500zM12 17c-2-3.200-2-7.200 0-11.500 2 4.300 2 8.300 0 11.500z',
  home: 'M4 11.500 12 5l8 6.500M6.500 9.500V19h11V9.500M10 19v-5h4v5',
  plan: 'M4.500 6h15v13.500h-15zM4.500 10.500h15M8.500 3.500v4M15.500 3.500v4',
  timer: 'M12 21a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15zM12 9.500v4l2.500 1.500M10 3h4M18.500 6.500l1.200-1.200',
  whistle: 'M3 8.5h11.5a5.5 5.5 0 1 1-5.5 5.5v-2H3zM14.5 12.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM18.5 9.8l2.2-2.2',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5',
  heart: 'M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z',
  flag: 'M5 21V4M5 4h13l-2.500 4L18 12H5',
  check: 'M5 12.500 9.500 17 19 7',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  group: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.500 19.500c.600-3 2.800-4.500 5.500-4.500s4.900 1.500 5.500 4.500M16 11a2.500 2.500 0 1 0 0-5M17.500 14.800c1.700.500 2.700 2 3 4.200',
  kettlebell: 'M8.500 9.500a3.500 3.500 0 0 1 7 0M6.500 14a5.500 5.500 0 1 0 11 0c0-1.700-.700-3.300-1.800-4.500H8.300C7.200 10.700 6.500 12.300 6.500 14z',
  camera: 'M4 8h3l1.500-2h7L17 8h3v11H4zM12 10.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  watch: 'M8 6h8v12H8zM9.500 6l.500-2.500h4L14.500 6M9.500 18l.500 2.500h4l.500-2.500M12 10v2.500l1.500 1',
  ball: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM4 12h16M12 4c-2.500 2.200-2.500 13.800 0 16M12 4c2.500 2.200 2.500 13.800 0 16',
  dance: 'M14 3.500a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200zM8 9.500l4.500-1.500 3 3.500 3-1M12.500 8l-1 6 3.500 2-1 4.500M11.500 14l-4.500 2.500',
  row: 'M3 18h18M6 18l3-6h6l3 6M12 12V5M9.500 7.500h5',
  stairs: 'M4 19h4v-4h4v-4h4V7h4',
  more: 'M12 5v14M5 12h14',
  shuffle: 'M4 7h3c4 0 6 10 10 10h3M4 17h3c1.600 0 2.800-1.600 3.800-3.500M13.200 9.500C14.200 8 15.300 7 17 7h3M18 4.500 20.500 7 18 9.500M18 14.500l2.500 2.500-2.500 2.500',
  thumbup: 'M7 11v8.500H4.500V11zM7 11l4-7c1.500 0 2.500 1 2.200 2.600L12.700 10H18a2 2 0 0 1 2 2.300l-1.200 5.500a2.200 2.200 0 0 1-2.200 1.700H7',
  thumbdown: 'M7 13V4.500H4.500V13zM7 13l4 7c1.500 0 2.500-1 2.200-2.600L12.700 14H18a2 2 0 0 0 2-2.300l-1.200-5.500A2.200 2.200 0 0 0 16.600 4.500H7',
  good: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM8.500 13.500c1.800 2.200 5.200 2.200 7 0M9.300 9.500v.500M14.700 9.500v.500',
  okay: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 14.500h6M9.300 9.500v.500M14.700 9.500v.500',
  rough: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM8.500 15.500c1.800-2 5.200-2 7 0M9.300 9.500v.500M14.700 9.500v.500',
  low: 'M12 9a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 4v2M4.500 12.500h2M17.500 12.500h2M6.700 7.200l1.400 1.400M17.300 7.200l-1.400 1.400M4 19.500h16',
  strong: 'M5 14c0-3 2-5 4-5.500L10 5l3 .500-.500 3c2.500.500 4 2.500 4 5.500M5 14c3 2 7.500 2 11.500 0M5 14v3.500h11.500V14'
};
const icon = (name, cls) => '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + (ICONS[name] || ICONS.more) + '"/></svg>';
// which icon each activity uses (by key, then by its category)
const ACT_ICON = {
  walkeasy: 'walk', walkdinner: 'walk', walktread: 'walk', walkpair: 'group', walkerrand: 'walk', walkbrisk: 'walk', walkpark: 'walk',
  chairyoga: 'stretch', necksh: 'stretch', hipsback: 'stretch', foamroll: 'recovery', yoga: 'mind',
  recbike: 'bike', swim: 'pool', bike: 'bike', elliptical: 'cardio', row: 'row', dance: 'dance',
  bwbasics: 'strong', bands: 'strong', machines: 'lift', lightdb: 'lift', corebasics: 'core', pilates: 'core', balance: 'stretch',
  taichi: 'mind', mindful: 'mind', breathe: 'mind', yard: 'home', clean: 'home', stairs: 'stairs', outing: 'walk', other: 'edit',
  hptrack: 'track', hprun: 'track', hpswim: 'pool', hppool: 'pool', hpbike: 'bike', hpcircuit: 'lift', hpbball: 'ball', hpcourt: 'ball',
  hpbodypump: 'group', hpcycle: 'group', hphiit: 'group', hpzumba: 'group', hpyoga: 'group', hppilates: 'group', hpaqua: 'group', hpreformer: 'core',
  hpsauna: 'sauna', hpsteam: 'sauna', hpwhirl: 'pool'
};
const CAT_ICON = { walk: 'walk', mobility: 'stretch', cardio: 'cardio', strength: 'lift', mind: 'mind', life: 'home', healthplex: 'track' };
