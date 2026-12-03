// Every pixel of Cinder Coast Rally: the track and its decorations, the cars
// with their own silhouettes, the heads-up display that stays off the road,
// and the menu, countdown and results screens.
import { COLORS, TOTAL_LAPS } from './config.js';
import { drawParticles } from './particles.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/** The camera: centred on the player with a look ahead, easing out with speed. */
export function cameraFor(canvas, player, zoom) {
  const scale = (canvas.height / 640) * zoom;
  const look = 0.35;
  return {
    scale,
    x: player.x + player.vx * look,
    y: player.y + player.vy * look,
  };
}

/** Paint one frame of whatever screen the game is on. */
export function paintScene(ctx, canvas, game) {
  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (game.screen === 'menu') {
    drawMenu(ctx, canvas, game);
  } else {
    drawWorld(ctx, canvas, game);
    drawHud(ctx, canvas, game);
    if (game.screen === 'countdown') drawCountdown(ctx, canvas, game);
    if (game.screen === 'paused') drawPaused(ctx, canvas);
    if (game.screen === 'finished') drawResults(ctx, canvas, game);
  }
  ctx.restore();
}

function drawWorld(ctx, canvas, game) {
  const race = game.race;
  const cam = cameraFor(canvas, race.player, race.zoom);
  ctx.fillStyle = game.track.def.ground[0];
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, game);
  drawTrack(ctx, game);
  drawDecorations(ctx, game);
  drawParticles(ctx, race.particles);
  const order = [...race.cars].sort((a, b) => (a.y - b.y));
  for (const car of order) drawCar(ctx, car, car === race.player);
  ctx.restore();
  drawSpeedLines(ctx, canvas, race);
}

function drawGround(ctx, game) {
  const b = game.track.bounds;
  const ground = game.track.def.ground;
  ctx.fillStyle = ground[1];
  const cell = 260;
  for (let x = Math.floor(b.minX / cell) * cell; x < b.maxX; x += cell) {
    for (let y = Math.floor(b.minY / cell) * cell; y < b.maxY; y += cell) {
      if (((x + y) / cell) % 2 === 0) ctx.fillRect(x, y, cell, cell);
    }
  }
  // Sandy patches around the circuit's outer edge, for a coast feel.
  ctx.fillStyle = '#c9b183';
  ctx.globalAlpha = 0.07;
  for (const d of game.track.decorations) {
    if (d.kind !== 'bush') continue;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function trackPath(track) {
  const path = new Path2D();
  const s = track.samples;
  path.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i++) path.lineTo(s[i].x, s[i].y);
  path.closePath();
  return path;
}

function edgePath(track, side) {
  const path = new Path2D();
  const s = track.samples;
  const hw = track.halfWidth;
  let started = false;
  for (let i = 0; i < s.length; i++) {
    const x = s[i].x + -s[i].ty * side * hw;
    const y = s[i].y + s[i].tx * side * hw;
    if (!started) {
      path.moveTo(x, y);
      started = true;
    } else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

function drawTrack(ctx, game) {
  const track = game.track;
  const hw = track.halfWidth;
  const path = trackPath(track);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8f948f';
  ctx.lineWidth = hw * 2 + 14;
  ctx.stroke(path);
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = hw * 2;
  ctx.stroke(path);
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  ctx.lineWidth = 3;
  ctx.setLineDash([30, 38]);
  ctx.stroke(path);
  ctx.setLineDash([]);
  // Edge lines, then red-and-white curbs where the corner bites.
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = 3;
  ctx.stroke(edgePath(track, 1));
  ctx.stroke(edgePath(track, -1));
  drawCurbs(ctx, track);
  drawStartLine(ctx, track);
}

function drawCurbs(ctx, track) {
  const s = track.samples;
  const hw = track.halfWidth;
  ctx.lineWidth = 8;
  let i = 0;
  while (i < s.length) {
    if (s[i].curv < 0.011) {
      i++;
      continue;
    }
    let j = i;
    while (j < s.length && s[j].curv >= 0.011) j++;
    for (let side = -1; side <= 1; side += 2) {
      for (let k = i; k < j; k += 2) {
        const a = s[k];
        const b = s[Math.min(k + 1, s.length - 1)];
        ctx.strokeStyle = Math.floor(k / 2) % 2 === 0 ? COLORS.curbRed : COLORS.curbWhite;
        ctx.beginPath();
        ctx.moveTo(a.x + -a.ty * side * (hw + 2), a.y + a.tx * side * (hw + 2));
        ctx.lineTo(b.x + -b.ty * side * (hw + 2), b.y + b.tx * side * (hw + 2));
        ctx.stroke();
      }
    }
    i = j;
  }
}

function drawStartLine(ctx, track) {
  const s = track.samples[0];
  const hw = track.halfWidth;
  const angle = Math.atan2(s.ty, s.tx);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(angle);
  const cols = 8;
  const rows = 2;
  const cw = (hw * 2) / cols;
  const ch = 13;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? COLORS.startWhite : COLORS.startBlack;
      ctx.fillRect(-ch + r * ch, -hw + c * cw, ch, cw);
    }
  }
  ctx.restore();
}

function drawDecorations(ctx, game) {
  for (const d of game.track.decorations) {
    if (d.kind === 'tree') {
      ctx.fillStyle = '#3d5c33';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.shade > 0.5 ? '#4c7040' : '#456a39';
      ctx.beginPath();
      ctx.arc(d.x - d.size * 0.2, d.y - d.size * 0.2, d.size * 0.62, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'rock') {
      ctx.fillStyle = '#8d8f8a';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a9aba4';
      ctx.beginPath();
      ctx.arc(d.x - d.size * 0.18, d.y - d.size * 0.18, d.size * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'tyres') {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = '#22242a';
        ctx.beginPath();
        ctx.arc(d.x + (k - 1) * 13, d.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2efe8';
        ctx.beginPath();
        ctx.arc(d.x + (k - 1) * 13, d.y, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** One car, drawn as its own silhouette: coupe, hatch or winged single-seater. */
export function drawCar(ctx, car, isPlayer) {
  const spec = car.spec;
  const w = spec.width;
  const len = spec.length;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Soft shadow, offset down and right.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(3, 4, len * 0.52, w * 0.62, car.heading, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.heading);
  // Tyres.
  ctx.fillStyle = '#15161a';
  const tw = 7;
  const tl = 9;
  const tx = len * 0.28;
  const ty = w / 2 - 1;
  ctx.fillRect(tx - tl / 2, -ty - tw / 2, tl, tw);
  ctx.fillRect(tx - tl / 2, ty - tw / 2, tl, tw);
  ctx.fillRect(-tx - tl / 2, -ty - tw / 2, tl, tw);
  ctx.fillRect(-tx - tl / 2, ty - tw / 2, tl, tw);
  // Body silhouette.
  ctx.fillStyle = car.paint.color;
  ctx.beginPath();
  if (spec.body === 'coupe') {
    ctx.moveTo(len / 2, 0);
    ctx.lineTo(len * 0.28, -w / 2);
    ctx.lineTo(-len * 0.3, -w / 2);
    ctx.lineTo(-len / 2, -w * 0.3);
    ctx.lineTo(-len / 2, w * 0.3);
    ctx.lineTo(-len * 0.3, w / 2);
    ctx.lineTo(len * 0.28, w / 2);
  } else if (spec.body === 'hatch') {
    ctx.moveTo(len * 0.34, 0);
    ctx.lineTo(len * 0.42, -w / 2);
    ctx.lineTo(-len * 0.32, -w / 2);
    ctx.lineTo(-len / 2, -w * 0.34);
    ctx.lineTo(-len / 2, w * 0.34);
    ctx.lineTo(-len * 0.32, w / 2);
    ctx.lineTo(len * 0.42, w / 2);
  } else {
    // Winged: long nose, side pods, front and rear wings.
    ctx.moveTo(len / 2, 0);
    ctx.lineTo(len * 0.34, -w * 0.22);
    ctx.lineTo(-len * 0.1, -w * 0.3);
    ctx.lineTo(-len * 0.42, -w * 0.42);
    ctx.lineTo(-len / 2, -w * 0.3);
    ctx.lineTo(-len / 2, w * 0.3);
    ctx.lineTo(-len * 0.42, w * 0.42);
    ctx.lineTo(-len * 0.1, w * 0.3);
    ctx.lineTo(len * 0.34, w * 0.22);
    ctx.fill();
    ctx.fillRect(len * 0.34, -w * 0.62, 6, w * 1.24);
    ctx.fillRect(-len / 2 - 4, -w * 0.62, 6, w * 1.24);
    ctx.beginPath();
  }
  ctx.closePath();
  ctx.fill();
  // Windshield, stripe and nose detail.
  ctx.fillStyle = 'rgba(210, 228, 240, 0.9)';
  ctx.beginPath();
  ctx.ellipse(len * 0.05, 0, len * 0.14, w * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = spec.accent;
  ctx.fillRect(-len * 0.18, -w * 0.12, len * 0.36, w * 0.24);
  ctx.fillStyle = '#f5f3ec';
  ctx.fillRect(len * 0.4, -w * 0.3, 4, w * 0.6);
  if (isPlayer) {
    ctx.strokeStyle = '#ffc53d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.56, w * 0.66, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpeedLines(ctx, canvas, race) {
  const norm = Math.min(Math.hypot(race.player.vx, race.player.vy) / race.player.spec.topSpeed, 1);
  if (norm < 0.72 || race.player.offTrack) return;
  const alpha = (norm - 0.72) * 1.8;
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${Math.min(alpha, 0.32)})`;
  ctx.lineWidth = 2;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.35;
    const r1 = Math.min(canvas.width, canvas.height) * 0.44;
    const r2 = r1 + 16 + norm * 18;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
    ctx.stroke();
  }
  ctx.restore();
}

function formatLap(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawHud(ctx, canvas, game) {
  const race = game.race;
  const player = race.player;
  const W = canvas.width;
  // Lap and position, top left, off the road.
  panel(ctx, 16, 14, 196, 86);
  text(ctx, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 48, 26, COLORS.hudText);
  text(ctx, `P${race.position} / ${race.cars.length}`, 30, 82, 24, COLORS.hudAccent);
  // Speed, top right.
  panel(ctx, W - 196, 14, 180, 86);
  text(ctx, `${player.speedKmh}`, W - 30, 62, 40, COLORS.hudText, 'right');
  text(ctx, 'km/h', W - 30, 86, 15, '#c9c6bd', 'right');
  if (player.drifting) text(ctx, 'DRIFT', W - 106, 126, 18, COLORS.hudAccent, 'center');
  // Lap times, bottom left.
  const times = player.lapTimes.slice(-3);
  if (times.length > 0) {
    panel(ctx, 16, canvas.height - 34 - times.length * 24, 196, 20 + times.length * 24);
    times.forEach((t, i) => {
      text(ctx, `LAP ${player.lapTimes.length - times.length + i + 1}`, 30, canvas.height - 22 - (times.length - 1 - i) * 24, 14, '#c9c6bd');
      text(ctx, formatLap(t), 196, canvas.height - 22 - (times.length - 1 - i) * 24, 14, COLORS.hudText, 'right');
    });
  }
  drawMinimap(ctx, canvas, game);
  if (player.offTrack && game.screen === 'race') {
    text(ctx, 'OFF TRACK', W / 2, canvas.height - 26, 20, COLORS.hudAccent, 'center');
  }
  if (game.screen === 'race' && player.lap === TOTAL_LAPS && !player.finished) {
    text(ctx, 'FINAL LAP', W / 2, 120, 26, COLORS.hudAccent, 'center');
  }
}

function drawMinimap(ctx, canvas, game) {
  const track = game.track;
  const b = track.bounds;
  const mw = 200;
  const mh = 140;
  const x0 = canvas.width - mw - 16;
  const y0 = canvas.height - mh - 16;
  panel(ctx, x0 - 8, y0 - 8, mw + 16, mh + 16);
  const scale = Math.min(mw / (b.maxX - b.minX), mh / (b.maxY - b.minY));
  const ox = x0 + (mw - (b.maxX - b.minX) * scale) / 2;
  const oy = y0 + (mh - (b.maxY - b.minY) * scale) / 2;
  const map = (x, y) => [ox + (x - b.minX) * scale, oy + (y - b.minY) * scale];
  ctx.strokeStyle = 'rgba(245,243,236,0.85)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const s = track.samples;
  let p = map(s[0].x, s[0].y);
  ctx.moveTo(p[0], p[1]);
  for (let i = 4; i < s.length; i += 4) {
    p = map(s[i].x, s[i].y);
    ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of game.race.cars) {
    p = map(car.x, car.y);
    ctx.fillStyle = car === game.race.player ? COLORS.hudAccent : '#d8d5cc';
    ctx.beginPath();
    ctx.arc(p[0], p[1], car === game.race.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCountdown(ctx, canvas, game) {
  const race = game.race;
  const left = race.countdown;
  const label = left > 2.2 ? '3' : left > 1.2 ? '2' : left > 0.2 ? '1' : 'GO!';
  const frac = left > 0.2 ? 1 - ((left % 1) / 1) : 1;
  const size = 110 + Math.sin(Math.min(frac, 1) * Math.PI) * 18;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 12, 18, 0.25)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  text(ctx, label, canvas.width / 2, canvas.height / 2 + size / 3, size, label === 'GO!' ? '#7ddb6a' : COLORS.hudText, 'center');
  text(ctx, game.track.def.name, canvas.width / 2, canvas.height / 2 + size / 3 + 54, 26, COLORS.hudText, 'center');
  ctx.restore();
}

function drawPaused(ctx, canvas) {
  ctx.fillStyle = 'rgba(10, 12, 18, 0.55)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  text(ctx, 'PAUSED', canvas.width / 2, canvas.height / 2, 54, COLORS.hudText, 'center');
  text(ctx, 'P or Esc to resume', canvas.width / 2, canvas.height / 2 + 44, 20, '#c9c6bd', 'center');
}

function drawMenu(ctx, canvas, game) {
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#141821';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'CINDER COAST', W / 2, 104, 58, COLORS.hudText, 'center');
  text(ctx, 'RALLY', W / 2, 160, 58, COLORS.hudAccent, 'center');
  text(ctx, 'Three laps. Six cars. One coast road.', W / 2, 196, 19, '#c9c6bd', 'center');
  // Track cards.
  const cardW = 300;
  const cardH = 118;
  const gap = 24;
  const totalW = cardW * 3 + gap * 2;
  const x0 = (W - totalW) / 2;
  const y0 = 236;
  game.menuTrackRects = [];
  game.tracks.forEach((def, i) => {
    const x = x0 + i * (cardW + gap);
    const selected = game.selectedTrack === i;
    ctx.fillStyle = selected ? '#2b3446' : '#1d232e';
    roundRect(ctx, x, y0, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.hudAccent : '#3a4356';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, y0, cardW, cardH, 12);
    ctx.stroke();
    text(ctx, def.name, x + 20, y0 + 38, 23, COLORS.hudText);
    text(ctx, def.tag, x + 20, y0 + 66, 14, '#c9c6bd');
    text(ctx, selected ? 'SELECTED' : 'CLICK TO PICK', x + 20, y0 + 96, 13, selected ? COLORS.hudAccent : '#8b93a3');
    game.menuTrackRects.push([x, y0, cardW, cardH]);
  });
  // Car cards with stat bars.
  const cy0 = y0 + cardH + 28;
  game.menuCarRects = [];
  game.cars.forEach((spec, i) => {
    const x = x0 + i * (cardW + gap);
    const selected = game.selectedCar === i;
    ctx.fillStyle = selected ? '#2b3446' : '#1d232e';
    roundRect(ctx, x, cy0, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.hudAccent : '#3a4356';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, cy0, cardW, cardH, 12);
    ctx.stroke();
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.ellipse(x + 40, cy0 + 34, 24, 13, -0.3, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, spec.name, x + 76, cy0 + 40, 22, COLORS.hudText);
    const bars = [
      ['SPEED', spec.topSpeed / 600],
      ['ACCEL', spec.accel / 450],
      ['GRIP', spec.grip / 1.3],
    ];
    bars.forEach(([label, v], bi) => {
      const by = cy0 + 58 + bi * 18;
      text(ctx, label, x + 20, by + 4, 11, '#8b93a3');
      ctx.fillStyle = '#3a4356';
      ctx.fillRect(x + 76, by - 6, 180, 8);
      ctx.fillStyle = spec.accent;
      ctx.fillRect(x + 76, by - 6, 180 * Math.min(v, 1), 8);
    });
    game.menuCarRects.push([x, cy0, cardW, cardH]);
  });
  // Start button.
  const bw = 320;
  const bh = 58;
  const bx = (W - bw) / 2;
  const by = cy0 + cardH + 34;
  ctx.fillStyle = '#ffc53d';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  text(ctx, 'START RACE', W / 2, by + 38, 24, '#1d232e', 'center');
  game.menuStartRect = [bx, by, bw, bh];
  text(ctx, 'Arrows / WASD to drive · Space to drift · R to reset · P to pause · M to mute', W / 2, by + 92, 15, '#8b93a3', 'center');
  text(ctx, 'Up / Down picks a track · Left / Right picks a car · Enter starts', W / 2, by + 116, 15, '#8b93a3', 'center');
}

function drawResults(ctx, canvas, game) {
  const race = game.race;
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = 'rgba(10, 12, 18, 0.6)';
  ctx.fillRect(0, 0, W, H);
  const pw = 460;
  const ph = 430;
  const px = (W - pw) / 2;
  const py = (H - ph) / 2;
  panel(ctx, px, py, pw, ph);
  const player = race.player;
  text(ctx, player.finished ? `FINISHED — P${race.position}` : 'RACE OVER', W / 2, py + 52, 34, COLORS.hudAccent, 'center');
  text(ctx, `${game.track.def.name} · ${game.playerCarName}`, W / 2, py + 82, 16, '#c9c6bd', 'center');
  const standings = race.standings;
  standings.forEach((entry, i) => {
    const y = py + 122 + i * 34;
    const isPlayer = entry.car === player;
    text(ctx, `P${i + 1}`, px + 36, y, 19, isPlayer ? COLORS.hudAccent : COLORS.hudText);
    text(ctx, entry.name, px + 86, y, 19, isPlayer ? COLORS.hudAccent : COLORS.hudText);
    text(ctx, entry.timeText, px + pw - 36, y, 19, '#c9c6bd', 'right');
  });
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : 0;
  text(ctx, `Best lap ${formatLap(best)}`, W / 2, py + 122 + standings.length * 34 + 22, 18, COLORS.hudText, 'center');
  // Buttons.
  const bw = 200;
  const bh = 48;
  const by = py + ph - 70;
  const bx1 = px + 24;
  const bx2 = px + pw - 24 - bw;
  ctx.fillStyle = '#ffc53d';
  roundRect(ctx, bx1, by, bw, bh, 10);
  ctx.fill();
  text(ctx, 'RACE AGAIN', bx1 + bw / 2, by + 31, 18, '#1d232e', 'center');
  ctx.fillStyle = '#2b3446';
  roundRect(ctx, bx2, by, bw, bh, 10);
  ctx.fill();
  text(ctx, 'CHANGE SETUP', bx2 + bw / 2, by + 31, 18, COLORS.hudText, 'center');
  game.resultsAgainRect = [bx1, by, bw, bh];
  game.resultsSetupRect = [bx2, by, bw, bh];
}
