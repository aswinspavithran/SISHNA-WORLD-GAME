/**
 * Animated & interactive fantasy lockscreen stage for SISHNA-WORLD.
 * Renders over the cleaned 1920x1080 artwork (assets/ui/login_lockscreen.png):
 *  - Multi-layer mouse/touch parallax depth
 *  - Rotating & glowing Ferris wheel with orbiting gondolas and chase lights
 *  - Gently drifting glowing hot-air balloons + warm burner pulses
 *  - Shimmering lake & canal water ripples, cascading waterfalls, and fountain spray
 *  - Twinkling stars & periodic shooting stars
 *  - Cursor-reactive fireflies, stardust trail, and click/tap water ripples & fairy bursts
 */

export const LOCKSCREEN_IMG_W = 1920;
export const LOCKSCREEN_IMG_H = 1080;
export const LOCKSCREEN_ASPECT = LOCKSCREEN_IMG_W / LOCKSCREEN_IMG_H;

export interface ImageRect {
  x: number;
  y: number;
  w: number;
  h: number;
  isPortrait: boolean;
}

/**
 * Computes the rendered rectangle of an object-fit: cover 16:9 image inside (vw, vh).
 * In landscape (vw / vh >= 1.15), object-position is 50% 50%.
 * In portrait  (vw / vh <  1.15), object-position is 26% 50% (framing Sishna + Castle).
 */
export function computeCoverImageRect(vw: number, vh: number): ImageRect {
  const isPortrait = vw / Math.max(1, vh) < 1.15;
  const viewAspect = vw / Math.max(1, vh);
  let w: number;
  let h: number;
  if (viewAspect > LOCKSCREEN_ASPECT) {
    w = vw;
    h = vw / LOCKSCREEN_ASPECT;
  } else {
    h = vh;
    w = vh * LOCKSCREEN_ASPECT;
  }
  const posX = isPortrait ? 0.26 : 0.5;
  const posY = 0.5;
  const x = (vw - w) * posX;
  const y = (vh - h) * posY;
  return { x, y, w, h, isPortrait };
}

interface StarParticle {
  u: number;
  v: number;
  r: number;
  phase: number;
  speed: number;
  sparkle: boolean;
  tint: string;
}

interface ShootingStar {
  u: number;
  v: number;
  vu: number;
  vv: number;
  life: number;
  maxLife: number;
  length: number;
}

interface DriftingBalloon {
  u: number;
  baseV: number;
  speedU: number;
  bobAmp: number;
  bobFreq: number;
  phase: number;
  size: number;
  primary: string;
  stripe: string;
  glow: string;
}

interface FireflyParticle {
  u: number;
  v: number;
  baseU: number;
  r: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  depth: number;
  hue: 'gold' | 'pink' | 'lavender';
}

interface WaterShimmer {
  u: number;
  v: number;
  len: number;
  phase: number;
  speed: number;
}

interface FountainDrop {
  angle: number;
  speed: number;
  life: number;
  maxLife: number;
  size: number;
}

interface WaterfallStreak {
  side: 'left' | 'right';
  uOff: number;
  progress: number;
  speed: number;
  len: number;
}

interface WaterRipple {
  u: number;
  v: number;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface InteractiveSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export class LockscreenAmbientFX {
  private stage: HTMLElement;
  private motionWrap: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private active = true;
  private time = 0;
  private dpr = 1;
  private vw = window.innerWidth;
  private vh = window.innerHeight;
  private imgRect: ImageRect = computeCoverImageRect(window.innerWidth, window.innerHeight);

  // Smooth pointer parallax (-1..1) and live pointer coords in canvas space
  private targetPx = 0;
  private targetPy = 0;
  private curPx = 0;
  private curPy = 0;
  private pointerX = -9999;
  private pointerY = -9999;
  private pointerActive = false;
  private lastTrailTime = 0;

  // Ferris wheel animation state
  private wheelAngle = 0;
  private wheelBoostTimer = 0;

  // Shooting star spawn cooldown
  private nextShootingStarAt = 3.2;

  private stars: StarParticle[] = [];
  private shootingStars: ShootingStar[] = [];
  private balloons: DriftingBalloon[] = [];
  private fireflies: FireflyParticle[] = [];
  private shimmers: WaterShimmer[] = [];
  private fountainDrops: FountainDrop[] = [];
  private waterfallStreaks: WaterfallStreak[] = [];
  private waterRipples: WaterRipple[] = [];
  private sparkles: InteractiveSparkle[] = [];

  constructor(stage: HTMLElement, motionWrap: HTMLElement, canvas: HTMLCanvasElement) {
    this.stage = stage;
    this.motionWrap = motionWrap;
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D context for lockscreen FX');
    }
    this.ctx = ctx;

    this.seedParticles();
    this.resize(window.innerWidth, window.innerHeight);

    window.addEventListener(
      'pointermove',
      (e) => {
        if (!this.active) return;
        this.targetPx = (e.clientX / Math.max(1, this.vw) - 0.5) * 2;
        this.targetPy = (e.clientY / Math.max(1, this.vh) - 0.5) * 2;
        this.pointerX = e.clientX;
        this.pointerY = e.clientY;
        this.pointerActive = true;

        // Spawn gentle stardust trail while moving across the scene
        if (this.time - this.lastTrailTime > 0.045) {
          this.lastTrailTime = this.time;
          this.spawnSparkle(
            e.clientX + (Math.random() - 0.5) * 10,
            e.clientY + (Math.random() - 0.5) * 10,
            (Math.random() - 0.5) * 18,
            -12 - Math.random() * 18,
            0.55 + Math.random() * 0.45,
            1.6 + Math.random() * 1.8
          );
        }
      },
      { passive: true }
    );

    window.addEventListener(
      'pointerleave',
      () => {
        this.pointerActive = false;
      },
      { passive: true }
    );

    window.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.active) return;
        const target = e.target as HTMLElement | null;
        if (target && target.closest('.interactive')) return;
        this.handleSceneTap(e.clientX, e.clientY);
      },
      { passive: true }
    );
  }

  private seedParticles(): void {
    let seed = 84725;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    // 1. Twinkling stars across the full night sky (including newly revealed right sky)
    const tints = ['#fff9e6', '#ffe4a8', '#e2d8ff', '#ffd6eb', '#cce6ff'];
    for (let i = 0; i < 66; i++) {
      const u = 0.02 + rand() * 0.96;
      const maxV = u > 0.14 && u < 0.32 ? 0.16 : 0.37;
      this.stars.push({
        u,
        v: 0.02 + rand() * (maxV - 0.02),
        r: 0.9 + rand() * 2.1,
        phase: rand() * Math.PI * 2,
        speed: 1.4 + rand() * 2.6,
        sparkle: rand() > 0.58,
        tint: tints[Math.floor(rand() * tints.length)],
      });
    }

    // 2. Gently drifting glowing hot-air balloons in the twilight sky
    this.balloons = [
      {
        u: 0.78,
        baseV: 0.36,
        speedU: -0.0052,
        bobAmp: 0.011,
        bobFreq: 0.65,
        phase: 0.4,
        size: 16,
        primary: '#f08db8',
        stripe: '#ffe29c',
        glow: 'rgba(255, 208, 130, 0.55)',
      },
      {
        u: 0.91,
        baseV: 0.29,
        speedU: -0.0038,
        bobAmp: 0.009,
        bobFreq: 0.52,
        phase: 2.1,
        size: 11.5,
        primary: '#8ea8f5',
        stripe: '#f9c8e2',
        glow: 'rgba(255, 224, 162, 0.48)',
      },
      {
        u: 0.42,
        baseV: 0.33,
        speedU: 0.0034,
        bobAmp: 0.008,
        bobFreq: 0.58,
        phase: 4.3,
        size: 10,
        primary: '#c98cf2',
        stripe: '#ffe4a8',
        glow: 'rgba(255, 210, 140, 0.46)',
      },
    ];

    // 3. Floating golden, rose & lavender fireflies with depth parallax
    const hues: Array<'gold' | 'pink' | 'lavender'> = ['gold', 'gold', 'gold', 'pink', 'lavender'];
    for (let i = 0; i < 48; i++) {
      const baseU = 0.03 + rand() * 0.94;
      this.fireflies.push({
        u: baseU,
        v: 0.12 + rand() * 0.85,
        baseU,
        r: 1.5 + rand() * 3.1,
        vy: 0.01 + rand() * 0.02,
        swayAmp: 0.007 + rand() * 0.016,
        swayFreq: 0.55 + rand() * 1.15,
        phase: rand() * Math.PI * 2,
        depth: 0.6 + rand() * 1.1,
        hue: hues[Math.floor(rand() * hues.length)],
      });
    }

    // 4. Lake & right canal water shimmer glints
    for (let i = 0; i < 28; i++) {
      const inCanal = i >= 22;
      this.shimmers.push({
        u: inCanal ? 0.74 + rand() * 0.11 : 0.41 + rand() * 0.24,
        v: inCanal ? 0.85 + rand() * 0.08 : 0.70 + rand() * 0.14,
        len: 0.011 + rand() * 0.024,
        phase: rand() * Math.PI * 2,
        speed: 1.8 + rand() * 2.4,
      });
    }

    // 5. Fountain jet sparkle droplets (centered around u=0.586, v=0.755)
    for (let i = 0; i < 30; i++) {
      this.fountainDrops.push({
        angle: -Math.PI * 0.5 + (rand() - 0.5) * 0.76,
        speed: 0.034 + rand() * 0.044,
        life: rand(),
        maxLife: 0.72 + rand() * 0.68,
        size: 1.0 + rand() * 1.7,
      });
    }

    // 6. Waterfall luminous shimmer streaks (left & right falls)
    for (let i = 0; i < 20; i++) {
      this.waterfallStreaks.push({
        side: i < 12 ? 'left' : 'right',
        uOff: rand(),
        progress: rand(),
        speed: 0.44 + rand() * 0.42,
        len: 0.018 + rand() * 0.024,
      });
    }
  }

  private handleSceneTap(clientX: number, clientY: number): void {
    const u = (clientX - this.imgRect.x) / Math.max(1, this.imgRect.w);
    const v = (clientY - this.imgRect.y) / Math.max(1, this.imgRect.h);

    const inMainLake = u >= 0.39 && u <= 0.67 && v >= 0.69 && v <= 0.86;
    const inRightCanal = u >= 0.72 && u <= 0.87 && v >= 0.82 && v <= 0.96;
    const nearFerris = Math.hypot(u - 0.652, (v - 0.503) * (9 / 16)) < 0.05;

    if (inMainLake || inRightCanal) {
      this.spawnWaterRipple(u, v, 0.045);
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
        const spd = 24 + Math.random() * 44;
        this.spawnSparkle(
          clientX,
          clientY,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          0.55 + Math.random() * 0.4,
          1.8 + Math.random() * 1.8,
          '#d8f3ff'
        );
      }
      return;
    }

    if (nearFerris) {
      this.wheelBoostTimer = 2.6;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const spd = 32 + Math.random() * 48;
        this.spawnSparkle(
          clientX,
          clientY,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          0.7 + Math.random() * 0.5,
          2.0 + Math.random() * 2.0
        );
      }
      return;
    }

    if (v < 0.42) {
      this.spawnShootingStar(Math.min(0.92, Math.max(0.08, u)), Math.max(0.04, v));
    }

    // Magical fairy-dust burst
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 22 + Math.random() * 58;
      this.spawnSparkle(
        clientX,
        clientY,
        Math.cos(a) * spd,
        Math.sin(a) * spd - 12,
        0.6 + Math.random() * 0.55,
        1.8 + Math.random() * 2.2
      );
    }
  }

  private spawnWaterRipple(u: number, v: number, maxRadius: number): void {
    this.waterRipples.push({
      u,
      v,
      age: 0,
      maxAge: 1.5,
      maxRadius,
    });
    if (this.waterRipples.length > 14) {
      this.waterRipples.shift();
    }
  }

  private spawnShootingStar(startU?: number, startV?: number): void {
    const u = startU ?? 0.18 + Math.random() * 0.68;
    const v = startV ?? 0.04 + Math.random() * 0.16;
    const dir = u > 0.55 ? -1 : 1;
    this.shootingStars.push({
      u,
      v,
      vu: dir * (0.16 + Math.random() * 0.1),
      vv: 0.07 + Math.random() * 0.06,
      life: 0,
      maxLife: 0.75 + Math.random() * 0.45,
      length: 0.055 + Math.random() * 0.035,
    });
    if (this.shootingStars.length > 4) {
      this.shootingStars.shift();
    }
  }

  private spawnSparkle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    size: number,
    colorOverride?: string
  ): void {
    const palette = ['#fff2bf', '#ffd2e8', '#d9ccff', '#ffe299'];
    this.sparkles.push({
      x,
      y,
      vx,
      vy,
      life: 0,
      maxLife,
      size,
      color: colorOverride ?? palette[Math.floor(Math.random() * palette.length)],
    });
    if (this.sparkles.length > 90) {
      this.sparkles.shift();
    }
  }

  setActive(active: boolean): void {
    this.active = active;
    this.stage.classList.toggle('hidden-stage', !active);
  }

  isActive(): boolean {
    return this.active;
  }

  resize(vw: number, vh: number): ImageRect {
    this.vw = Math.max(1, vw);
    this.vh = Math.max(1, vh);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(this.vw * this.dpr);
    this.canvas.height = Math.round(this.vh * this.dpr);
    this.imgRect = computeCoverImageRect(this.vw, this.vh);
    this.stage.classList.toggle('portrait-mode', this.imgRect.isPortrait);
    return this.imgRect;
  }

  getImageRect(): ImageRect {
    return this.imgRect;
  }

  update(dt: number): void {
    if (!this.active) return;
    this.time += dt;

    // Smooth parallax on background wrapper (cleaned artwork allows lush ±14px depth)
    const lerp = Math.min(1, dt * 4.2);
    this.curPx += (this.targetPx - this.curPx) * lerp;
    this.curPy += (this.targetPy - this.curPy) * lerp;

    const breatheScale = 1.036 + Math.sin(this.time * 0.38) * 0.007;
    const tx = -this.curPx * 13.0 + Math.sin(this.time * 0.26) * 2.2;
    const ty = -this.curPy * 8.5 + Math.cos(this.time * 0.31) * 1.6;
    this.motionWrap.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${breatheScale.toFixed(4)})`;

    // Advance Ferris wheel rotation
    if (this.wheelBoostTimer > 0) {
      this.wheelBoostTimer = Math.max(0, this.wheelBoostTimer - dt);
    }
    const wheelSpeed = this.wheelBoostTimer > 0 ? 0.58 : 0.22;
    this.wheelAngle = (this.wheelAngle + dt * wheelSpeed) % (Math.PI * 2);

    // Advance drifting hot-air balloons
    for (const b of this.balloons) {
      b.u += b.speedU * dt;
      if (b.speedU < 0 && b.u < 0.04) b.u = 0.96;
      if (b.speedU > 0 && b.u > 0.96) b.u = 0.04;
    }

    // Periodic ambient shooting stars
    if (this.time >= this.nextShootingStarAt) {
      this.spawnShootingStar();
      this.nextShootingStarAt = this.time + 5.5 + (Math.sin(this.time * 1.7) * 0.5 + 0.5) * 4.5;
    }
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.life += dt;
      s.u += s.vu * dt;
      s.v += s.vv * dt;
      if (s.life >= s.maxLife) {
        this.shootingStars.splice(i, 1);
      }
    }

    // Advance fireflies with gentle cursor attraction
    for (const f of this.fireflies) {
      f.v -= f.vy * dt;
      if (f.v < 0.06) {
        f.v = 0.94;
      }
      let targetU = f.baseU + Math.sin(this.time * f.swayFreq + f.phase) * f.swayAmp;
      if (this.pointerActive) {
        const fx = this.toCanvasX(f.u);
        const fy = this.toCanvasY(f.v);
        const dx = this.pointerX - fx;
        const dy = this.pointerY - fy;
        const dist = Math.hypot(dx, dy);
        if (dist < 160 && dist > 8) {
          const pull = (1 - dist / 160) * 0.045 * dt;
          targetU += (dx / dist) * pull;
          f.v += (dy / dist) * pull * 0.65;
        }
      }
      f.u += (targetU - f.u) * Math.min(1, dt * 3.5);
    }

    // Advance fountain droplets
    for (const d of this.fountainDrops) {
      d.life += dt;
      if (d.life >= d.maxLife) {
        d.life -= d.maxLife;
      }
    }

    // Advance waterfall streaks
    for (const w of this.waterfallStreaks) {
      w.progress += w.speed * dt;
      if (w.progress > 1) w.progress -= 1;
    }

    // Advance interactive water ripples
    for (let i = this.waterRipples.length - 1; i >= 0; i--) {
      this.waterRipples[i].age += dt;
      if (this.waterRipples[i].age >= this.waterRipples[i].maxAge) {
        this.waterRipples.splice(i, 1);
      }
    }

    // Advance interactive sparkles
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const sp = this.sparkles[i];
      sp.life += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.96;
      sp.vy *= 0.96;
      if (sp.life >= sp.maxLife) {
        this.sparkles.splice(i, 1);
      }
    }

    this.draw();
  }

  private toCanvasX(u: number): number {
    return this.imgRect.x + u * this.imgRect.w;
  }

  private toCanvasY(v: number): number {
    return this.imgRect.y + v * this.imgRect.h;
  }

  private draw(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.vw, this.vh);

    const scale = this.imgRect.w / LOCKSCREEN_IMG_W;
    const t = this.time;

    ctx.globalCompositeOperation = 'screen';

    // 1. Breathing celestial & lantern auras
    const moonPulse = 0.16 + Math.sin(t * 0.85) * 0.05;
    this.drawSoftGlow(ctx, this.toCanvasX(0.655), this.toCanvasY(0.324), 108 * scale, `rgba(210, 228, 255, ${moonPulse.toFixed(3)})`);

    // Painted hot-air balloon warm burner pulses
    const paintedBalloons: Array<[number, number, number]> = [
      [0.363, 0.442, 0.2],
      [0.604, 0.426, 1.6],
      [0.581, 0.454, 3.1],
    ];
    for (const [bu, bv, ph] of paintedBalloons) {
      const bp = 0.16 + Math.sin(t * 2.6 + ph) * 0.08;
      this.drawSoftGlow(ctx, this.toCanvasX(bu), this.toCanvasY(bv), 28 * scale, `rgba(255, 198, 118, ${bp.toFixed(3)})`);
    }

    // Warm garden lanterns, bridge lamps & newly revealed right pavilion arches
    const lanterns: Array<[number, number, number, number]> = [
      [0.455, 0.795, 0.0, 34],
      [0.638, 0.783, 1.3, 34],
      [0.697, 0.806, 2.4, 34],
      [0.508, 0.592, 0.7, 46],
      [0.742, 0.692, 1.8, 30],
      [0.792, 0.718, 2.9, 36],
      [0.822, 0.706, 0.5, 40],
      [0.852, 0.710, 2.1, 38],
      [0.925, 0.758, 1.1, 32],
    ];
    for (const [lu, lv, ph, rad] of lanterns) {
      const lp = 0.2 + Math.sin(t * 2.2 + ph) * 0.07;
      this.drawSoftGlow(ctx, this.toCanvasX(lu), this.toCanvasY(lv), rad * scale, `rgba(255, 206, 120, ${lp.toFixed(3)})`);
    }

    // 2. Twinkling night sky stars & shooting stars
    for (const s of this.stars) {
      const alpha = 0.24 + 0.76 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
      const sx = this.toCanvasX(s.u);
      const sy = this.toCanvasY(s.v);
      const sr = s.r * scale * (0.85 + 0.35 * alpha);

      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();

      if (s.sparkle && alpha > 0.52) {
        const ray = sr * 3.8;
        ctx.strokeStyle = s.tint;
        ctx.lineWidth = Math.max(0.7, 1.0 * scale);
        ctx.globalAlpha = (alpha - 0.42) * 0.95;
        ctx.beginPath();
        ctx.moveTo(sx - ray, sy);
        ctx.lineTo(sx + ray, sy);
        ctx.moveTo(sx, sy - ray);
        ctx.lineTo(sx, sy + ray);
        ctx.stroke();
      }
    }

    for (const sh of this.shootingStars) {
      const p = sh.life / sh.maxLife;
      const alpha = Math.sin(p * Math.PI);
      const x1 = this.toCanvasX(sh.u);
      const y1 = this.toCanvasY(sh.v);
      const norm = Math.hypot(sh.vu, sh.vv) || 1;
      const tailLen = sh.length * this.imgRect.w;
      const x0 = x1 - (sh.vu / norm) * tailLen;
      const y0 = y1 - (sh.vv / norm) * tailLen;

      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, 'rgba(255, 240, 200, 0)');
      grad.addColorStop(0.7, `rgba(255, 232, 178, ${(alpha * 0.65).toFixed(3)})`);
      grad.addColorStop(1, `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`);

      ctx.globalAlpha = 1;
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1.2, 2.2 * scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // 3. Gently drifting luminous hot-air balloons
    ctx.globalCompositeOperation = 'source-over';
    for (const b of this.balloons) {
      // Fade gracefully if drifting behind Sishna's silhouette or title center
      const v = b.baseV + Math.sin(t * b.bobFreq + b.phase) * b.bobAmp;
      const bx = this.toCanvasX(b.u);
      const by = this.toCanvasY(v);
      const r = b.size * scale;

      // Soft alpha fade near edges and near Sishna's head
      let edgeAlpha = Math.min(1, (b.u - 0.04) / 0.08, (0.96 - b.u) / 0.08);
      if (b.u > 0.14 && b.u < 0.32) edgeAlpha *= 0.25;
      if (edgeAlpha <= 0.02) continue;

      ctx.save();
      ctx.globalAlpha = edgeAlpha * 0.88;

      // Warm lantern glow around balloon
      ctx.globalCompositeOperation = 'screen';
      this.drawSoftGlow(ctx, bx, by + r * 0.35, r * 2.4, b.glow);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = edgeAlpha * 0.86;

      // Balloon envelope teardrop
      const grad = ctx.createRadialGradient(bx - r * 0.28, by - r * 0.25, r * 0.1, bx, by, r * 1.15);
      grad.addColorStop(0, b.stripe);
      grad.addColorStop(0.55, b.primary);
      grad.addColorStop(1, '#3a245c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.72, Math.PI, 0, false);
      ctx.quadraticCurveTo(bx + r * 0.72, by + r * 0.52, bx + r * 0.22, by + r * 0.92);
      ctx.lineTo(bx - r * 0.22, by + r * 0.92);
      ctx.quadraticCurveTo(bx - r * 0.72, by + r * 0.52, bx - r * 0.72, by);
      ctx.closePath();
      ctx.fill();

      // Glowing burner flicker
      const flame = 0.65 + 0.35 * Math.sin(t * 6.0 + b.phase);
      ctx.fillStyle = `rgba(255, 224, 140, ${flame.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(bx, by + r * 0.96, Math.max(1.2, r * 0.14), 0, Math.PI * 2);
      ctx.fill();

      // Tiny basket
      ctx.fillStyle = '#4a3228';
      ctx.fillRect(bx - r * 0.18, by + r * 1.15, r * 0.36, r * 0.24);
      ctx.restore();
    }

    // 4. Rotating & glowing Ferris wheel (aligned at u=0.652, v=0.503)
    ctx.globalCompositeOperation = 'screen';
    this.drawAnimatedFerrisWheel(ctx, scale, t);

    // 5. Waterfall luminous flow streaks & mist puffs
    ctx.lineCap = 'round';
    for (const wf of this.waterfallStreaks) {
      const uStart = wf.side === 'left' ? 0.425 + wf.uOff * 0.048 : 0.625 + wf.uOff * 0.038;
      const vTop = wf.side === 'left' ? 0.608 : 0.588;
      const vSpan = wf.side === 'left' ? 0.098 : 0.082;
      const vPos = vTop + wf.progress * vSpan;
      const fade = Math.sin(wf.progress * Math.PI);

      ctx.globalAlpha = fade * 0.42;
      ctx.strokeStyle = '#dff2ff';
      ctx.lineWidth = Math.max(1.0, 2.2 * scale);
      ctx.beginPath();
      ctx.moveTo(this.toCanvasX(uStart), this.toCanvasY(vPos));
      ctx.lineTo(this.toCanvasX(uStart), this.toCanvasY(vPos + wf.len));
      ctx.stroke();
    }
    const leftMist = 0.14 + Math.sin(t * 1.9) * 0.05;
    const rightMist = 0.12 + Math.cos(t * 2.1) * 0.04;
    this.drawSoftGlow(ctx, this.toCanvasX(0.45), this.toCanvasY(0.706), 66 * scale, `rgba(195, 232, 255, ${leftMist.toFixed(3)})`);
    this.drawSoftGlow(ctx, this.toCanvasX(0.644), this.toCanvasY(0.668), 46 * scale, `rgba(195, 232, 255, ${rightMist.toFixed(3)})`);

    // 6. Lake & canal water moonlight shimmer
    for (const sh of this.shimmers) {
      const wave = 0.5 + 0.5 * Math.sin(t * sh.speed + sh.phase);
      const sx = this.toCanvasX(sh.u + Math.sin(t * 0.9 + sh.phase) * 0.004);
      const sy = this.toCanvasY(sh.v);
      const halfW = sh.len * this.imgRect.w * (0.5 + 0.5 * wave);

      ctx.globalAlpha = 0.1 + wave * 0.38;
      ctx.strokeStyle = wave > 0.65 ? '#fff1cc' : '#b8d8ff';
      ctx.lineWidth = Math.max(1.0, 1.8 * scale);
      ctx.beginPath();
      ctx.moveTo(sx - halfW, sy);
      ctx.lineTo(sx + halfW, sy);
      ctx.stroke();
    }

    // 7. Fountain jet sparkles & ambient concentric base rings
    const fx0 = this.toCanvasX(0.586);
    const fy0 = this.toCanvasY(0.755);
    const fPulse = 0.26 + Math.sin(t * 3.6) * 0.09;
    this.drawSoftGlow(ctx, fx0, this.toCanvasY(0.732), 40 * scale, `rgba(190, 232, 255, ${fPulse.toFixed(3)})`);

    for (let ring = 0; ring < 2; ring++) {
      const rp = (t * 0.65 + ring * 0.5) % 1;
      ctx.globalAlpha = (1 - rp) * 0.34;
      ctx.strokeStyle = '#d4f0ff';
      ctx.lineWidth = Math.max(1.0, 1.5 * scale);
      ctx.beginPath();
      ctx.ellipse(fx0, fy0 + 2 * scale, (10 + rp * 34) * scale, (3 + rp * 9) * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const d of this.fountainDrops) {
      const p = d.life / d.maxLife;
      const vx = Math.cos(d.angle) * d.speed;
      const vy = Math.sin(d.angle) * d.speed;
      const gravity = 0.078;
      const du = vx * p;
      const dv = vy * p + 0.5 * gravity * p * p;

      const px = this.toCanvasX(0.586 + du);
      const py = this.toCanvasY(0.755 + dv);
      const alpha = Math.sin(p * Math.PI) * 0.9;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#e8f7ff';
      ctx.beginPath();
      ctx.arc(px, py, d.size * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Interactive water ripples
    for (const r of this.waterRipples) {
      const p = r.age / r.maxAge;
      const alpha = (1 - p) * 0.65;
      const rx = this.toCanvasX(r.u);
      const ry = this.toCanvasY(r.v);
      const radX = r.maxRadius * this.imgRect.w * (0.12 + 0.88 * p);
      const radY = radX * 0.28;

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#dff4ff';
      ctx.lineWidth = Math.max(1.0, (2.2 - p * 1.2) * scale);
      ctx.beginPath();
      ctx.ellipse(rx, ry, radX, radY, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (p > 0.16) {
        const p2 = (p - 0.16) / 0.84;
        ctx.globalAlpha = (1 - p2) * 0.42;
        ctx.beginPath();
        ctx.ellipse(rx, ry, radX * 0.65, radY * 0.65, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 9. Floating fireflies & magical bokeh motes (with extra foreground parallax depth)
    for (const f of this.fireflies) {
      const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + f.phase));
      const edgeFade = Math.min(1, (f.v - 0.06) / 0.12, (0.94 - f.v) / 0.12);
      const x = this.toCanvasX(f.u) - this.curPx * 10 * f.depth;
      const y = this.toCanvasY(f.v) - this.curPy * 6 * f.depth;

      let nearBoost = 0;
      if (this.pointerActive) {
        const dist = Math.hypot(this.pointerX - x, this.pointerY - y);
        if (dist < 140) nearBoost = (1 - dist / 140) * 0.35;
      }

      const alpha = Math.min(1, Math.max(0, (pulse * 0.82 + nearBoost) * edgeFade));
      const r = f.r * scale * (1 + nearBoost * 0.45);

      const glowColor =
        f.hue === 'gold'
          ? `rgba(255, 214, 122, ${(alpha * 0.68).toFixed(3)})`
          : f.hue === 'pink'
          ? `rgba(255, 165, 215, ${(alpha * 0.6).toFixed(3)})`
          : `rgba(205, 185, 255, ${(alpha * 0.6).toFixed(3)})`;

      this.drawSoftGlow(ctx, x, y, r * 4.5, glowColor);

      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.hue === 'gold' ? '#fff7dc' : '#fff0fb';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.9, r * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }

    // 10. Interactive cursor stardust & tap burst sparkles
    for (const sp of this.sparkles) {
      const p = sp.life / sp.maxLife;
      const alpha = (1 - p) * 0.92;
      const sr = sp.size * scale * (1 - p * 0.4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(0.8, sr), 0, Math.PI * 2);
      ctx.fill();

      const ray = sr * 2.8;
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = Math.max(0.7, 0.9 * scale);
      ctx.beginPath();
      ctx.moveTo(sp.x - ray, sp.y);
      ctx.lineTo(sp.x + ray, sp.y);
      ctx.moveTo(sp.x, sp.y - ray);
      ctx.lineTo(sp.x, sp.y + ray);
      ctx.stroke();
    }

    // 11. Gentle golden glint sweep across the SISHNA-WORLD crown title
    const crownSweep = (t * 0.22) % 1;
    if (crownSweep < 0.35) {
      const p = crownSweep / 0.35;
      const gx = this.toCanvasX(0.35 + p * 0.3);
      const gy = this.toCanvasY(0.145);
      const ga = Math.sin(p * Math.PI) * 0.28;
      this.drawSoftGlow(ctx, gx, gy, 58 * scale, `rgba(255, 240, 185, ${ga.toFixed(3)})`);
    }

    ctx.restore();
  }

  private drawAnimatedFerrisWheel(ctx: CanvasRenderingContext2D, scale: number, t: number): void {
    const cx = this.toCanvasX(0.652);
    const cy = this.toCanvasY(0.503);
    const radius = 0.0265 * this.imgRect.w;
    const boosted = this.wheelBoostTimer > 0;

    // Soft ambient carnival halo
    const wheelPulse = (boosted ? 0.28 : 0.14) + Math.sin(t * 2.1 + 1.1) * 0.05;
    this.drawSoftGlow(ctx, cx, cy, radius * 1.95, `rgba(255, 206, 152, ${wheelPulse.toFixed(3)})`);

    // Rotating luminous spokes
    const spokeCount = 14;
    ctx.strokeStyle = boosted ? 'rgba(255, 232, 168, 0.55)' : 'rgba(255, 224, 178, 0.34)';
    ctx.lineWidth = Math.max(0.8, 1.2 * scale);
    ctx.beginPath();
    for (let i = 0; i < spokeCount; i++) {
      const a = this.wheelAngle + (i / spokeCount) * Math.PI * 2;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    }
    ctx.stroke();

    // Glowing rotating rim + orbiting carnival chase lights & gondolas
    ctx.strokeStyle = boosted ? 'rgba(255, 214, 148, 0.72)' : 'rgba(255, 214, 168, 0.42)';
    ctx.lineWidth = Math.max(1.0, 1.8 * scale);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    const lightColors = ['#ffe9a6', '#ffb4d8', '#bce8ff'];
    for (let i = 0; i < spokeCount; i++) {
      const a = this.wheelAngle + (i / spokeCount) * Math.PI * 2;
      const gx = cx + Math.cos(a) * radius;
      const gy = cy + Math.sin(a) * radius;
      const chase = 0.45 + 0.55 * Math.sin(t * (boosted ? 8.5 : 3.8) - i * 0.65);
      const col = lightColors[i % lightColors.length];

      ctx.globalAlpha = 0.35 + chase * 0.65;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(gx, gy, Math.max(1.4, (boosted ? 3.0 : 2.3) * scale), 0, Math.PI * 2);
      ctx.fill();
    }

    // Center hub jewel
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#fff3cc';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2.0, 3.2 * scale), 0, Math.PI * 2);
    ctx.fill();
  }

  private drawSoftGlow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    innerColor: string
  ): void {
    if (radius <= 0.5) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, innerColor);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
