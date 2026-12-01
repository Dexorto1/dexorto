import { Renderer, Camera, Geometry, Program, Mesh } from './ogl.js';

const defaultColors = ['#f5f7f5', '#245940', '#5c9476'];

const hexToRgb = (hex) => {
  hex = hex.replace(/^#/, '');
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const int = parseInt(hex.slice(0, 6), 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
  return [r, g, b];
};

const vertex = /* glsl */ `
  attribute vec3 position;
  attribute vec4 random;
  attribute vec3 color;

  uniform mat4 modelMatrix;
  uniform mat4 viewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uTime;
  uniform float uSpread;
  uniform float uBaseSize;
  uniform float uSizeRandomness;

  varying vec4 vRandom;
  varying vec3 vColor;

  void main() {
    vRandom = random;
    vColor = color;

    vec3 pos = position * uSpread;
    pos.z *= 10.0;

    vec4 mPos = modelMatrix * vec4(pos, 1.0);
    float t = uTime;
    mPos.x += sin(t * random.z + 6.28 * random.w) * mix(0.1, 1.3, random.x);
    mPos.y += sin(t * random.y + 6.28 * random.x) * mix(0.1, 1.3, random.w);
    mPos.z += sin(t * random.w + 6.28 * random.y) * mix(0.1, 1.3, random.z);

    vec4 mvPos = viewMatrix * mPos;

    if (uSizeRandomness == 0.0) {
      gl_PointSize = uBaseSize;
    } else {
      gl_PointSize = (uBaseSize * (1.0 + uSizeRandomness * (random.x - 0.5))) / length(mvPos.xyz);
    }

    gl_Position = projectionMatrix * mvPos;
  }
`;

const fragment = /* glsl */ `
  precision highp float;

  uniform float uAlphaParticles;
  varying vec4 vRandom;
  varying vec3 vColor;

  void main() {
    vec2 uv = gl_PointCoord.xy;
    float d = length(uv - vec2(0.5));

    if (uAlphaParticles < 0.5) {
      if (d > 0.5) discard;
      gl_FragColor = vec4(vColor, 0.55);
    } else {
      float circle = smoothstep(0.5, 0.25, d) * (0.28 + 0.25 * vRandom.x);
      gl_FragColor = vec4(vColor, circle);
    }
  }
`;

/**
 * Initializes subtle WebGL atmospheric particles in monochrome & dark forest green.
 */
export function initParticles(container, options = {}) {
  if (!container) return null;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

  const {
    particleCount = 130,
    particleSpread = 11,
    speed = 0.08,
    particleColors = defaultColors,
    moveParticlesOnHover = true,
    particleHoverFactor = 0.85,
    alphaParticles = true,
    particleBaseSize = 68,
    sizeRandomness = 0.8,
    cameraDistance = 20,
    disableRotation = false,
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  } = options;

  let renderer;
  try {
    renderer = new Renderer({
      dpr: pixelRatio,
      depth: false,
      alpha: true
    });
  } catch {
    return null;
  }

  const gl = renderer.gl;
  if (!gl) return null;

  container.appendChild(gl.canvas);
  gl.clearColor(0, 0, 0, 0);

  const camera = new Camera(gl, { fov: 15 });
  camera.position.set(0, 0, cameraDistance);

  const resize = () => {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    camera.perspective({ aspect: gl.canvas.width / gl.canvas.height });
  };

  window.addEventListener('resize', resize, false);
  resize();

  const mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };

  const handleMouseMove = (e) => {
    const rect = container.getBoundingClientRect();
    const width = rect.width || window.innerWidth;
    const height = rect.height || window.innerHeight;
    mouse.targetX = ((e.clientX - rect.left) / width) * 2 - 1;
    mouse.targetY = -(((e.clientY - rect.top) / height) * 2 - 1);
  };

  if (moveParticlesOnHover) {
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
  }

  const count = particleCount;
  const positions = new Float32Array(count * 3);
  const randoms = new Float32Array(count * 4);
  const colors = new Float32Array(count * 3);
  const palette = particleColors && particleColors.length > 0 ? particleColors : defaultColors;

  for (let i = 0; i < count; i++) {
    let x, y, z, len;
    do {
      x = Math.random() * 2 - 1;
      y = Math.random() * 2 - 1;
      z = Math.random() * 2 - 1;
      len = x * x + y * y + z * z;
    } while (len > 1 || len === 0);

    const r = Math.cbrt(Math.random());
    positions.set([x * r, y * r, z * r], i * 3);
    randoms.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);

    const col = hexToRgb(palette[Math.floor(Math.random() * palette.length)]);
    colors.set(col, i * 3);
  }

  const geometry = new Geometry(gl, {
    position: { size: 3, data: positions },
    random: { size: 4, data: randoms },
    color: { size: 3, data: colors }
  });

  const program = new Program(gl, {
    vertex,
    fragment,
    uniforms: {
      uTime: { value: 0 },
      uSpread: { value: particleSpread },
      uBaseSize: { value: particleBaseSize * pixelRatio },
      uSizeRandomness: { value: sizeRandomness },
      uAlphaParticles: { value: alphaParticles ? 1 : 0 }
    },
    transparent: true,
    depthTest: false
  });

  const particles = new Mesh(gl, { mode: gl.POINTS, geometry, program });

  let animationFrameId;
  let lastTime = performance.now();
  let elapsed = 0;

  const update = (t) => {
    animationFrameId = requestAnimationFrame(update);
    const delta = t - lastTime;
    lastTime = t;
    elapsed += delta * speed;

    program.uniforms.uTime.value = elapsed * 0.001;

    mouse.x += (mouse.targetX - mouse.x) * 0.06;
    mouse.y += (mouse.targetY - mouse.y) * 0.06;

    if (moveParticlesOnHover) {
      particles.position.x = -mouse.x * particleHoverFactor;
      particles.position.y = -mouse.y * particleHoverFactor;
      particles.position.z = Math.sin(elapsed * 0.001) * 0.12;
    }

    if (!disableRotation) {
      particles.rotation.x = Math.sin(elapsed * 0.0002) * 0.08 + (moveParticlesOnHover ? mouse.y * 0.15 : 0);
      particles.rotation.y = Math.cos(elapsed * 0.0004) * 0.12 - (moveParticlesOnHover ? mouse.x * 0.18 : 0);
      particles.rotation.z += 0.008 * speed;
    }

    renderer.render({ scene: particles, camera });
  };

  animationFrameId = requestAnimationFrame(update);

  return {
    destroy: () => {
      window.removeEventListener('resize', resize);
      if (moveParticlesOnHover) {
        window.removeEventListener('mousemove', handleMouseMove);
      }
      cancelAnimationFrame(animationFrameId);
      if (container.contains(gl.canvas)) {
        container.removeChild(gl.canvas);
      }
    }
  };
}

export default initParticles;
