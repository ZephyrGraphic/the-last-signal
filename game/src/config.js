// Core constants, layout geometry, resource economy, and visual palettes for The Last Signal.

export const CANVAS = {
  width: 1280,
  height: 720,
};

export const LAYOUT = {
  hud: { x: 0, y: 0, w: 1280, h: 62 },
  stage: { x: 20, y: 76, w: 836, h: 624 },
  panel: { x: 872, y: 76, w: 388, h: 624 },
};

export const START_RESOURCES = {
  fuel: 100,
  probes: 12,
  data: 0,
};

export const ECONOMY = {
  fuelDistanceDivisor: 40,
  scanProbeCost: 1,
  scanDataReward: 6,
  scoopFuelReward: 25,
  excavateRuinsReward: 15,
  surfaceSiteDataReward: 10,
  fragmentDataReward: 20,
  stationDataCost: 10,
  stationFuelReward: 20,
  stationProbesReward: 3,
  fragmentsNeeded: 3,
};

export const VIEWS = {
  TITLE: 'title',
  MAP: 'map',
  SYSTEM: 'system',
  SURFACE: 'surface',
  END: 'end',
  DRIFT: 'drift',
};

export const PALETTE = {
  bg: '#060a14',
  stageBg: '#09101f',
  panelBg: '#0c1426',
  panelBorder: '#233554',
  panelBorderHi: '#4cc9f0',
  text: '#e6f1ff',
  textMuted: '#8ba3c7',
  textDim: '#52688a',
  cyan: '#4cc9f0',
  teal: '#2ec4b6',
  amber: '#f4a261',
  gold: '#ffd166',
  crimson: '#ef476f',
  emerald: '#52d1a0',
  violet: '#9d7bff',
};

export const PLANET_TYPES = {
  ember: {
    id: 'ember',
    label: 'Ember World',
    landable: true,
    canScoop: false,
    base: '#4a1c1a',
    band: '#b53a24',
    accent: '#ff8c42',
    glow: 'rgba(255, 110, 50, 0.35)',
    skyTop: '#160708',
    skyMid: '#3d1310',
    skyBot: '#8f3018',
    hillFar: '#2e1010',
    hillMid: '#451814',
    hillNear: '#5e2318',
    ground: '#361512',
  },
  ice: {
    id: 'ice',
    label: 'Ice Giant',
    landable: false,
    canScoop: true,
    base: '#1f4e78',
    band: '#6ec4e8',
    accent: '#d4f5ff',
    glow: 'rgba(120, 220, 255, 0.38)',
    skyTop: '#071526',
    skyMid: '#133554',
    skyBot: '#4ea8d4',
    hillFar: '#16354d',
    hillMid: '#214d6e',
    hillNear: '#326d96',
    ground: '#244b69',
  },
  ocean: {
    id: 'ocean',
    label: 'Oceanic World',
    landable: true,
    canScoop: false,
    base: '#0f3669',
    band: '#1f6fb2',
    accent: '#d9f0ff',
    glow: 'rgba(64, 168, 255, 0.35)',
    skyTop: '#06152b',
    skyMid: '#0f3863',
    skyBot: '#4695c4',
    hillFar: '#0d2b4a',
    hillMid: '#16416b',
    hillNear: '#1e5785',
    ground: '#224c63',
  },
  verdant: {
    id: 'verdant',
    label: 'Verdant World',
    landable: true,
    canScoop: false,
    base: '#194d3b',
    band: '#3c9e6c',
    accent: '#9be5aa',
    glow: 'rgba(82, 209, 160, 0.32)',
    skyTop: '#081b21',
    skyMid: '#144247',
    skyBot: '#4e9682',
    hillFar: '#12332c',
    hillMid: '#1c4d3e',
    hillNear: '#296b4f',
    ground: '#224738',
  },
  barren: {
    id: 'barren',
    label: 'Barren Rock',
    landable: true,
    canScoop: false,
    base: '#4d4640',
    band: '#7d7268',
    accent: '#c2b5a7',
    glow: 'rgba(180, 170, 155, 0.22)',
    skyTop: '#08090e',
    skyMid: '#1b1d26',
    skyBot: '#47423e',
    hillFar: '#262426',
    hillMid: '#3b3634',
    hillNear: '#544b45',
    ground: '#3d3733',
  },
  crystal: {
    id: 'crystal',
    label: 'Crystal World',
    landable: true,
    canScoop: false,
    base: '#2e2259',
    band: '#6b4cb8',
    accent: '#d6a4ff',
    glow: 'rgba(175, 120, 255, 0.4)',
    skyTop: '#0b061a',
    skyMid: '#24144a',
    skyBot: '#613c9c',
    hillFar: '#1e123b',
    hillMid: '#311e5e',
    hillNear: '#472c80',
    ground: '#2b1b4f',
  },
};

export const PLANET_TYPE_KEYS = Object.keys(PLANET_TYPES);

// 8 seeded star systems with anchor regions inside the star chart stage (836x624).
export const SYSTEM_BLUEPRINTS = [
  { id: 'helios', name: 'Helios Gate', spectral: 'G2V', color: '#ffe082', bx: 120, by: 340, station: 'Relay Alpha' },
  { id: 'vespera', name: 'Vespera', spectral: 'K4III', color: '#ffb36b', bx: 265, by: 175, station: null },
  { id: 'kallisto', name: 'Kallisto Drift', spectral: 'B3V', color: '#8ad8ff', bx: 285, by: 495, station: null },
  { id: 'cinderfall', name: 'Cinderfall', spectral: 'M1II', color: '#ff7066', bx: 445, by: 260, station: null },
  { id: 'nereid', name: 'Nereid Reach', spectral: 'A2V', color: '#a8f0ff', bx: 485, by: 455, station: 'Outpost Meridian' },
  { id: 'oakhaven', name: 'Oakhaven Rim', spectral: 'F6V', color: '#fff0a8', bx: 615, by: 145, station: null },
  { id: 'shatterglass', name: 'Shatterglass', spectral: 'DA2', color: '#c4a8ff', bx: 650, by: 345, station: null },
  { id: 'erebus', name: 'Erebus Verge', spectral: 'K8IV', color: '#ff9659', bx: 635, by: 530, station: null },
];

export const HAVEN_BLUEPRINT = {
  id: 'haven',
  name: 'CSV Haven',
  spectral: 'BEACON',
  color: '#52f2c8',
  bx: 770,
  by: 245,
};
