/**
 * AnimeField: Drifting monochrome & dark-forest-green botanical petals and crisp katana-like hairlines.
 * Gives an atmospheric Makoto Shinkai / editorial anime drift without neon glow.
 */
export function initAnimeField(canvas) {
  if (!canvas) return null;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const pointer = { x: -9999, y: -9999, active: false };

  const palette = [
    'rgba(36, 89, 64, 0.42)',   // deep pine green
    'rgba(92, 148, 118, 0.28)', // muted botanical sage
    'rgba(245, 247, 245, 0.22)' // crisp off-white ink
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

  const petalCount = Math.min(28, Math.max(14, Math.floor(width / 55)));
  const petals = Array.from({ length: petalCount }, () => createPetal(true));

  function createPetal(randomY = false) {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -24 - Math.random() * 80,
      size: 4 + Math.random() * 7,
      speedY: 0.35 + Math.random() * 0.65,
      speedX: -0.25 - Math.random() * 0.45,
      swayAmp: 0.25 + Math.random() * 0.45,
      swayPhase: Math.random() * Math.PI * 2,
      spin: Math.random() * Math.PI * 2,
      spinSpeed: (Math.random() - 0.5) * 0.025,
      tumblePhase: Math.random() * Math.PI * 2,
      tumbleSpeed: 0.02 + Math.random() * 0.025,
      color: palette[Math.floor(Math.random() * palette.length)],
      kind: Math.random() > 0.35 ? 'petal' : 'shard'
    };
  }

  // Subtle diagonal anime speed-streak lines
  const streaks = Array.from({ length: 5 }, (_, i) => ({
    x: (width / 5) * i + Math.random() * 120,
    y: Math.random() * height,
    len: 70 + Math.random() * 110,
    speed: 1.4 + Math.random() * 1.1,
    alpha: 0.04 + Math.random() * 0.05
  }));

  let rafId = null;

  const draw = (time) => {
    rafId = requestAnimationFrame(draw);
    ctx.clearRect(0, 0, width, height);

    // Draw subtle diagonal motion streaks
    ctx.lineWidth = 1;
    for (const s of streaks) {
      s.x -= s.speed * 0.6;
      s.y += s.speed;
      if (s.y - s.len > height || s.x + s.len < 0) {
        s.x = Math.random() * (width + 200);
        s.y = -s.len;
      }
      ctx.strokeStyle = `rgba(92, 148, 118, ${s.alpha})`;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.len * 0.55, s.y - s.len);
      ctx.stroke();
    }

    // Draw drifting botanical petals & geometric shards
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.y += p.speedY;
      p.x += p.speedX + Math.sin(time * 0.001 + p.swayPhase) * p.swayAmp;
      p.spin += p.spinSpeed;
      p.tumblePhase += p.tumbleSpeed;

      // Gentle cursor wind deflection
      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 130) {
          const force = (1 - dist / 130) * 1.15;
          p.x += (dx / dist) * force;
          p.y += (dy / dist) * force * 0.5;
        }
      }

      if (p.y > height + 30 || p.x < -40) {
        petals[i] = createPetal(false);
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.scale(Math.cos(p.tumblePhase), 1);
      ctx.fillStyle = p.color;

      if (p.kind === 'petal') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.quadraticCurveTo(p.size * 0.72, -p.size * 0.15, 0, p.size);
        ctx.quadraticCurveTo(-p.size * 0.72, -p.size * 0.15, 0, -p.size);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.85);
        ctx.lineTo(p.size * 0.5, 0);
        ctx.lineTo(0, p.size * 0.85);
        ctx.lineTo(-p.size * 0.5, 0);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  };

  rafId = requestAnimationFrame(draw);

  return {
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
    }
  };
}

export default initAnimeField;
