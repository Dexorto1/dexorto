/**
 * Sakura Editorial Reticle Cursor & Petal Trail System
 * - Gates cursor:none behind body.has-custom-cursor so native cursor stays safe on fallback
 * - Uses event delegation so dynamic heatmap cells & dock controls react cleanly
 * - Emits delicate sakura-rose & ink geometric motes and expanding diamond click bursts
 */
export function initCustomCursor() {
  if (
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return null;
  }

  const dot = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  const ambientBg = document.getElementById('cursor-ambient-bg');
  const trailCanvas = document.getElementById('cursor-trail-canvas');

  if (!dot || !ring) return null;

  document.body.classList.add('has-custom-cursor');

  const ctx = trailCanvas ? trailCanvas.getContext('2d') : null;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resizeTrail = () => {
    if (!trailCanvas || !ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    trailCanvas.width = Math.floor(window.innerWidth * dpr);
    trailCanvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  if (trailCanvas && ctx) {
    resizeTrail();
    window.addEventListener('resize', resizeTrail);
  }

  let mouseX = -200;
  let mouseY = -200;
  let ringX = -200;
  let ringY = -200;
  let lastSpawnX = -200;
  let lastSpawnY = -200;
  let velocityX = 0;
  let velocityY = 0;
  let isVisible = false;
  let isDown = false;

  const motes = [];
  const bursts = [];
  const motePalette = ['#8c2d45', '#b84a68', '#0f0d0e'];

  const lerp = (start, end, factor) => start + (end - start) * factor;

  const spawnMote = (x, y, vx, vy) => {
    if (motes.length >= 22) motes.shift();
    motes.push({
      x: x + (Math.random() - 0.5) * 6,
      y: y + (Math.random() - 0.5) * 6,
      vx: vx * 0.1 + (Math.random() - 0.5) * 0.6,
      vy: vy * 0.1 + (Math.random() - 0.5) * 0.6 - 0.18,
      size: 2.2 + Math.random() * 2.6,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.12,
      life: 1,
      decay: 0.036 + Math.random() * 0.02,
      color: motePalette[Math.floor(Math.random() * motePalette.length)],
      kind: Math.random() > 0.45 ? 'petal' : 'diamond'
    });
  };

  const spawnBurst = (x, y) => {
    bursts.push({
      x,
      y,
      radius: 7,
      maxRadius: 30,
      rotation: Math.random() * Math.PI * 0.5,
      life: 1
    });
    for (let i = 0; i < 5; i++) {
      const angle = (Math.PI * 2 * i) / 5 + Math.random() * 0.3;
      const speed = 1.4 + Math.random() * 1.2;
      spawnMote(x, y, Math.cos(angle) * speed * 5.5, Math.sin(angle) * speed * 5.5);
    }
  };

  const onMouseMove = (e) => {
    const prevX = mouseX;
    const prevY = mouseY;
    mouseX = e.clientX;
    mouseY = e.clientY;

    if (prevX > -100) {
      velocityX = mouseX - prevX;
      velocityY = mouseY - prevY;
    }

    if (!isVisible) {
      isVisible = true;
      ringX = mouseX;
      ringY = mouseY;
      lastSpawnX = mouseX;
      lastSpawnY = mouseY;
      dot.style.opacity = '1';
      ring.style.opacity = '1';
      if (ambientBg) ambientBg.classList.add('active');
    }

    dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;

    if (ambientBg) {
      ambientBg.style.setProperty('--cursor-client-x', `${mouseX}px`);
      ambientBg.style.setProperty('--cursor-client-y', `${mouseY}px`);
    }

    const distSinceSpawn = Math.hypot(mouseX - lastSpawnX, mouseY - lastSpawnY);
    if (ctx && distSinceSpawn > 22) {
      spawnMote(mouseX, mouseY, velocityX, velocityY);
      lastSpawnX = mouseX;
      lastSpawnY = mouseY;
    }
  };

  const onMouseDown = () => {
    isDown = true;
    ring.classList.add('cursor-active');
    dot.classList.add('cursor-active');
    if (ctx && isVisible) {
      spawnBurst(mouseX, mouseY);
    }
  };

  const onMouseUp = () => {
    isDown = false;
    ring.classList.remove('cursor-active');
    dot.classList.remove('cursor-active');
  };

  const onMouseLeave = () => {
    isVisible = false;
    dot.style.opacity = '0';
    ring.style.opacity = '0';
    if (ambientBg) ambientBg.classList.remove('active');
  };

  const onMouseEnter = () => {
    isVisible = true;
    dot.style.opacity = '1';
    ring.style.opacity = '1';
    if (ambientBg) ambientBg.classList.add('active');
  };

  // Delegated hover tracking so dynamically injected heatmap cells & controls work
  const interactiveSelector = 'a, button, input, textarea, .dock-scrubber, .heatmap-cell';
  const cardSelector = '.custom-spotlight-card, .project-card, .skill-card';

  const onPointerOver = (e) => {
    if (e.target.closest(interactiveSelector)) {
      ring.classList.add('cursor-hover');
      dot.classList.add('cursor-hover');
    }
    if (e.target.closest(cardSelector)) {
      ring.classList.add('cursor-card-hover');
    }
  };

  const onPointerOut = (e) => {
    const related = e.relatedTarget;
    if (e.target.closest(interactiveSelector) && (!related || !related.closest(interactiveSelector))) {
      ring.classList.remove('cursor-hover');
      dot.classList.remove('cursor-hover');
    }
    if (e.target.closest(cardSelector) && (!related || !related.closest(cardSelector))) {
      ring.classList.remove('cursor-card-hover');
    }
  };

  window.addEventListener('mousemove', onMouseMove, { passive: true });
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  document.addEventListener('mouseleave', onMouseLeave);
  document.addEventListener('mouseenter', onMouseEnter);
  document.addEventListener('mouseover', onPointerOver);
  document.addEventListener('mouseout', onPointerOut);

  const drawMote = (m) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, m.life * 0.65);
    ctx.translate(m.x, m.y);
    ctx.rotate(m.rotation);
    ctx.fillStyle = m.color;

    if (m.kind === 'petal') {
      const s = m.size;
      ctx.beginPath();
      ctx.moveTo(0, s);
      ctx.quadraticCurveTo(s * 0.85, 0, 0, -s);
      ctx.quadraticCurveTo(-s * 0.85, 0, 0, s);
      ctx.closePath();
      ctx.fill();
    } else {
      const s = m.size * 0.85;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.65, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.65, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  let animId;
  const render = () => {
    ringX = lerp(ringX, mouseX, 0.22);
    ringY = lerp(ringY, mouseY, 0.22);

    const dx = mouseX - ringX;
    const dy = mouseY - ringY;
    const speed = Math.min(18, Math.hypot(dx, dy));
    const tiltDeg = Math.max(-8, Math.min(8, dx * 0.3));
    const scaleStretch = isDown ? 0.88 : 1 + speed * 0.0035;

    ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) rotate(${tiltDeg.toFixed(2)}deg) scale(${scaleStretch.toFixed(3)})`;

    if (ctx) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.x += m.vx;
        m.y += m.vy;
        m.vx *= 0.94;
        m.vy *= 0.94;
        m.rotation += m.spin;
        m.life -= m.decay;
        if (m.life <= 0) {
          motes.splice(i, 1);
          continue;
        }
        drawMote(m);
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.radius = lerp(b.radius, b.maxRadius, 0.18);
        b.life -= 0.06;
        if (b.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life * 0.62);
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rotation);
        ctx.strokeStyle = '#b84a68';
        ctx.lineWidth = 1.25;
        const r = b.radius;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }

    animId = requestAnimationFrame(render);
  };

  animId = requestAnimationFrame(render);

  return {
    destroy: () => {
      document.body.classList.remove('has-custom-cursor');
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      if (trailCanvas) window.removeEventListener('resize', resizeTrail);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('mouseenter', onMouseEnter);
      document.removeEventListener('mouseover', onPointerOver);
      document.removeEventListener('mouseout', onPointerOut);
      cancelAnimationFrame(animId);
    }
  };
}

export default initCustomCursor;
