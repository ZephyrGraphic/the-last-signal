// Deterministic screenshot staging (?shot=title|map|surface|end) driven through real world actions.

import { HAVEN_BLUEPRINT, VIEWS } from './config.js';
import { travelFuelCost } from './world.js';

function findBeaconSystems(state) {
  return state.systems.filter((s) => s.hasBeaconFragment);
}

function advanceTicks(world, seconds) {
  const steps = Math.max(1, Math.round(seconds * 30));
  const dt = seconds / steps;
  for (let i = 0; i < steps; i += 1) {
    world.step(dt);
  }
}

function harvestBeaconSystem(world, sys) {
  if (world.state.currentSystemId !== sys.id) {
    world.travelTo(sys.id);
  }
  world.enterSystem();
  const beaconPlanet = sys.planets.find((p) => p.hasFragment);
  if (beaconPlanet) {
    world.selectPlanet(beaconPlanet.id);
    if (!beaconPlanet.scanned && world.state.probes > 0) {
      world.scanPlanet(beaconPlanet.id);
    }
    if (beaconPlanet.hasRuins && beaconPlanet.scanned && !beaconPlanet.ruinsExcavated) {
      world.excavateRuins(beaconPlanet.id);
    }
    world.landOnPlanet(beaconPlanet.id);
    const fragSite = beaconPlanet.sites.find((s) => s.fragmentIndex);
    if (fragSite && !fragSite.excavated) {
      world.excavateSite(fragSite.id);
    }
  }
}

export function stageShot(shotName, world) {
  world.reset(world.state.seed);
  const name = (shotName || '').toLowerCase();

  if (name === 'title' || name === 'start') {
    advanceTicks(world, 2.4);
    return VIEWS.TITLE;
  }

  world.startExpedition();
  const beacons = findBeaconSystems(world.state);

  if (name === 'map') {
    // Explore Helios Gate first, then collect the first beacon fragment and return to Star Map.
    const startSys = world.currentSystem();
    world.enterSystem();
    if (startSys.planets[0]) {
      world.selectPlanet(startSys.planets[0].id);
      world.scanPlanet(startSys.planets[0].id);
    }
    const iceWorld = startSys.planets.find((p) => p.canScoop && p.scoopAvailable);
    if (iceWorld) {
      world.selectPlanet(iceWorld.id);
      world.scoopPlanet(iceWorld.id);
    }
    world.returnToMap();

    if (beacons[0]) {
      harvestBeaconSystem(world, beacons[0]);
      world.leaveSurface();
      world.returnToMap();
    }

    // Select the next unvisited beacon system so route vector & fuel cost preview appear cleanly.
    const nextTarget = beacons[1] || world.state.systems.find((s) => s.id !== world.state.currentSystemId && !s.isHaven);
    if (nextTarget) {
      world.selectSystem(nextTarget.id);
    }
    advanceTicks(world, 1.5);
    return VIEWS.MAP;
  }

  if (name === 'surface') {
    // Travel to first beacon world, scan, land, and excavate the fragment site with rover beside it.
    if (beacons[0]) {
      harvestBeaconSystem(world, beacons[0]);
    }
    advanceTicks(world, 3.0);
    return VIEWS.SURFACE;
  }

  if (name === 'end') {
    // Play a full winning expedition through all 3 beacon systems, then jump to CSV Haven.
    for (const sys of beacons) {
      harvestBeaconSystem(world, sys);
      world.leaveSurface();
      const ice = sys.planets.find((p) => p.canScoop && p.scoopAvailable);
      if (ice && world.state.fuel < 45) {
        world.selectPlanet(ice.id);
        world.scoopPlanet(ice.id);
      }
      world.returnToMap();
    }
    const haven = world.getSystem(HAVEN_BLUEPRINT.id);
    if (haven && haven.revealed) {
      const cur = world.currentSystem();
      const cost = travelFuelCost(cur, haven);
      if (world.state.fuel < cost) {
        // Refuel via nearest station if needed
        const stationSys = world.state.systems.find((s) => s.station && !s.isHaven);
        if (stationSys && world.state.currentSystemId !== stationSys.id) {
          world.travelTo(stationSys.id);
        }
        while (world.state.fuel < travelFuelCost(world.currentSystem(), haven) && world.state.data >= 10) {
          world.tradeStation('fuel');
        }
      }
      world.travelTo(haven.id);
    }
    advanceTicks(world, 2.0);
    return VIEWS.END;
  }

  advanceTicks(world, 1.0);
  return world.state.view;
}
