/**
 * AnimeField: Delicate drifting notched sakura blossom petals across both
 * dusty sakura-rose and crisp white editorial bands.
 * Exposes setPaused(bool) and destroy().
 */
export function initAnimeField(canvas) {
  if (!canvas) return null;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let paused = false;

  const pointer = { x: -9999, y: -9999, active: false };

  // Balanced fills + subtle edge strokes so petals read gracefully on #dbaeb3 AND #ffffff
  const petalStyles = [
    { fill: 'rgba(255, 245, 247, 0.78)', stroke: 'rgba(184, 74, 104, 0.30)' },
    { fill: 'rgba(246, 210, 218, 0.68)', stroke: 'rgba(140, 45, 69, 0.22)' },
    { fill: 'rgba(224, 154, 167, 0.42)', stroke: 'rgba(127, 36, 59, 0.18)' }
  ];

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resize();
  window.addEventListener('resize', resize);

  const onMouseMove = (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  };

  window.addEventListener('mousemove', onMouseMove, { passive: true });

  const petalCount = Math.min(26, Math.max(12, Math.floor(width / 60)));
  const petals = Array.from({ length: petalCount }, () => createPetal(true));

  function createPetal(randomY = false) {
    const style = petalStyles[Math.floor(Math.random() * petalStyles.length)];
    return {
      x: Math.random() * (width + 120),
      y: randomY ? Math.random() * height : -20 - Math.random() * 90,
      size: 5 + Math.random() * 6.5,
      speedY: 0.32 + Math.random() * 0.58,
      speedX: -0.22 - Math.random() * 0.42,
      swayAmp: 0.28 + Math.random() * 0.45,
      swayPhase: Math.random() * Math.PI * 2,
      spin: Math.random() * Math.PI * 2,
      spinSpeed: (Math.random() - 0.5) * 0.022,
      tumblePhase: Math.random() * Math.PI * 2,
      tumbleSpeed: 0.016 + Math.random() * 0.022,
      fill: style.fill,
      stroke: style.stroke
    };
  }

  function drawSakuraPetal(size) {
    // Classic single sakura petal with subtle tip cleft notch
    ctx.beginPath();
    ctx.moveTo(0, size * 0.92);
    ctx.bezierCurveTo(
      size * 0.78,
      size * 0.42,
      size * 0.76,
      -size * 0.48,
      size * 0.22,
      -size * 0.9
    );
    ctx.lineTo(0, -size * 0.62);
    ctx.lineTo(-size * 0.22, -size * 0.9);
    ctx.bezierCurveTo(
      -size * 0.76,
      -size * 0.48,
      -size * 0.78,
      size * 0.42,
      0,
      size * 0.92
    );
    ctx.closePath();
  }

  let rafId = null;

  const draw = (time) => {
    if (paused) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(draw);
    ctx.clearRect(0, 0, width, height);

    ctx.lineWidth = 0.75;
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.y += p.speedY;
      p.x += p.speedX + Math.sin(time * 0.001 + p.swayPhase) * p.swayAmp;
      p.spin += p.spinSpeed;
      p.tumblePhase += p.tumbleSpeed;

      // Gentle breeze push away from cursor
      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 120) {
          const force = (1 - dist / 120) * 1.0;
          p.x += (dx / dist) * force;
          p.y += (dy / dist) * force * 0.45;
        }
      }

      if (p.y > height + 32 || p.x < -48) {
        petals[i] = createPetal(false);
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.scale(Math.cos(p.tumblePhase) * 0.75 + 0.25 * Math.sign(Math.cos(p.tumblePhase) || 1), 1);
      drawSakuraPetal(p.size);
      ctx.fillStyle = p.fill;
      ctx.fill();
      ctx.strokeStyle = p.stroke;
      ctx.stroke();
      ctx.restore();
    }
  };

  rafId = requestAnimationFrame(draw);

  return {
    setPaused: (nextPaused) => {
      paused = Boolean(nextPaused);
      if (paused) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        ctx.clearRect(0, 0, width, height);
      } else if (rafId === null) {
        rafId = requestAnimationFrame(draw);
      }
    },
    destroy: () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
    }
  };
}

export default initAnimeField;
