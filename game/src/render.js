// Canvas2D renderer for The Last Signal — star chart, distinct planet types, parallax surface, and HUD.

import { CANVAS, ECONOMY, LAYOUT, PALETTE, PLANET_TYPES, VIEWS } from './config.js';
import { createRng } from './random.js';
import { travelFuelCost } from './world.js';

function roundRect(ctx, x, y, w, h, r = 6) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawShipSilhouette(ctx, x, y, scale = 1, angle = 0, thrust = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  if (thrust) {
    const grad = ctx.createLinearGradient(-28, 0, -10, 0);
    grad.addColorStop(0, 'rgba(76, 201, 240, 0)');
    grad.addColorStop(1, 'rgba(76, 201, 240, 0.9)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.lineTo(-28, 0);
    ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Main hull of SSV Kestrel (swept survey vessel)
  ctx.fillStyle = '#dce8f7';
  ctx.strokeStyle = '#4cc9f0';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(4, -5);
  ctx.lineTo(-8, -13);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-9, -4);
  ctx.lineTo(-13, -3);
  ctx.lineTo(-13, 3);
  ctx.lineTo(-9, 4);
  ctx.lineTo(-12, 11);
  ctx.lineTo(-8, 13);
  ctx.lineTo(4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit canopy
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath();
  ctx.ellipse(6, 0, 4.5, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPlanetGlobe(ctx, x, y, r, planet, time) {
  const palette = PLANET_TYPES[planet.type] || PLANET_TYPES.barren;
  const rng = createRng(planet.seed);

  // Outer atmospheric glow
  const glow = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.55);
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  // Back half of ring for ice giants
  if (planet.type === 'ice') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(180, 238, 255, 0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.65, r * 0.36, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Clipped planet body
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  const bodyGrad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r * 1.15);
  bodyGrad.addColorStop(0, palette.band);
  bodyGrad.addColorStop(0.65, palette.base);
  bodyGrad.addColorStop(1, '#070a12');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  if (planet.type === 'ice' || planet.type === 'ocean') {
    for (let i = -3; i <= 3; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? palette.accent : palette.band;
      ctx.globalAlpha = planet.type === 'ice' ? 0.34 : 0.25;
      const by = y + i * (r * 0.24) + Math.sin(time * 0.4 + i) * 1.2;
      ctx.fillRect(x - r, by, r * 2, r * 0.14);
    }
    ctx.globalAlpha = 1;
  } else if (planet.type === 'ember') {
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const sy = y - r * 0.6 + i * r * 0.38;
      ctx.beginPath();
      ctx.moveTo(x - r, sy);
      ctx.lineTo(x - r * 0.2, sy + rng.range(-8, 8));
      ctx.lineTo(x + r * 0.35, sy + rng.range(-8, 8));
      ctx.lineTo(x + r, sy + rng.range(-6, 6));
      ctx.stroke();
    }
  } else if (planet.type === 'verdant') {
    ctx.fillStyle = palette.band;
    for (let i = 0; i < 5; i += 1) {
      const cx = x + rng.range(-r * 0.65, r * 0.55);
      const cy = y + rng.range(-r * 0.6, r * 0.6);
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * rng.range(0.24, 0.44), r * rng.range(0.16, 0.28), rng.range(0, 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(220, 255, 240, 0.25)';
    ctx.fillRect(x - r, y - r * 0.18, r * 2, r * 0.12);
  } else if (planet.type === 'barren') {
    for (let i = 0; i < 6; i += 1) {
      const cx = x + rng.range(-r * 0.6, r * 0.6);
      const cy = y + rng.range(-r * 0.6, r * 0.6);
      const cr = r * rng.range(0.1, 0.22);
      ctx.fillStyle = 'rgba(18, 16, 15, 0.45)';
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(210, 200, 185, 0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (planet.type === 'crystal') {
    for (let i = 0; i < 6; i += 1) {
      const cx = x + rng.range(-r * 0.6, r * 0.5);
      const cy = y + rng.range(-r * 0.6, r * 0.5);
      const s = r * rng.range(0.22, 0.4);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(214, 164, 255, 0.35)' : 'rgba(120, 220, 255, 0.25)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.7, cy);
      ctx.lineTo(cx, cy + s * 0.8);
      ctx.lineTo(cx - s * 0.6, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Night terminator shadow
  const shadow = ctx.createLinearGradient(x - r, y, x + r, y);
  shadow.addColorStop(0, 'rgba(0,0,0,0)');
  shadow.addColorStop(0.55, 'rgba(0,0,0,0.08)');
  shadow.addColorStop(1, 'rgba(4,6,14,0.68)');
  ctx.fillStyle = shadow;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  ctx.restore();

  // Front half of ring for ice giants
  if (planet.type === 'ice') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(210, 246, 255, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.65, r * 0.36, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
}

export function createRenderer() {
  // Precompute deterministic starfield for deep space backgrounds.
  const starRng = createRng(4049);
  const bgStars = Array.from({ length: 160 }, () => ({
    x: starRng.range(0, CANVAS.width),
    y: starRng.range(0, CANVAS.height),
    r: starRng.range(0.6, 1.9),
    a: starRng.range(0.25, 0.85),
    phase: starRng.range(0, Math.PI * 2),
  }));

  function drawStarfield(ctx, x, y, w, h, time) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    for (const s of bgStars) {
      if (s.x < x || s.x > x + w || s.y < y || s.y > y + h) continue;
      const alpha = s.a * (0.7 + 0.3 * Math.sin(time * 1.5 + s.phase));
      ctx.fillStyle = `rgba(220, 236, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawButton(ctx, regions, opts) {
    const {
      id,
      x,
      y,
      w,
      h,
      label,
      sublabel = null,
      enabled = true,
      accent = PALETTE.cyan,
      filled = false,
      action,
    } = opts;

    ctx.save();
    roundRect(ctx, x, y, w, h, 6);
    if (!enabled) {
      ctx.fillStyle = 'rgba(18, 28, 48, 0.65)';
      ctx.strokeStyle = 'rgba(70, 92, 128, 0.45)';
    } else if (filled) {
      ctx.fillStyle = accent;
      ctx.strokeStyle = '#ffffff';
    } else {
      ctx.fillStyle = 'rgba(16, 30, 54, 0.92)';
      ctx.strokeStyle = accent;
    }
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = !enabled ? PALETTE.textDim : filled ? '#06101c' : PALETTE.text;
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, sublabel ? y + h / 2 - 7 : y + h / 2);

    if (sublabel) {
      ctx.fillStyle = !enabled ? PALETTE.textDim : filled ? '#0b2236' : accent;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(sublabel, x + w / 2, y + h / 2 + 9);
    }
    ctx.restore();

    if (enabled && action) {
      regions.push({ id, x, y, w, h, action });
    }
  }

  function drawTopHud(ctx, state, audio, regions) {
    const hud = LAYOUT.hud;
    ctx.fillStyle = '#0a1222';
    ctx.fillRect(hud.x, hud.y, hud.w, hud.h);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, hud.h);
    ctx.lineTo(CANVAS.width, hud.h);
    ctx.stroke();

    // Ship & location header
    drawShipSilhouette(ctx, 36, 31, 0.85, 0, false);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SSV KESTREL', 62, 23);

    const curSys = state.systems.find((s) => s.id === state.currentSystemId);
    const viewLabel = state.view.toUpperCase();
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText(`${curSys ? curSys.name.toUpperCase() : 'DEEP SPACE'}  //  ${viewLabel}  //  DAY ${state.day}`, 62, 43);

    // Resource pills
    const pills = [
      {
        label: 'FUEL',
        value: `${state.fuel}`,
        color: state.fuel <= 12 ? PALETTE.crimson : state.fuel <= 25 ? PALETTE.amber : PALETTE.emerald,
        x: 470,
        w: 132,
      },
      { label: 'PROBES', value: `${state.probes}`, color: PALETTE.cyan, x: 614, w: 122 },
      { label: 'DATA', value: `${state.data}`, color: PALETTE.amber, x: 748, w: 118 },
      {
        label: 'SIGNAL',
        value: `${state.fragmentsFound}/${ECONOMY.fragmentsNeeded}`,
        color: state.fragmentsFound >= ECONOMY.fragmentsNeeded ? PALETTE.emerald : PALETTE.gold,
        x: 878,
        w: 132,
      },
    ];

    for (const pill of pills) {
      roundRect(ctx, pill.x, 12, pill.w, 38, 6);
      ctx.fillStyle = '#0f1b33';
      ctx.fill();
      ctx.strokeStyle = pill.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(pill.label, pill.x + 10, 24);

      ctx.fillStyle = pill.color;
      ctx.font = 'bold 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(pill.value, pill.x + pill.w - 10, 32);
    }

    // Navigation & Mute controls
    if (state.view === VIEWS.SYSTEM) {
      drawButton(ctx, regions, {
        id: 'hud-back',
        x: 1026,
        y: 13,
        w: 124,
        h: 36,
        label: 'STAR MAP [ESC]',
        accent: PALETTE.cyan,
        action: { type: 'returnToMap' },
      });
    } else if (state.view === VIEWS.SURFACE) {
      drawButton(ctx, regions, {
        id: 'hud-back',
        x: 1026,
        y: 13,
        w: 124,
        h: 36,
        label: 'ORBIT [ESC]',
        accent: PALETTE.cyan,
        action: { type: 'leaveSurface' },
      });
    }

    drawButton(ctx, regions, {
      id: 'hud-mute',
      x: 1162,
      y: 13,
      w: 98,
      h: 36,
      label: audio && audio.isMuted() ? 'SFX: OFF' : 'SFX: ON',
      accent: PALETTE.textMuted,
      action: { type: 'toggleMute' },
    });
  }

  function drawRightPanel(ctx, state, regions) {
    const p = LAYOUT.panel;
    roundRect(ctx, p.x, p.y, p.w, p.h, 8);
    ctx.fillStyle = PALETTE.panelBg;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const curSys = state.systems.find((s) => s.id === state.currentSystemId);
    let logTop = p.y + 14;

    // Station Trade panel when in a station system
    if (curSys && curSys.station) {
      const boxH = 104;
      roundRect(ctx, p.x + 12, logTop, p.w - 24, boxH, 6);
      ctx.fillStyle = '#111f38';
      ctx.fill();
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = PALETTE.amber;
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`STATION: ${curSys.station.toUpperCase()}`, p.x + 24, logTop + 20);

      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(`Trade ${ECONOMY.stationDataCost} DATA for supplies`, p.x + 24, logTop + 37);

      const canAfford = state.data >= ECONOMY.stationDataCost;
      drawButton(ctx, regions, {
        id: 'trade-fuel',
        x: p.x + 22,
        y: logTop + 52,
        w: 164,
        h: 40,
        label: `+${ECONOMY.stationFuelReward} FUEL`,
        sublabel: `${ECONOMY.stationDataCost} DATA`,
        enabled: canAfford,
        accent: PALETTE.emerald,
        action: { type: 'tradeStation', kind: 'fuel' },
      });
      drawButton(ctx, regions, {
        id: 'trade-probes',
        x: p.x + 198,
        y: logTop + 52,
        w: 164,
        h: 40,
        label: `+${ECONOMY.stationProbesReward} PROBES`,
        sublabel: `${ECONOMY.stationDataCost} DATA`,
        enabled: canAfford,
        accent: PALETTE.cyan,
        action: { type: 'tradeStation', kind: 'probes' },
      });

      logTop += boxH + 14;
    }

    // Captain's Log header
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText("CAPTAIN'S LOG", p.x + 16, logTop + 12);

    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText(`${state.log.length} ENTRIES`, p.x + 140, logTop + 12);

    // Scroll buttons
    drawButton(ctx, regions, {
      id: 'log-up',
      x: p.x + p.w - 72,
      y: logTop,
      w: 26,
      h: 24,
      label: '^',
      enabled: state.logScroll > 0,
      accent: PALETTE.textMuted,
      action: { type: 'scrollLog', delta: -1 },
    });
    drawButton(ctx, regions, {
      id: 'log-down',
      x: p.x + p.w - 40,
      y: logTop,
      w: 26,
      h: 24,
      label: 'v',
      enabled: state.logScroll < Math.max(0, state.log.length - 5),
      accent: PALETTE.textMuted,
      action: { type: 'scrollLog', delta: 1 },
    });

    const listY = logTop + 32;
    const listBottom = p.y + p.h - 14;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.beginPath();
    ctx.moveTo(p.x + 14, listY - 4);
    ctx.lineTo(p.x + p.w - 14, listY - 4);
    ctx.stroke();

    // Render log entries
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x + 12, listY, p.w - 24, listBottom - listY);
    ctx.clip();

    let cursorY = listY + 6;
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const visible = state.log.slice(state.logScroll, state.logScroll + 14);
    for (const entry of visible) {
      const color =
        entry.kind === 'fragment'
          ? PALETTE.gold
          : entry.kind === 'amber'
            ? PALETTE.amber
            : entry.kind === 'danger'
              ? PALETTE.crimson
              : entry.kind === 'cyan'
                ? PALETTE.cyan
                : PALETTE.textMuted;

      const lines = wrapText(ctx, entry.text, p.w - 48);
      const cardH = 22 + lines.length * 16;
      if (cursorY > listBottom) break;

      roundRect(ctx, p.x + 14, cursorY, p.w - 28, cardH, 5);
      ctx.fillStyle = entry.kind === 'fragment' ? 'rgba(255, 209, 102, 0.12)' : 'rgba(15, 25, 46, 0.85)';
      ctx.fill();

      ctx.fillStyle = color;
      ctx.fillRect(p.x + 14, cursorY + 4, 3, cardH - 8);

      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`DAY ${entry.day}`, p.x + 24, cursorY + 5);

      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = entry.kind === 'fragment' ? '#fff3c4' : PALETTE.text;
      lines.forEach((line, idx) => {
        ctx.fillText(line, p.x + 24, cursorY + 20 + idx * 16);
      });

      cursorY += cardH + 8;
    }
    ctx.restore();
  }

  function drawBanner(ctx, state) {
    if (!state.banner) return;
    const st = LAYOUT.stage;
    const color =
      state.banner.kind === 'fragment'
        ? PALETTE.gold
        : state.banner.kind === 'danger'
          ? PALETTE.crimson
          : state.banner.kind === 'amber'
            ? PALETTE.amber
            : PALETTE.cyan;

    roundRect(ctx, st.x + 18, st.y + 14, st.w - 36, 34, 6);
    ctx.fillStyle = 'rgba(8, 16, 32, 0.92)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.text, st.x + st.w / 2, st.y + 31);
  }

  function drawMapView(ctx, state, regions) {
    const st = LAYOUT.stage;
    roundRect(ctx, st.x, st.y, st.w, st.h, 8);
    ctx.fillStyle = PALETTE.stageBg;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Nebula glow washes
    ctx.save();
    ctx.beginPath();
    ctx.rect(st.x + 1, st.y + 1, st.w - 2, st.h - 2);
    ctx.clip();

    const nebA = ctx.createRadialGradient(st.x + 220, st.y + 180, 20, st.x + 220, st.y + 180, 280);
    nebA.addColorStop(0, 'rgba(46, 120, 196, 0.14)');
    nebA.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = nebA;
    ctx.fillRect(st.x, st.y, st.w, st.h);

    const nebB = ctx.createRadialGradient(st.x + 640, st.y + 420, 20, st.x + 640, st.y + 420, 260);
    nebB.addColorStop(0, 'rgba(138, 76, 196, 0.12)');
    nebB.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = nebB;
    ctx.fillRect(st.x, st.y, st.w, st.h);

    // Coordinate chart grid
    ctx.strokeStyle = 'rgba(76, 130, 190, 0.12)';
    ctx.lineWidth = 1;
    for (let gx = st.x + 60; gx < st.x + st.w; gx += 80) {
      ctx.beginPath();
      ctx.moveTo(gx, st.y);
      ctx.lineTo(gx, st.y + st.h);
      ctx.stroke();
    }
    for (let gy = st.y + 60; gy < st.y + st.h; gy += 80) {
      ctx.beginPath();
      ctx.moveTo(st.x, gy);
      ctx.lineTo(st.x + st.w, gy);
      ctx.stroke();
    }

    drawStarfield(ctx, st.x, st.y, st.w, st.h, state.time);

    // Chart header stamp
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SECTOR CHART // SEED #${state.seed}`, st.x + 16, st.y + 22);

    const curSys = state.systems.find((s) => s.id === state.currentSystemId);

    // Route lines
    ctx.strokeStyle = 'rgba(100, 160, 220, 0.22)';
    ctx.lineWidth = 1.2;
    for (const [idA, idB] of state.routes) {
      const a = state.systems.find((s) => s.id === idA);
      const b = state.systems.find((s) => s.id === idB);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(st.x + a.x, st.y + a.y);
      ctx.lineTo(st.x + b.x, st.y + b.y);
      ctx.stroke();
    }

    // Active flight preview vector (hovered or selected system)
    const previewId = state.hoveredSystemId || state.selectedSystemId;
    const previewSys = state.systems.find((s) => s.id === previewId && s.revealed);
    if (curSys && previewSys && previewSys.id !== curSys.id) {
      const cost = travelFuelCost(curSys, previewSys);
      const affordable = state.fuel >= cost;
      const x1 = st.x + curSys.x;
      const y1 = st.y + curSys.y;
      const x2 = st.x + previewSys.x;
      const y2 = st.y + previewSys.y;

      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = affordable ? PALETTE.cyan : PALETTE.crimson;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();

      // Fuel cost badge at midpoint
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      roundRect(ctx, mx - 42, my - 12, 84, 24, 5);
      ctx.fillStyle = '#081224';
      ctx.fill();
      ctx.strokeStyle = affordable ? PALETTE.cyan : PALETTE.crimson;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = affordable ? PALETTE.cyan : PALETTE.crimson;
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`FUEL: ${cost}`, mx, my);
    }

    // Transit trail effect
    if (state.transitFx) {
      const fx = state.transitFx;
      const p = Math.min(1, fx.t / fx.duration);
      ctx.strokeStyle = `rgba(76, 201, 240, ${(1 - p) * 0.9})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(st.x + fx.fromX, st.y + fx.fromY);
      ctx.lineTo(st.x + fx.toX, st.y + fx.toY);
      ctx.stroke();
    }

    // Draw each revealed star system
    for (const sys of state.systems) {
      if (!sys.revealed) continue;
      const sx = st.x + sys.x;
      const sy = st.y + sys.y;
      const isCurrent = sys.id === state.currentSystemId;
      const isSelected = sys.id === state.selectedSystemId;
      const isHovered = sys.id === state.hoveredSystemId;

      // Star glow
      const glowR = sys.isHaven ? 36 : 26;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, glowR);
      g.addColorStop(0, sys.color);
      g.addColorStop(0.45, sys.isHaven ? 'rgba(82, 242, 200, 0.35)' : 'rgba(130, 190, 255, 0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Haven pulsing beacon rings
      if (sys.isHaven) {
        const pulse = 18 + ((state.time * 18) % 18);
        ctx.strokeStyle = 'rgba(82, 242, 200, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Selection or hover ring
      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? PALETTE.cyan : 'rgba(255,255,255,0.5)';
        ctx.lineWidth = isSelected ? 2 : 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Star core
      ctx.fillStyle = sys.color;
      ctx.beginPath();
      ctx.arc(sx, sy, sys.isHaven ? 9 : 7, 0, Math.PI * 2);
      ctx.fill();

      // Visited ring
      if (sys.visited && !isCurrent) {
        ctx.strokeStyle = 'rgba(82, 209, 160, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Nameplate
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = sys.isHaven ? PALETTE.emerald : isSelected || isCurrent ? PALETTE.text : PALETTE.textMuted;
      ctx.fillText(sys.name, sx, sy + 16);

      // Station or Beacon status pill
      if (sys.station) {
        ctx.fillStyle = PALETTE.amber;
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText('[STATION]', sx, sy + 31);
      } else if (sys.isHaven) {
        ctx.fillStyle = PALETTE.emerald;
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText('[HAVEN SIGNAL]', sx, sy + 31);
      } else if (sys.planets.some((p) => p.fragmentFound)) {
        ctx.fillStyle = PALETTE.gold;
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText('[FRAGMENT OK]', sx, sy + 31);
      }

      // Hitbox for clicking/hovering system
      regions.push({
        id: `sys-${sys.id}`,
        x: sx - 28,
        y: sy - 24,
        w: 56,
        h: 58,
        hoverSystemId: sys.id,
        action: { type: 'clickSystem', systemId: sys.id },
      });
    }

    // Draw SSV Kestrel ship marker at current system
    if (curSys) {
      const kx = st.x + curSys.x - 24;
      const ky = st.y + curSys.y - 20 + Math.sin(state.time * 2.5) * 2.5;
      drawShipSilhouette(ctx, kx, ky, 0.9, -0.35, true);
    }

    // Bottom info & action dock inside map stage
    const dockY = st.y + st.h - 86;
    roundRect(ctx, st.x + 14, dockY, st.w - 28, 72, 6);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.94)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const sel = state.systems.find((s) => s.id === state.selectedSystemId && s.revealed) || curSys;
    if (sel && curSys) {
      const isHere = sel.id === curSys.id;
      const cost = travelFuelCost(curSys, sel);
      const canTravel = !isHere && state.fuel >= cost;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(`${sel.name.toUpperCase()}  (${sel.spectral})`, st.x + 28, dockY + 12);

      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      const detail = sel.isHaven
        ? `Lost colony ship CSV Haven. Jump cost: ${cost} FUEL.`
        : isHere
          ? `Current orbit · ${sel.planets.length} worlds${sel.station ? ` · ${sel.station}` : ''}`
          : `Jump cost: ${cost} FUEL · ${sel.planets.length} worlds${sel.station ? ` · ${sel.station}` : ''}${sel.visited ? ' · Visited' : ' · Uncharted'}`;
      ctx.fillText(detail, st.x + 28, dockY + 38);

      if (!isHere) {
        drawButton(ctx, regions, {
          id: 'btn-travel',
          x: st.x + st.w - 328,
          y: dockY + 14,
          w: 152,
          h: 44,
          label: 'TRAVEL',
          sublabel: `-${cost} FUEL`,
          enabled: canTravel,
          accent: sel.isHaven ? PALETTE.emerald : PALETTE.cyan,
          filled: canTravel,
          action: { type: 'travelTo', systemId: sel.id },
        });
      }

      drawButton(ctx, regions, {
        id: 'btn-enter-system',
        x: st.x + st.w - 166,
        y: dockY + 14,
        w: 140,
        h: 44,
        label: 'ENTER SYSTEM',
        sublabel: curSys.name,
        enabled: !curSys.isHaven,
        accent: PALETTE.amber,
        action: { type: 'enterSystem' },
      });
    }

    ctx.restore();
    drawBanner(ctx, state);
  }

  function drawSystemView(ctx, state, regions) {
    const st = LAYOUT.stage;
    const sys = state.systems.find((s) => s.id === state.currentSystemId);
    if (!sys) return;

    roundRect(ctx, st.x, st.y, st.w, st.h, 8);
    ctx.fillStyle = PALETTE.stageBg;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(st.x + 1, st.y + 1, st.w - 2, st.h - 2);
    ctx.clip();

    drawStarfield(ctx, st.x, st.y, st.w, st.h, state.time);

    // Local star on left edge
    const starX = st.x - 40;
    const starY = st.y + st.h * 0.46;
    const corona = ctx.createRadialGradient(starX, starY, 35, starX, starY, 210);
    corona.addColorStop(0, sys.color);
    corona.addColorStop(0.35, 'rgba(255, 200, 120, 0.28)');
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(starX, starY, 210, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = sys.color;
    ctx.beginPath();
    ctx.arc(starX, starY, 72, 0, Math.PI * 2);
    ctx.fill();

    // Header
    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SYSTEM ORBIT // ${sys.name.toUpperCase()} (${sys.spectral})`, st.x + 18, st.y + 24);

    // Draw orbital rings & planets
    const count = sys.planets.length;
    const spacing = Math.min(170, (st.w - 220) / Math.max(1, count));
    sys.planets.forEach((planet, idx) => {
      const orbitR = 195 + idx * spacing;
      const angle = planet.orbitAngle * 0.35 + Math.sin(state.time * 0.25 + idx) * 0.03;
      const px = starX + Math.cos(angle) * orbitR;
      const py = starY + Math.sin(angle) * orbitR;

      // Orbit arc
      ctx.strokeStyle = 'rgba(110, 165, 225, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(starX, starY, orbitR, -0.7, 0.7);
      ctx.stroke();

      const isSelected = planet.id === state.selectedPlanetId;
      if (isSelected) {
        ctx.strokeStyle = PALETTE.cyan;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(px, py, planet.radius + 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      drawPlanetGlobe(ctx, px, py, planet.radius, planet, state.time);

      // Scan sweep FX
      if (state.scanFx && state.scanFx.planetId === planet.id) {
        const p = state.scanFx.t / state.scanFx.duration;
        ctx.strokeStyle = `rgba(76, 201, 240, ${(1 - p).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py, planet.radius + p * 54, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Planet labels
      const pType = PLANET_TYPES[planet.type];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = isSelected ? PALETTE.text : PALETTE.textMuted;
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(planet.name, px, py + planet.radius + 16);

      ctx.fillStyle = PALETTE.textDim;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(pType.label, px, py + planet.radius + 32);

      // Status tags
      let tagY = py + planet.radius + 48;
      if (planet.scanned && planet.hasFragment && !planet.fragmentFound) {
        ctx.fillStyle = PALETTE.gold;
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText('[SIGNAL ANOMALY]', px, tagY);
        tagY += 14;
      } else if (planet.fragmentFound) {
        ctx.fillStyle = PALETTE.emerald;
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText('[FRAGMENT FOUND]', px, tagY);
        tagY += 14;
      } else if (planet.canScoop && planet.scoopAvailable) {
        ctx.fillStyle = PALETTE.cyan;
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText('[SCOOP FUEL]', px, tagY);
        tagY += 14;
      }
      if (planet.scanned && planet.hasRuins && !planet.ruinsExcavated) {
        ctx.fillStyle = PALETTE.amber;
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText('[RUINS]', px, tagY);
      }

      regions.push({
        id: `planet-${planet.id}`,
        x: px - planet.radius - 16,
        y: py - planet.radius - 16,
        w: (planet.radius + 16) * 2,
        h: (planet.radius + 16) * 2 + 44,
        action: { type: 'selectPlanet', planetId: planet.id },
      });
    });

    // Bottom planet telemetry & actions dock
    const dockY = st.y + st.h - 110;
    roundRect(ctx, st.x + 14, dockY, st.w - 28, 96, 6);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.95)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const sel = sys.planets.find((p) => p.id === state.selectedPlanetId) || sys.planets[0];
    if (sel) {
      const pType = PLANET_TYPES[sel.type];
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(`${sel.name.toUpperCase()} — ${pType.label.toUpperCase()}`, st.x + 28, dockY + 12);

      ctx.fillStyle = sel.scanned ? PALETTE.cyan : PALETTE.textMuted;
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      const desc = sel.scanned
        ? sel.discoveryText
        : 'Unscanned world. Launch a survey probe to reveal anomalies, ruins, and data.';
      const descLines = wrapText(ctx, desc, 405);
      descLines.slice(0, 2).forEach((line, i) => {
        ctx.fillText(line, st.x + 28, dockY + 36 + i * 17);
      });

      // Action buttons on right side of dock
      let bx = st.x + st.w - 30;
      const btnW = 114;
      const btnH = 54;
      const btnY = dockY + 21;

      if (sel.landable) {
        bx -= btnW;
        drawButton(ctx, regions, {
          id: 'act-land',
          x: bx,
          y: btnY,
          w: btnW,
          h: btnH,
          label: 'LAND',
          sublabel: `${sel.sites.length} SITE${sel.sites.length > 1 ? 'S' : ''}`,
          enabled: true,
          accent: PALETTE.emerald,
          filled: sel.scanned && sel.hasFragment && !sel.fragmentFound,
          action: { type: 'landOnPlanet', planetId: sel.id },
        });
        bx -= 10;
      }

      if (sel.canScoop) {
        bx -= btnW;
        drawButton(ctx, regions, {
          id: 'act-scoop',
          x: bx,
          y: btnY,
          w: btnW,
          h: btnH,
          label: 'SCOOP',
          sublabel: sel.scoopAvailable ? `+${ECONOMY.scoopFuelReward} FUEL` : 'DEPLETED',
          enabled: sel.scoopAvailable,
          accent: PALETTE.amber,
          action: { type: 'scoopPlanet', planetId: sel.id },
        });
        bx -= 10;
      }

      if (sel.hasRuins) {
        bx -= btnW;
        drawButton(ctx, regions, {
          id: 'act-excavate',
          x: bx,
          y: btnY,
          w: btnW,
          h: btnH,
          label: 'EXCAVATE',
          sublabel: sel.ruinsExcavated ? 'CLEARED' : sel.scanned ? `+${ECONOMY.excavateRuinsReward} DATA` : 'SCAN FIRST',
          enabled: sel.scanned && !sel.ruinsExcavated,
          accent: PALETTE.amber,
          action: { type: 'excavateRuins', planetId: sel.id },
        });
        bx -= 10;
      }

      bx -= btnW;
      drawButton(ctx, regions, {
        id: 'act-scan',
        x: bx,
        y: btnY,
        w: btnW,
        h: btnH,
        label: 'SCAN',
        sublabel: sel.scanned ? 'SCANNED' : '-1 PROBE',
        enabled: !sel.scanned && state.probes >= ECONOMY.scanProbeCost,
        accent: PALETTE.cyan,
        action: { type: 'scanPlanet', planetId: sel.id },
      });
    }

    ctx.restore();
    drawBanner(ctx, state);
  }

  function drawHillLayer(ctx, st, baseY, amp, freq, phase, color, bottomY) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(st.x, bottomY);
    for (let dx = 0; dx <= st.w; dx += 18) {
      const h =
        Math.sin(dx * freq + phase) * amp +
        Math.cos(dx * freq * 2.1 + phase * 1.4) * (amp * 0.42);
      ctx.lineTo(st.x + dx, baseY + h);
    }
    ctx.lineTo(st.x + st.w, bottomY);
    ctx.closePath();
    ctx.fill();
  }

  function drawRover(ctx, x, y, facing, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);

    // Headlight beam
    const beam = ctx.createLinearGradient(16, -12, 96, 6);
    beam.addColorStop(0, 'rgba(255, 240, 175, 0.35)');
    beam.addColorStop(1, 'rgba(255, 240, 175, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(16, -15);
    ctx.lineTo(96, -24);
    ctx.lineTo(96, 10);
    ctx.lineTo(16, -4);
    ctx.closePath();
    ctx.fill();

    // Chassis
    ctx.fillStyle = '#dce8f7';
    ctx.strokeStyle = '#4cc9f0';
    ctx.lineWidth = 1.4;
    roundRect(ctx, -20, -22, 38, 15, 4);
    ctx.fill();
    ctx.stroke();

    // Sensor mast & blinking dish
    ctx.strokeStyle = '#9fb6d4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, -22);
    ctx.lineTo(10, -34);
    ctx.stroke();

    ctx.fillStyle = Math.sin(time * 5) > 0 ? PALETTE.cyan : PALETTE.gold;
    ctx.beginPath();
    ctx.arc(10, -36, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Three wheels
    for (const wx of [-14, 0, 14]) {
      ctx.fillStyle = '#182233';
      ctx.strokeStyle = '#7e93b3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, -4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSurfaceView(ctx, state, regions) {
    const st = LAYOUT.stage;
    const sys = state.systems.find((s) => s.id === state.currentSystemId);
    const planet = sys?.planets.find((p) => p.id === state.activePlanetId);
    if (!planet) return;

    const pal = PLANET_TYPES[planet.type] || PLANET_TYPES.barren;
    const groundY = st.y + st.h - 146;

    roundRect(ctx, st.x, st.y, st.w, st.h, 8);
    ctx.save();
    ctx.clip();

    // Sky gradient
    const sky = ctx.createLinearGradient(0, st.y, 0, groundY);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(0.55, pal.skyMid);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(st.x, st.y, st.w, st.h);

    // Upper sky stars
    drawStarfield(ctx, st.x, st.y, st.w, 220, state.time);

    // Local sun in sky
    const sunX = st.x + st.w * 0.74;
    const sunY = st.y + 115;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 85);
    sunGlow.addColorStop(0, sys.color);
    sunGlow.addColorStop(0.4, pal.glow);
    sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sys.color;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
    ctx.fill();

    // Parallax hills seeded by planet.seed
    const pOffset = (state.rover.x - 190) * 0.08;
    const seedPhase = (planet.seed % 100) * 0.1;
    drawHillLayer(ctx, st, groundY - 96, 36, 0.006, seedPhase + pOffset * 0.01, pal.hillFar, groundY + 10);
    drawHillLayer(ctx, st, groundY - 56, 28, 0.011, seedPhase + 2.1 + pOffset * 0.025, pal.hillMid, groundY + 10);
    drawHillLayer(ctx, st, groundY - 22, 16, 0.018, seedPhase + 4.2 + pOffset * 0.045, pal.hillNear, groundY + 10);

    // Ground plane
    ctx.fillStyle = pal.ground;
    ctx.fillRect(st.x, groundY, st.w, st.y + st.h - groundY);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(st.x, groundY);
    ctx.lineTo(st.x + st.w, groundY);
    ctx.stroke();

    // Parked Kestrel Lander on the left
    const landerX = st.x + 102;
    ctx.strokeStyle = '#8aa4c8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(landerX - 24, groundY);
    ctx.lineTo(landerX - 10, groundY - 24);
    ctx.moveTo(landerX + 24, groundY);
    ctx.lineTo(landerX + 10, groundY - 24);
    ctx.stroke();
    drawShipSilhouette(ctx, landerX, groundY - 32, 1.35, -Math.PI / 2, false);

    // Excavation sites
    for (const site of planet.sites) {
      const sx = st.x + site.x;
      const sy = groundY;
      const isFrag = Boolean(site.fragmentIndex);

      if (isFrag) {
        // Pulsing beacon spire
        const pulse = 18 + ((state.time * 24) % 34);
        ctx.strokeStyle = site.excavated ? 'rgba(82, 209, 160, 0.45)' : 'rgba(255, 209, 102, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy - 46, pulse, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();

        ctx.fillStyle = '#25354f';
        ctx.strokeStyle = site.excavated ? PALETTE.emerald : PALETTE.gold;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - 16, sy);
        ctx.lineTo(sx - 5, sy - 48);
        ctx.lineTo(sx + 5, sy - 48);
        ctx.lineTo(sx + 16, sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = site.excavated ? PALETTE.emerald : PALETTE.gold;
        ctx.beginPath();
        ctx.arc(sx, sy - 50, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Salvage pod / monolith
        ctx.fillStyle = '#26334a';
        ctx.strokeStyle = site.excavated ? PALETTE.textDim : PALETTE.cyan;
        ctx.lineWidth = 1.8;
        roundRect(ctx, sx - 18, sy - 28, 36, 28, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = site.excavated ? PALETTE.textDim : PALETTE.cyan;
        ctx.beginPath();
        ctx.arc(sx, sy - 16, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Site label & click prompt
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = isFrag ? PALETTE.gold : PALETTE.text;
      ctx.fillText(site.name, sx, sy + 16);

      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = site.excavated ? PALETTE.emerald : isFrag ? PALETTE.gold : PALETTE.cyan;
      ctx.fillText(
        site.excavated ? (isFrag ? '[FRAGMENT DECODED]' : '[EXCAVATED]') : '[CLICK TO EXCAVATE]',
        sx,
        sy + 32,
      );

      if (!site.excavated) {
        regions.push({
          id: `site-${site.id}`,
          x: sx - 54,
          y: sy - 64,
          w: 108,
          h: 104,
          action: { type: 'excavateSite', siteId: site.id },
        });
      }
    }

    // Survey Rover
    drawRover(ctx, st.x + state.rover.x, groundY + 2, state.rover.facing, state.time);

    // Header stamp
    ctx.fillStyle = 'rgba(10, 18, 34, 0.72)';
    roundRect(ctx, st.x + 14, st.y + 14, 340, 30, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`SURFACE // ${planet.name.toUpperCase()} (${pal.label})`, st.x + 26, st.y + 29);

    // Bottom bar
    const dockY = st.y + st.h - 72;
    roundRect(ctx, st.x + 14, dockY, st.w - 28, 58, 6);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.92)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const remainingSites = planet.sites.filter((s) => !s.excavated).length;
    ctx.fillText(
      remainingSites > 0
        ? `Click a highlighted surface site to deploy the rover and excavate.`
        : `All surface sites on ${planet.name} excavated. Ready to return to orbit.`,
      st.x + 28,
      dockY + 29,
    );

    drawButton(ctx, regions, {
      id: 'btn-leave-surface',
      x: st.x + st.w - 190,
      y: dockY + 10,
      w: 162,
      h: 38,
      label: 'RETURN TO ORBIT',
      accent: PALETTE.cyan,
      action: { type: 'leaveSurface' },
    });

    ctx.restore();
    roundRect(ctx, st.x, st.y, st.w, st.h, 8);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawBanner(ctx, state);
  }

  function drawTitleView(ctx, state, regions) {
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    drawStarfield(ctx, 0, 0, CANVAS.width, CANVAS.height, state.time);

    // Hero planet on right
    const heroPlanet = {
      type: 'ice',
      seed: 77,
    };
    drawPlanetGlobe(ctx, 980, 370, 175, heroPlanet, state.time);

    // Sweeping signal arcs from Haven
    for (let i = 0; i < 3; i += 1) {
      const r = 210 + ((state.time * 28 + i * 70) % 210);
      ctx.strokeStyle = `rgba(82, 242, 200, ${Math.max(0, 0.45 - r / 520).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(980, 370, r, Math.PI * 0.75, Math.PI * 1.35);
      ctx.stroke();
    }

    // SSV Kestrel hero ship
    drawShipSilhouette(ctx, 210, 215 + Math.sin(state.time * 1.8) * 6, 3.2, -0.08, true);

    // Title typography
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText('DEEP SPACE SURVEY // SSV KESTREL', 96, 290);

    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 58px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText('THE LAST SIGNAL', 92, 318);

    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = '16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const premise = [
      'The colony ship CSV Haven vanished after transmitting one garbled beacon.',
      'Chart 8 star systems, manage fuel and probes, recover 3 Signal Fragments',
      'from alien worlds, and triangulate Haven before your tanks run dry.',
    ];
    premise.forEach((line, i) => {
      ctx.fillText(line, 96, 398 + i * 26);
    });

    drawButton(ctx, regions, {
      id: 'btn-launch',
      x: 96,
      y: 505,
      w: 270,
      h: 58,
      label: 'LAUNCH EXPEDITION',
      sublabel: 'PRESS ENTER OR CLICK',
      accent: PALETTE.cyan,
      filled: true,
      action: { type: 'startExpedition' },
    });

    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText(`MOUSE TO NAVIGATE  ·  ESC BACK  ·  M MUTE  ·  GALAXY SEED #${state.seed}`, 96, 592);
  }

  function drawEndView(ctx, state, regions, isDrift) {
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    drawStarfield(ctx, 0, 0, CANVAS.width, CANVAS.height, state.time);

    if (!isDrift) {
      // Haven colony ship reunion scene
      const hx = 910;
      const hy = 350;
      const glow = ctx.createRadialGradient(hx, hy, 20, hx, hy, 230);
      glow.addColorStop(0, 'rgba(82, 242, 200, 0.32)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(hx, hy, 230, 0, Math.PI * 2);
      ctx.fill();

      // CSV Haven silhouette: central spine + habitat wheel
      ctx.save();
      ctx.translate(hx, hy);
      ctx.strokeStyle = '#a8f0ff';
      ctx.fillStyle = '#1b354d';
      ctx.lineWidth = 3;
      ctx.fillRect(-130, -14, 260, 28);
      ctx.strokeRect(-130, -14, 260, 28);

      ctx.beginPath();
      ctx.ellipse(-20, 0, 38, 118, 0, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.emerald;
      ctx.lineWidth = 8;
      ctx.stroke();

      // Lit habitat windows
      ctx.fillStyle = PALETTE.gold;
      for (let i = -90; i <= 90; i += 24) {
        ctx.fillRect(i, -4, 10, 8);
      }
      ctx.restore();

      // Approaching SSV Kestrel
      drawShipSilhouette(ctx, 640, 360 + Math.sin(state.time * 2) * 4, 2.2, -0.05, true);
    } else {
      // Dignified silent drift scene
      drawShipSilhouette(ctx, 900, 360 + Math.sin(state.time * 0.9) * 5, 2.8, 0.25, false);
      ctx.fillStyle = 'rgba(239, 71, 111, 0.65)';
      ctx.beginPath();
      ctx.arc(920, 365, 4 + Math.sin(state.time * 4) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Summary card on left
    roundRect(ctx, 76, 92, 510, 536, 10);
    ctx.fillStyle = 'rgba(11, 19, 36, 0.94)';
    ctx.fill();
    ctx.strokeStyle = isDrift ? PALETTE.crimson : PALETTE.emerald;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = isDrift ? PALETTE.crimson : PALETTE.emerald;
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText(isDrift ? 'EXPEDITION TERMINATED // FUEL EXHAUSTED' : 'MISSION COMPLETE // SIGNAL TRIANGULATED', 108, 126);

    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 40px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText(isDrift ? 'ADRIFT IN THE DEEP' : 'HAVEN FOUND', 108, 152);

    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = '14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const summary = isDrift
      ? [
          'The SSV Kestrel ran out of fuel beyond the reach of any ice giant',
          'or relay station. Her distress beacon now joins the quiet dark.',
        ]
      : [
          'Following the triangulated beacon, SSV Kestrel docked with CSV Haven.',
          'All colony cryo-bays report nominal vitals. The long watch is over.',
        ];
    summary.forEach((line, i) => ctx.fillText(line, 108, 212 + i * 22));

    // Stats grid
    const stats = [
      { label: 'DAYS ELAPSED', value: `${state.day}` },
      { label: 'DATA COLLECTED', value: `${state.data}` },
      { label: 'DISCOVERIES', value: `${state.discoveries}` },
      { label: 'FRAGMENTS', value: `${state.fragmentsFound}/${ECONOMY.fragmentsNeeded}` },
      { label: 'FUEL LEFT', value: `${state.fuel}` },
      { label: 'PROBES LEFT', value: `${state.probes}` },
    ];
    stats.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const sx = 108 + col * 226;
      const sy = 282 + row * 68;
      roundRect(ctx, sx, sy, 212, 56, 6);
      ctx.fillStyle = '#0f1c33';
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = PALETTE.textDim;
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(item.label, sx + 14, sy + 10);

      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(item.value, sx + 14, sy + 27);
    });

    drawButton(ctx, regions, {
      id: 'btn-restart',
      x: 108,
      y: 526,
      w: 250,
      h: 56,
      label: isDrift ? 'RESTART EXPEDITION' : 'PLAY AGAIN',
      sublabel: `SEED #${state.seed}`,
      accent: isDrift ? PALETTE.amber : PALETTE.emerald,
      filled: true,
      action: { type: 'restart' },
    });
  }

  return {
    render(ctx, state, audio) {
      const regions = [];
      ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);

      if (state.view === VIEWS.TITLE) {
        drawTitleView(ctx, state, regions);
        return regions;
      }
      if (state.view === VIEWS.END) {
        drawEndView(ctx, state, regions, false);
        return regions;
      }
      if (state.view === VIEWS.DRIFT) {
        drawEndView(ctx, state, regions, true);
        return regions;
      }

      ctx.fillStyle = PALETTE.bg;
      ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
      drawTopHud(ctx, state, audio, regions);
      drawRightPanel(ctx, state, regions);

      if (state.view === VIEWS.MAP) {
        drawMapView(ctx, state, regions);
      } else if (state.view === VIEWS.SYSTEM) {
        drawSystemView(ctx, state, regions);
      } else if (state.view === VIEWS.SURFACE) {
        drawSurfaceView(ctx, state, regions);
      }

      return regions;
    },
  };
}
