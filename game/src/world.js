// Galaxy generation, deterministic state machine, resource math, and Captain's Log for The Last Signal.

import {
  ECONOMY,
  HAVEN_BLUEPRINT,
  PLANET_TYPE_KEYS,
  PLANET_TYPES,
  START_RESOURCES,
  SYSTEM_BLUEPRINTS,
  VIEWS,
} from './config.js';
import { createRng } from './random.js';

const ROMAN = ['I', 'II', 'III', 'IV'];

const SCAN_DISCOVERIES = {
  ember: [
    'Magma vents emit rhythmic thermal pulses along the equatorial rift.',
    'Basalt spires shield a buried survey relay melted by ancient lava flows.',
    'Sulfide geysers coat obsidian ridges in reflective mineral glass.',
  ],
  ice: [
    'Upper atmosphere rich in deuterium-3; ideal for orbital fuel scooping.',
    'Cryo-plumes erupt from the southern band, venting harvestable hydrogen.',
    'Dense methane-ice rings trail faint ionised wakes into orbit.',
  ],
  ocean: [
    'Global abyssal sea hides a sunken metallic hull on the continental shelf.',
    'Bioluminescent currents trace geometric patterns across the twilight belt.',
    'High-altitude storm cells part around a lone volcanic atoll.',
  ],
  verdant: [
    'Canopy spores resonate at 420 MHz, echoing an old colony transponder.',
    'Terraced highland ruins overlook a mist-filled river delta.',
    'Dense lichen forests grow around corroded titanium landing struts.',
  ],
  barren: [
    'Impact basin preserves clear rover tracks leading toward a ridge bunker.',
    'Regolith dust covers a fractured solar array stamped with Haven markings.',
    'Hollow lava tubes beneath the crater rim show artificial bracing.',
  ],
  crystal: [
    'Quartz-iron monoliths amplify faint subspace carrier waves.',
    'Refractive caverns store residual charge from an orbital drop-pod.',
    'Prismatic salt flats hum with harmonics from a buried antenna.',
  ],
};

const SURFACE_SITES = [
  { name: 'Crashed Drop-Pod', finding: 'Recovered black-box telemetry from an early Haven scout pod.' },
  { name: 'Collapsed Relay', finding: 'Extracted encrypted star-drift charts from an intact memory core.' },
  { name: 'Weathered Cairn', finding: 'Found stamped alloy plates marking an emergency cache.' },
  { name: 'Fissure Outcrop', finding: 'Sampled rare isotope veins with high astrogation value.' },
  { name: 'Silent Monolith', finding: 'Recorded harmonic echoes matching colony navigation protocols.' },
  { name: 'Survey Cache', finding: 'Salvaged intact telemetry drives from a forgotten expedition.' },
];

const FRAGMENT_LORE = [
  {
    siteName: 'Beacon Alpha-1',
    title: 'SIGNAL FRAGMENT 1/3 DECODED',
    detail: 'Carrier bearing locked: Haven entered cryo-drift past the outer rim.',
  },
  {
    siteName: 'Beacon Beta-2',
    title: 'SIGNAL FRAGMENT 2/3 DECODED',
    detail: 'Temporal drift corrected: distress loop originated 14 light-years spinward.',
  },
  {
    siteName: 'Beacon Gamma-3',
    title: 'SIGNAL FRAGMENT 3/3 DECODED',
    detail: 'Full triangulation achieved! CSV Haven coordinates plotted on Star Map.',
  },
];

export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function travelFuelCost(fromSys, toSys) {
  if (!fromSys || !toSys || fromSys.id === toSys.id) return 0;
  return Math.ceil(distanceBetween(fromSys, toSys) / ECONOMY.fuelDistanceDivisor);
}

function generateGalaxy(seed) {
  const rng = createRng(seed);
  const systems = SYSTEM_BLUEPRINTS.map((bp, index) => {
    const jitterX = index === 0 ? 0 : rng.int(-16, 16);
    const jitterY = index === 0 ? 0 : rng.int(-16, 16);
    const x = Math.max(70, Math.min(765, bp.bx + jitterX));
    const y = Math.max(85, Math.min(540, bp.by + jitterY));
    const planetCount = rng.int(2, 4);
    const planets = [];

    for (let p = 0; p < planetCount; p += 1) {
      const typeKey = rng.pick(PLANET_TYPE_KEYS);
      const type = PLANET_TYPES[typeKey];
      const hasRuins = type.landable && rng.next() < 0.45;
      const orbitRadius = 120 + p * 125 + rng.int(-12, 12);
      const orbitAngle = rng.range(-0.55, 0.55);
      const radius = typeKey === 'ice' ? rng.int(34, 42) : rng.int(22, 32);
      const siteCount = type.landable ? rng.int(1, 2) : 0;
      const sites = [];

      if (siteCount > 0) {
        const chosenSites = rng.shuffle(SURFACE_SITES).slice(0, siteCount);
        for (let s = 0; s < siteCount; s += 1) {
          const tpl = chosenSites[s];
          const sx = siteCount === 1 ? rng.int(440, 620) : s === 0 ? rng.int(330, 460) : rng.int(570, 720);
          sites.push({
            id: `${bp.id}-p${p}-s${s}`,
            name: tpl.name,
            finding: tpl.finding,
            x: sx,
            excavated: false,
            fragmentIndex: null,
            givesProbe: rng.next() < 0.25,
          });
        }
      }

      planets.push({
        id: `${bp.id}-p${p}`,
        name: `${bp.name.split(' ')[0]} ${ROMAN[p]}`,
        type: typeKey,
        orbitRadius,
        orbitAngle,
        radius,
        seed: rng.int(1, 999999),
        scanned: false,
        discoveryText: rng.pick(SCAN_DISCOVERIES[typeKey]),
        landable: type.landable,
        canScoop: type.canScoop,
        scoopAvailable: type.canScoop,
        hasRuins,
        ruinsExcavated: false,
        sites,
        hasFragment: false,
        fragmentFound: false,
      });
    }

    return {
      id: bp.id,
      name: bp.name,
      spectral: bp.spectral,
      color: bp.color,
      x,
      y,
      station: bp.station,
      visited: index === 0,
      isHaven: false,
      revealed: true,
      planets,
      hasBeaconFragment: false,
    };
  });

  // Guarantee at least 3 ice giants across the galaxy for scooping reliability.
  let iceCount = systems.reduce((acc, s) => acc + s.planets.filter((p) => p.type === 'ice').length, 0);
  const iceCandidateIndices = [0, 2, 4, 7];
  for (let i = 0; i < iceCandidateIndices.length && iceCount < 3; i += 1) {
    const sys = systems[iceCandidateIndices[i]];
    if (!sys.planets.some((p) => p.type === 'ice')) {
      const target = sys.planets[sys.planets.length - 1];
      target.type = 'ice';
      target.landable = false;
      target.canScoop = true;
      target.scoopAvailable = true;
      target.hasRuins = false;
      target.sites = [];
      target.radius = 38;
      target.discoveryText = rng.pick(SCAN_DISCOVERIES.ice);
      iceCount += 1;
    }
  }

  // Guarantee every non-starting system has at least one landable planet.
  for (let i = 1; i < systems.length; i += 1) {
    const sys = systems[i];
    if (!sys.planets.some((p) => p.landable)) {
      const p = sys.planets[0];
      p.type = 'barren';
      p.landable = true;
      p.canScoop = false;
      p.scoopAvailable = false;
      p.hasRuins = true;
      p.sites = [
        {
          id: `${sys.id}-p0-s0`,
          name: SURFACE_SITES[0].name,
          finding: SURFACE_SITES[0].finding,
          x: 520,
          excavated: false,
          fragmentIndex: null,
          givesProbe: false,
        },
      ];
      p.discoveryText = rng.pick(SCAN_DISCOVERIES.barren);
    }
  }

  // Place exactly 3 signal fragments in 3 distinct non-starting systems.
  const beaconSystems = rng.shuffle(systems.slice(1)).slice(0, ECONOMY.fragmentsNeeded);
  beaconSystems.forEach((sys, idx) => {
    const fragNum = idx + 1;
    const landablePlanets = sys.planets.filter((p) => p.landable);
    const chosenPlanet = rng.pick(landablePlanets);
    const chosenSite = chosenPlanet.sites[chosenPlanet.sites.length - 1];
    const lore = FRAGMENT_LORE[idx];

    sys.hasBeaconFragment = true;
    chosenPlanet.hasFragment = true;
    chosenSite.fragmentIndex = fragNum;
    chosenSite.name = lore.siteName;
    chosenSite.finding = lore.detail;
    chosenSite.givesProbe = false;
  });

  // Add the 9th system: CSV Haven (hidden until all 3 fragments are collected).
  systems.push({
    id: HAVEN_BLUEPRINT.id,
    name: HAVEN_BLUEPRINT.name,
    spectral: HAVEN_BLUEPRINT.spectral,
    color: HAVEN_BLUEPRINT.color,
    x: HAVEN_BLUEPRINT.bx,
    y: HAVEN_BLUEPRINT.by,
    station: null,
    visited: false,
    isHaven: true,
    revealed: false,
    planets: [],
    hasBeaconFragment: false,
  });

  // Build visual star-chart routes (nearest 2 neighbors per regular system).
  const routes = [];
  const seen = new Set();
  for (let i = 0; i < systems.length - 1; i += 1) {
    const a = systems[i];
    const nearest = systems
      .slice(0, systems.length - 1)
      .filter((b) => b.id !== a.id)
      .sort((u, v) => distanceBetween(a, u) - distanceBetween(a, v))
      .slice(0, 2);
    for (const b of nearest) {
      const key = a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        routes.push([a.id, b.id]);
      }
    }
  }

  return { systems, routes };
}

export function createWorld(seed = 1) {
  let state = null;
  let listeners = [];

  function emit(event, payload = null) {
    for (const fn of listeners) fn(event, payload);
  }

  function addLog(text, kind = 'info') {
    state.log.unshift({
      id: state.log.length + 1,
      day: state.day,
      text,
      kind,
    });
    state.logScroll = 0;
  }

  function getSystem(id) {
    return state.systems.find((s) => s.id === id) || null;
  }

  function currentSystem() {
    return getSystem(state.currentSystemId);
  }

  function getPlanet(planetId) {
    const sys = currentSystem();
    if (!sys) return null;
    return sys.planets.find((p) => p.id === planetId) || null;
  }

  function potentialLocalData(sys) {
    let gain = 0;
    for (const p of sys.planets) {
      if (!p.scanned && state.probes > 0) gain += ECONOMY.scanDataReward;
      if (p.hasRuins && !p.ruinsExcavated && (p.scanned || state.probes > 0)) {
        gain += ECONOMY.excavateRuinsReward;
      }
      if (p.landable) {
        for (const site of p.sites) {
          if (!site.excavated) {
            gain += site.fragmentIndex ? ECONOMY.fragmentDataReward : ECONOMY.surfaceSiteDataReward;
          }
        }
      }
    }
    return gain;
  }

  function systemCanRefuel(sys) {
    if (sys.planets.some((p) => p.canScoop && p.scoopAvailable)) return true;
    if (sys.station && state.data + potentialLocalData(sys) >= ECONOMY.stationDataCost) return true;
    return false;
  }

  function canSurviveOrReachHaven() {
    const cur = currentSystem();
    if (!cur) return false;
    const haven = getSystem(HAVEN_BLUEPRINT.id);
    if (haven && haven.revealed && state.fuel >= travelFuelCost(cur, haven)) {
      return true;
    }
    if (systemCanRefuel(cur)) return true;
    for (const sys of state.systems) {
      if (!sys.revealed || sys.id === cur.id || sys.isHaven) continue;
      if (state.fuel >= travelFuelCost(cur, sys) && systemCanRefuel(sys)) {
        return true;
      }
    }
    return false;
  }

  function checkDriftState() {
    if (
      state.view === VIEWS.TITLE ||
      state.view === VIEWS.END ||
      state.view === VIEWS.DRIFT
    ) {
      return false;
    }
    if (!canSurviveOrReachHaven()) {
      state.view = VIEWS.DRIFT;
      state.banner = {
        text: 'FUEL CRITICAL — NO REFUEL SOURCE IN RANGE',
        kind: 'danger',
        timer: 6,
      };
      addLog('All refuel stations and ice giants out of range. SSV Kestrel enters silent drift.', 'danger');
      emit('drift');
      return true;
    }
    return false;
  }

  function reset(nextSeed = seed) {
    seed = nextSeed;
    const galaxy = generateGalaxy(seed);
    state = {
      seed,
      view: VIEWS.TITLE,
      time: 0,
      day: 1,
      fuel: START_RESOURCES.fuel,
      probes: START_RESOURCES.probes,
      data: START_RESOURCES.data,
      fragmentsFound: 0,
      discoveries: 0,
      systems: galaxy.systems,
      routes: galaxy.routes,
      currentSystemId: galaxy.systems[0].id,
      selectedSystemId: galaxy.systems[1].id,
      hoveredSystemId: null,
      selectedPlanetId: null,
      activePlanetId: null,
      rover: { x: 190, targetX: 190, facing: 1 },
      scanFx: null,
      transitFx: null,
      banner: null,
      log: [],
      logScroll: 0,
    };
    addLog('SSV Kestrel departs Helios Gate. Garbled distress call from CSV Haven detected.', 'info');
    addLog('Objective: recover 3 Signal Fragments from beacon worlds to triangulate Haven.', 'cyan');
    emit('reset');
    return state;
  }

  function startExpedition() {
    state.view = VIEWS.MAP;
    emit('start');
  }

  function selectSystem(systemId) {
    const sys = getSystem(systemId);
    if (!sys || !sys.revealed) return false;
    state.selectedSystemId = sys.id;
    emit('select');
    return true;
  }

  function setHoveredSystem(systemId) {
    state.hoveredSystemId = systemId;
  }

  function travelTo(systemId) {
    const cur = currentSystem();
    const target = getSystem(systemId);
    if (!cur || !target || !target.revealed || cur.id === target.id) return false;
    const cost = travelFuelCost(cur, target);
    if (state.fuel < cost) {
      state.banner = { text: `Need ${cost} FUEL to reach ${target.name}`, kind: 'danger', timer: 3 };
      emit('error');
      return false;
    }

    const prevX = cur.x;
    const prevY = cur.y;
    state.fuel -= cost;
    state.day += Math.max(1, Math.ceil(cost / 3));
    state.currentSystemId = target.id;
    state.selectedSystemId = target.id;
    state.selectedPlanetId = null;
    state.activePlanetId = null;
    target.visited = true;
    state.transitFx = { fromX: prevX, fromY: prevY, toX: target.x, toY: target.y, t: 0, duration: 0.75 };

    if (target.isHaven) {
      state.view = VIEWS.END;
      addLog(`Reached CSV Haven after ${state.day} days! Colony cryo-bays intact.`, 'fragment');
      state.banner = { text: 'CSV HAVEN LOCATED — REUNION COMPLETE', kind: 'fragment', timer: 6 };
      emit('haven');
      return true;
    }

    addLog(`Arrived at ${target.name} (-${cost} FUEL). ${target.planets.length} worlds detected.`, 'info');
    emit('travel', { from: cur.id, to: target.id, cost });
    checkDriftState();
    return true;
  }

  function enterSystem(systemId = state.currentSystemId) {
    if (systemId !== state.currentSystemId) return false;
    const sys = currentSystem();
    if (!sys || sys.isHaven) return false;
    state.view = VIEWS.SYSTEM;
    state.selectedPlanetId = sys.planets[0]?.id ?? null;
    emit('enterSystem');
    return true;
  }

  function returnToMap() {
    state.view = VIEWS.MAP;
    state.selectedPlanetId = null;
    state.activePlanetId = null;
    state.selectedSystemId = state.currentSystemId;
    emit('map');
    checkDriftState();
  }

  function selectPlanet(planetId) {
    const planet = getPlanet(planetId);
    if (!planet) return false;
    state.selectedPlanetId = planet.id;
    emit('select');
    return true;
  }

  function scanPlanet(planetId = state.selectedPlanetId) {
    const planet = getPlanet(planetId);
    if (!planet) return false;
    if (planet.scanned) {
      state.banner = { text: `${planet.name} already scanned`, kind: 'info', timer: 2.2 };
      return false;
    }
    if (state.probes < ECONOMY.scanProbeCost) {
      state.banner = { text: 'No probes remaining! Trade DATA at a station.', kind: 'danger', timer: 3 };
      emit('error');
      return false;
    }

    state.probes -= ECONOMY.scanProbeCost;
    planet.scanned = true;
    state.data += ECONOMY.scanDataReward;
    state.discoveries += 1;
    state.day += 1;
    state.scanFx = { planetId: planet.id, t: 0, duration: 0.85 };

    const beaconNote = planet.hasFragment ? ' [ANOMALOUS SIGNAL DETECTED ON SURFACE!]' : '';
    addLog(`Scanned ${planet.name}: ${planet.discoveryText} (+${ECONOMY.scanDataReward} DATA)${beaconNote}`, planet.hasFragment ? 'fragment' : 'cyan');
    state.banner = {
      text: planet.hasFragment
        ? `SIGNAL ANOMALY ON ${planet.name.toUpperCase()} — LAND TO INVESTIGATE`
        : `SCANNED ${planet.name.toUpperCase()} (+${ECONOMY.scanDataReward} DATA)`,
      kind: planet.hasFragment ? 'fragment' : 'cyan',
      timer: 3.5,
    };
    emit('scan', { planetId: planet.id });
    return true;
  }

  function scoopPlanet(planetId = state.selectedPlanetId) {
    const planet = getPlanet(planetId);
    if (!planet || !planet.canScoop || !planet.scoopAvailable) return false;
    planet.scoopAvailable = false;
    state.fuel += ECONOMY.scoopFuelReward;
    state.day += 1;
    addLog(`Fuel scoop at ${planet.name}: harvested +${ECONOMY.scoopFuelReward} FUEL from upper atmosphere.`, 'amber');
    state.banner = { text: `SCOOPED +${ECONOMY.scoopFuelReward} FUEL`, kind: 'amber', timer: 3 };
    emit('scoop', { planetId: planet.id });
    return true;
  }

  function excavateRuins(planetId = state.selectedPlanetId) {
    const planet = getPlanet(planetId);
    if (!planet || !planet.hasRuins || !planet.scanned || planet.ruinsExcavated) return false;
    planet.ruinsExcavated = true;
    state.data += ECONOMY.excavateRuinsReward;
    state.discoveries += 1;
    state.day += 1;
    addLog(`Excavated orbital ruins on ${planet.name}: +${ECONOMY.excavateRuinsReward} DATA recovered.`, 'amber');
    state.banner = { text: `RUINS EXCAVATED (+${ECONOMY.excavateRuinsReward} DATA)`, kind: 'amber', timer: 3 };
    emit('excavate', { planetId: planet.id });
    return true;
  }

  function landOnPlanet(planetId = state.selectedPlanetId) {
    const planet = getPlanet(planetId);
    if (!planet || !planet.landable) return false;
    state.activePlanetId = planet.id;
    state.view = VIEWS.SURFACE;
    state.rover = { x: 185, targetX: 185, facing: 1 };
    addLog(`Kestrel lander touched down on ${planet.name}. Survey rover deployed.`, 'info');
    emit('land', { planetId: planet.id });
    return true;
  }

  function excavateSite(siteId) {
    const planet = getPlanet(state.activePlanetId);
    if (!planet) return false;
    const site = planet.sites.find((s) => s.id === siteId);
    if (!site || site.excavated) return false;

    state.rover.facing = site.x >= state.rover.x ? 1 : -1;
    state.rover.targetX = site.x - 32;
    site.excavated = true;
    state.discoveries += 1;
    state.day += 1;

    if (site.fragmentIndex) {
      planet.fragmentFound = true;
      state.fragmentsFound += 1;
      state.data += ECONOMY.fragmentDataReward;
      const lore = FRAGMENT_LORE[state.fragmentsFound - 1] || FRAGMENT_LORE[0];
      addLog(`${lore.title} (${planet.name}): ${lore.detail} (+${ECONOMY.fragmentDataReward} DATA)`, 'fragment');
      state.banner = { text: lore.title, kind: 'fragment', timer: 4.5 };

      if (state.fragmentsFound >= ECONOMY.fragmentsNeeded) {
        const haven = getSystem(HAVEN_BLUEPRINT.id);
        if (haven && !haven.revealed) {
          haven.revealed = true;
          addLog('TRIANGULATION COMPLETE: CSV Haven now visible on Star Map!', 'fragment');
        }
      }
      emit('fragment', { count: state.fragmentsFound });
    } else {
      state.data += ECONOMY.surfaceSiteDataReward;
      if (site.givesProbe) {
        state.probes += 1;
        addLog(`${site.name} (${planet.name}): ${site.finding} (+${ECONOMY.surfaceSiteDataReward} DATA, +1 PROBE)`, 'cyan');
        state.banner = { text: `SITE EXCAVATED (+${ECONOMY.surfaceSiteDataReward} DATA, +1 PROBE)`, kind: 'cyan', timer: 3.2 };
      } else {
        addLog(`${site.name} (${planet.name}): ${site.finding} (+${ECONOMY.surfaceSiteDataReward} DATA)`, 'cyan');
        state.banner = { text: `SITE EXCAVATED (+${ECONOMY.surfaceSiteDataReward} DATA)`, kind: 'cyan', timer: 3.2 };
      }
      emit('excavate', { siteId: site.id });
    }
    return true;
  }

  function leaveSurface() {
    state.view = VIEWS.SYSTEM;
    state.selectedPlanetId = state.activePlanetId;
    state.activePlanetId = null;
    emit('leaveSurface');
  }

  function tradeStation(kind) {
    const sys = currentSystem();
    if (!sys || !sys.station) return false;
    if (state.data < ECONOMY.stationDataCost) {
      state.banner = { text: `Need ${ECONOMY.stationDataCost} DATA to trade at ${sys.station}`, kind: 'danger', timer: 2.8 };
      emit('error');
      return false;
    }
    state.data -= ECONOMY.stationDataCost;
    if (kind === 'fuel') {
      state.fuel += ECONOMY.stationFuelReward;
      addLog(`${sys.station} trade: -${ECONOMY.stationDataCost} DATA -> +${ECONOMY.stationFuelReward} FUEL.`, 'amber');
      state.banner = { text: `TRADED FOR +${ECONOMY.stationFuelReward} FUEL`, kind: 'amber', timer: 2.8 };
    } else if (kind === 'probes') {
      state.probes += ECONOMY.stationProbesReward;
      addLog(`${sys.station} trade: -${ECONOMY.stationDataCost} DATA -> +${ECONOMY.stationProbesReward} PROBES.`, 'cyan');
      state.banner = { text: `TRADED FOR +${ECONOMY.stationProbesReward} PROBES`, kind: 'cyan', timer: 2.8 };
    } else {
      return false;
    }
    emit('trade', { kind });
    if (kind === 'probes') checkDriftState();
    return true;
  }

  function scrollLog(delta) {
    const maxScroll = Math.max(0, state.log.length - 7);
    state.logScroll = Math.max(0, Math.min(maxScroll, state.logScroll + delta));
  }

  function step(dt) {
    state.time += dt;
    if (state.scanFx) {
      state.scanFx.t += dt;
      if (state.scanFx.t >= state.scanFx.duration) state.scanFx = null;
    }
    if (state.transitFx) {
      state.transitFx.t += dt;
      if (state.transitFx.t >= state.transitFx.duration) state.transitFx = null;
    }
    if (state.banner) {
      state.banner.timer -= dt;
      if (state.banner.timer <= 0) state.banner = null;
    }
    if (state.view === VIEWS.SURFACE) {
      const diff = state.rover.targetX - state.rover.x;
      if (Math.abs(diff) > 1.5) {
        const move = Math.sign(diff) * Math.min(Math.abs(diff), 260 * dt);
        state.rover.x += move;
      } else {
        state.rover.x = state.rover.targetX;
      }
    }
  }

  reset(seed);

  return {
    get state() {
      return state;
    },
    on(fn) {
      listeners.push(fn);
      return () => {
        listeners = listeners.filter((item) => item !== fn);
      };
    },
    reset,
    startExpedition,
    selectSystem,
    setHoveredSystem,
    travelTo,
    enterSystem,
    returnToMap,
    selectPlanet,
    scanPlanet,
    scoopPlanet,
    excavateRuins,
    landOnPlanet,
    excavateSite,
    leaveSurface,
    tradeStation,
    scrollLog,
    checkDriftState,
    canSurviveOrReachHaven,
    step,
    getSystem,
    currentSystem,
    getPlanet,
  };
}
