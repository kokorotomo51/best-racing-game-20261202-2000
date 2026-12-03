// Tyre smoke, kicked-up dust, barrier sparks and the skid marks a drift
// leaves behind: the frame reads speed and sliding without any sound.
export function createParticles() {
  return { puffs: [], marks: [] };
}

export function puffSmoke(particles, x, y, vx, vy, random) {
  if (particles.puffs.length > 420) return;
  particles.puffs.push({
    x, y,
    vx: vx + (random() - 0.5) * 30,
    vy: vy + (random() - 0.5) * 30,
    life: 0.55 + random() * 0.35,
    age: 0,
    size: 7 + random() * 7,
    kind: 'smoke',
  });
}

export function puffDust(particles, x, y, vx, vy, random) {
  if (particles.puffs.length > 420) return;
  particles.puffs.push({
    x, y,
    vx: vx + (random() - 0.5) * 40,
    vy: vy + (random() - 0.5) * 40,
    life: 0.4 + random() * 0.3,
    age: 0,
    size: 5 + random() * 6,
    kind: 'dust',
  });
}

export function puffSparks(particles, x, y, nx, ny, random) {
  for (let i = 0; i < 3; i++) {
    particles.puffs.push({
      x, y,
      vx: nx * (60 + random() * 120) + (random() - 0.5) * 60,
      vy: ny * (60 + random() * 120) + (random() - 0.5) * 60,
      life: 0.2 + random() * 0.2,
      age: 0,
      size: 2 + random() * 2,
      kind: 'spark',
    });
  }
}

export function laySkid(particles, x1, y1, x2, y2) {
  if (particles.marks.length > 900) particles.marks.shift();
  particles.marks.push({ x1, y1, x2, y2, life: 16 });
}

export function updateParticles(particles, dt) {
  const { puffs, marks } = particles;
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.age += dt;
    p.x += p.vx * dt;
    // Smoke catches the coastal breeze and lifts a little as it spreads.
    p.y += (p.vy - (p.kind === 'smoke' ? 7 : 0)) * dt;
    p.vx *= 1 - 2.2 * dt;
    p.vy *= 1 - 2.2 * dt;
    if (p.age >= p.life) puffs.splice(i, 1);
  }
  for (let i = marks.length - 1; i >= 0; i--) {
    marks[i].life -= dt;
    if (marks[i].life <= 0) marks.splice(i, 1);
  }
}

export function drawParticles(ctx, particles) {
  const { puffs, marks } = particles;
  ctx.save();
  ctx.lineCap = 'round';
  for (const m of marks) {
    ctx.strokeStyle = `rgba(20, 20, 24, ${Math.min(0.5, m.life * 0.06)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  for (const p of puffs) {
    const t = p.age / p.life;
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(225, 225, 230, ${(1 - t) * 0.5})`;
    } else if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(201, 177, 131, ${(1 - t) * 0.55})`;
    } else {
      ctx.fillStyle = `rgba(255, 196, 77, ${1 - t})`;
    }
    const size = p.size * (0.7 + t * 0.9);
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
