// Mouse and keyboard input controller for The Last Signal.

import { CANVAS, LAYOUT, VIEWS } from './config.js';

function clientToLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return { x: -1, y: -1 };
  const scale = Math.min(rect.width / CANVAS.width, rect.height / CANVAS.height);
  const drawW = CANVAS.width * scale;
  const drawH = CANVAS.height * scale;
  const offsetX = rect.left + (rect.width - drawW) / 2;
  const offsetY = rect.top + (rect.height - drawH) / 2;
  return {
    x: (clientX - offsetX) / scale,
    y: (clientY - offsetY) / scale,
  };
}

function hitTest(regions, x, y) {
  for (let i = regions.length - 1; i >= 0; i -= 1) {
    const r = regions[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      return r;
    }
  }
  return null;
}

export function attachInput(canvas, world, audio, getRegions) {
  function runAction(action) {
    if (!action) return;
    audio.unlock();
    switch (action.type) {
      case 'startExpedition':
        audio.playClick();
        world.startExpedition();
        break;
      case 'clickSystem':
        if (
          action.systemId === world.state.currentSystemId &&
          world.state.selectedSystemId === action.systemId
        ) {
          world.enterSystem(action.systemId);
        } else {
          world.selectSystem(action.systemId);
        }
        break;
      case 'travelTo':
        world.travelTo(action.systemId);
        break;
      case 'enterSystem':
        world.enterSystem();
        break;
      case 'returnToMap':
        world.returnToMap();
        break;
      case 'selectPlanet':
        world.selectPlanet(action.planetId);
        break;
      case 'scanPlanet':
        world.scanPlanet(action.planetId);
        break;
      case 'scoopPlanet':
        world.scoopPlanet(action.planetId);
        break;
      case 'excavateRuins':
        world.excavateRuins(action.planetId);
        break;
      case 'landOnPlanet':
        world.landOnPlanet(action.planetId);
        break;
      case 'excavateSite':
        world.excavateSite(action.siteId);
        break;
      case 'leaveSurface':
        world.leaveSurface();
        break;
      case 'tradeStation':
        world.tradeStation(action.kind);
        break;
      case 'scrollLog':
        audio.playClick();
        world.scrollLog(action.delta);
        break;
      case 'toggleMute':
        audio.toggleMute();
        break;
      case 'restart':
        audio.playClick();
        world.reset(world.state.seed);
        world.startExpedition();
        break;
      default:
        break;
    }
  }

  function onPointerMove(e) {
    const pt = clientToLogical(canvas, e.clientX, e.clientY);
    const hit = hitTest(getRegions(), pt.x, pt.y);
    canvas.style.cursor = hit ? 'pointer' : 'default';
    if (world.state.view === VIEWS.MAP) {
      world.setHoveredSystem(hit?.hoverSystemId ?? null);
    } else if (world.state.hoveredSystemId !== null) {
      world.setHoveredSystem(null);
    }
  }

  function onPointerDown(e) {
    const pt = clientToLogical(canvas, e.clientX, e.clientY);
    const hit = hitTest(getRegions(), pt.x, pt.y);
    if (hit) runAction(hit.action);
  }

  function onWheel(e) {
    const pt = clientToLogical(canvas, e.clientX, e.clientY);
    const p = LAYOUT.panel;
    if (pt.x >= p.x && pt.x <= p.x + p.w && pt.y >= p.y && pt.y <= p.y + p.h) {
      e.preventDefault();
      world.scrollLog(e.deltaY > 0 ? 1 : -1);
    }
  }

  function onKeyDown(e) {
    if (e.key === 'm' || e.key === 'M') {
      audio.toggleMute();
      return;
    }
    if (e.key === 'Escape') {
      if (world.state.view === VIEWS.SURFACE) {
        audio.playClick();
        world.leaveSurface();
      } else if (world.state.view === VIEWS.SYSTEM) {
        audio.playClick();
        world.returnToMap();
      }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (world.state.view === VIEWS.TITLE) {
        e.preventDefault();
        audio.unlock();
        audio.playClick();
        world.startExpedition();
      } else if (world.state.view === VIEWS.END || world.state.view === VIEWS.DRIFT) {
        e.preventDefault();
        audio.unlock();
        audio.playClick();
        world.reset(world.state.seed);
        world.startExpedition();
      }
    }
  }

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);

  return () => {
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKeyDown);
  };
}
