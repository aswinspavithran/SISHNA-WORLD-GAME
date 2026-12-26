import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class SishnaAudio {
  private audio: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.55,
      sfxVolume: 0.75,
      muteStorageKey: 'sishna_world_muted',
      defaultSfxMinGapMs: 35,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load({
      bgm: 'assets/audio/bgm_palace.mp3',
      key: 'assets/audio/sfx_key.wav',
      click: 'assets/audio/sfx_click.wav',
      success: 'assets/audio/sfx_success.wav',
      error: 'assets/audio/sfx_error.wav',
      whoosh: 'assets/audio/sfx_whoosh.wav',
      chime: 'assets/audio/sfx_chime.wav',
    });
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, fadeMs: 1200 });
    }
  }

  playKey(): void {
    this.unlockAndStartBgm();
    this.audio.playSfx('key', { volume: 0.75, jitter: 0.04 });
  }

  playClick(): void {
    this.unlockAndStartBgm();
    this.audio.playSfx('click', { volume: 0.7 });
  }

  playSuccess(): void {
    this.unlockAndStartBgm();
    this.audio.playSfx('success', { volume: 0.9 });
  }

  playError(): void {
    this.unlockAndStartBgm();
    this.audio.playSfx('error', { volume: 0.8 });
  }

  playWhoosh(): void {
    this.unlockAndStartBgm();
    this.audio.playSfx('whoosh', { volume: 0.75 });
  }

  playChime(): void {
    this.unlockAndStartBgm();
    this.audio.playSfx('chime', { volume: 0.8 });
  }

  setBgmVolume(v: number): void {
    this.audio.setBgmVolume(Math.max(0, Math.min(1, v)));
  }

  setSfxVolume(v: number): void {
    this.audio.setSfxVolume(Math.max(0, Math.min(1, v)));
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  private forestAmbienceActive = false;
  private forestNoiseNode: AudioBufferSourceNode | null = null;
  private forestGainNode: GainNode | null = null;
  private forestBirdTimer: number | null = null;

  /**
   * Subtle procedural tropical rainforest ambience (soft breeze through canopy leaves
   * + occasional gentle distant tropical bird chirps) routed through the shared AudioContext.
   */
  setForestAmbience(active: boolean): void {
    if (this.forestAmbienceActive === active) return;
    this.forestAmbienceActive = active;

    if (!active) {
      if (this.forestBirdTimer !== null) {
        window.clearTimeout(this.forestBirdTimer);
        this.forestBirdTimer = null;
      }
      if (this.forestGainNode && this.audio.context) {
        try {
          const now = this.audio.context.currentTime;
          this.forestGainNode.gain.cancelScheduledValues(now);
          this.forestGainNode.gain.setTargetAtTime(0.0001, now, 0.25);
        } catch {
          // ignore
        }
      }
      const oldSrc = this.forestNoiseNode;
      this.forestNoiseNode = null;
      this.forestGainNode = null;
      if (oldSrc) {
        window.setTimeout(() => {
          try {
            oldSrc.stop();
            oldSrc.disconnect();
          } catch {
            // ignore
          }
        }, 700);
      }
      return;
    }

    const ctx = this.audio.context;
    const bus = this.audio.bgmGain;
    if (!ctx || !bus) {
      this.forestAmbienceActive = false;
      return;
    }

    try {
      // Soft filtered pink-ish breeze buffer (3 seconds seamless loop)
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2) * 0.25;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 680;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 1.2);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      src.start();

      this.forestNoiseNode = src;
      this.forestGainNode = gain;

      const scheduleBird = () => {
        if (!this.forestAmbienceActive || !this.audio.context || !this.audio.sfxGain) return;
        const c = this.audio.context;
        const now = c.currentTime;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sine';
        const baseFreq = 1950 + Math.random() * 900;
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.32, now + 0.09);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, now + 0.19);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.026, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(g);
        g.connect(this.audio.sfxGain);
        osc.start(now);
        osc.stop(now + 0.24);

        this.forestBirdTimer = window.setTimeout(scheduleBird, 4200 + Math.random() * 5200);
      };
      this.forestBirdTimer = window.setTimeout(scheduleBird, 2400);
    } catch {
      this.forestAmbienceActive = false;
    }
  }

  /**
   * Soft procedural hoofbeat thud on packed dirt or hollow wooden bridge planks.
   */
  playHoofbeat(surface: 'dirt' | 'wood' = 'dirt', intensity = 0.7): void {
    const ctx = this.audio.context;
    const bus = this.audio.sfxGain;
    if (!ctx || !bus || this.audio.isMuted()) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = surface === 'wood' ? 'triangle' : 'sine';
      const baseHz = surface === 'wood' ? 165 + Math.random() * 35 : 92 + Math.random() * 24;
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.42, now + 0.065);

      filter.type = 'lowpass';
      filter.frequency.value = surface === 'wood' ? 620 : 340;

      const vol = Math.min(0.16, 0.055 * intensity);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(now);
      osc.stop(now + 0.085);
    } catch {
      // ignore audio errors
    }
  }

  /**
   * Gentle procedural horse vocalizations & care sounds (neigh, snort, brush, feed).
   */
  playHorseSound(kind: 'neigh' | 'snort' | 'brush' | 'feed'): void {
    this.unlockAndStartBgm();
    const ctx = this.audio.context;
    const bus = this.audio.sfxGain;
    if (!ctx || !bus || this.audio.isMuted()) return;
    try {
      const now = ctx.currentTime;
      if (kind === 'neigh') {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.58);

        lfo.frequency.value = 18;
        lfoGain.gain.value = 34;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        filter.type = 'bandpass';
        filter.frequency.value = 950;
        filter.Q.value = 2.4;

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(bus);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + 0.65);
        lfo.stop(now + 0.65);
      } else if (kind === 'snort' || kind === 'brush') {
        const dur = kind === 'brush' ? 0.28 : 0.18;
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          const env = Math.sin((i / data.length) * Math.PI);
          data[i] = (Math.random() * 2 - 1) * env * 0.45;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = kind === 'brush' ? 1450 : 520;
        filter.Q.value = 1.4;
        const gain = ctx.createGain();
        gain.gain.value = kind === 'brush' ? 0.08 : 0.10;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(bus);
        src.start(now);
      } else {
        // Gentle crunching/munching for feed
        for (let k = 0; k < 2; k++) {
          const t0 = now + k * 0.16;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(240 + k * 45, t0);
          osc.frequency.exponentialRampToValueAtTime(110, t0 + 0.09);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(0.06, t0 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.10);
          osc.connect(gain);
          gain.connect(bus);
          osc.start(t0);
          osc.stop(t0 + 0.11);
        }
      }
    } catch {
      // ignore audio errors
    }
  }

  private viewpointAmbienceActive = false;
  private vpWindNode: AudioBufferSourceNode | null = null;
  private vpSurfNode: AudioBufferSourceNode | null = null;
  private vpGainNode: GainNode | null = null;
  private vpBirdTimer: number | null = null;

  /**
   * Peaceful elevated coastal hilltop atmosphere for Island Viewpoint:
   * gentle coastal ridge breeze + distant ocean surf swell + occasional tropical birds.
   */
  setViewpointAmbience(active: boolean): void {
    if (this.viewpointAmbienceActive === active) return;
    this.viewpointAmbienceActive = active;

    if (!active) {
      if (this.vpBirdTimer !== null) {
        window.clearTimeout(this.vpBirdTimer);
        this.vpBirdTimer = null;
      }
      if (this.vpGainNode && this.audio.context) {
        try {
          const now = this.audio.context.currentTime;
          this.vpGainNode.gain.cancelScheduledValues(now);
          this.vpGainNode.gain.setTargetAtTime(0.0001, now, 0.28);
        } catch {
          // ignore
        }
      }
      const oldWind = this.vpWindNode;
      const oldSurf = this.vpSurfNode;
      this.vpWindNode = null;
      this.vpSurfNode = null;
      this.vpGainNode = null;
      window.setTimeout(() => {
        try {
          oldWind?.stop();
          oldWind?.disconnect();
          oldSurf?.stop();
          oldSurf?.disconnect();
        } catch {
          // ignore
        }
      }, 750);
      return;
    }

    const ctx = this.audio.context;
    const bus = this.audio.bgmGain;
    if (!ctx || !bus) {
      this.viewpointAmbienceActive = false;
      return;
    }

    try {
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + w * 0.032;
        b1 = 0.982 * b1 + w * 0.035;
        b2 = 0.945 * b2 + w * 0.045;
        const swell = 0.72 + 0.28 * Math.sin((i / len) * Math.PI * 2);
        data[i] = (b0 + b1 + b2) * 0.26 * swell;
      }

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 1.3);
      masterGain.connect(bus);

      // Gentle hilltop wind (soft mid-band airy hiss)
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 540;
      windFilter.Q.value = 0.9;
      windSrc.connect(windFilter);
      windFilter.connect(masterGain);
      windSrc.start();

      // Distant ocean surf below the cliffs (lowpass warm swell)
      const surfSrc = ctx.createBufferSource();
      surfSrc.buffer = buf;
      surfSrc.loop = true;
      surfSrc.playbackRate.value = 0.65;
      const surfFilter = ctx.createBiquadFilter();
      surfFilter.type = 'lowpass';
      surfFilter.frequency.value = 240;
      surfSrc.connect(surfFilter);
      surfFilter.connect(masterGain);
      surfSrc.start();

      this.vpWindNode = windSrc;
      this.vpSurfNode = surfSrc;
      this.vpGainNode = masterGain;

      const scheduleCoastalBird = () => {
        if (!this.viewpointAmbienceActive || !this.audio.context || !this.audio.sfxGain) return;
        const c = this.audio.context;
        const now = c.currentTime;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sine';
        const base = 1680 + Math.random() * 820;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.24, now + 0.11);
        osc.frequency.exponentialRampToValueAtTime(base * 0.88, now + 0.24);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.022, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        osc.connect(g);
        g.connect(this.audio.sfxGain);
        osc.start(now);
        osc.stop(now + 0.28);

        this.vpBirdTimer = window.setTimeout(scheduleCoastalBird, 5200 + Math.random() * 6400);
      };
      this.vpBirdTimer = window.setTimeout(scheduleCoastalBird, 2600);
    } catch {
      this.viewpointAmbienceActive = false;
    }
  }

  private lagoonAmbienceActive = false;
  private lgWaterNode: AudioBufferSourceNode | null = null;
  private lgFallNode: AudioBufferSourceNode | null = null;
  private lgGainNode: GainNode | null = null;
  private lgBirdTimer: number | null = null;

  /**
   * Peaceful secluded Hidden Lagoon soundscape:
   * gentle shoreline ripples + distant twin waterfall mist + soft tropical birds.
   */
  setLagoonAmbience(active: boolean): void {
    if (this.lagoonAmbienceActive === active) return;
    this.lagoonAmbienceActive = active;

    if (!active) {
      if (this.lgBirdTimer !== null) {
        window.clearTimeout(this.lgBirdTimer);
        this.lgBirdTimer = null;
      }
      if (this.lgGainNode && this.audio.context) {
        try {
          const now = this.audio.context.currentTime;
          this.lgGainNode.gain.cancelScheduledValues(now);
          this.lgGainNode.gain.setTargetAtTime(0.0001, now, 0.28);
        } catch {
          // ignore
        }
      }
      const oldWater = this.lgWaterNode;
      const oldFall = this.lgFallNode;
      this.lgWaterNode = null;
      this.lgFallNode = null;
      this.lgGainNode = null;
      window.setTimeout(() => {
        try {
          oldWater?.stop();
          oldWater?.disconnect();
          oldFall?.stop();
          oldFall?.disconnect();
        } catch {
          // ignore
        }
      }, 450);
      return;
    }

    this.unlockAndStartBgm();
    const ctx = this.audio.context;
    const bus = this.audio.bgmGain;
    if (!ctx || !bus) {
      this.lagoonAmbienceActive = false;
      return;
    }

    try {
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
        data[i] = last * 2.2;
      }

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 1.2);
      masterGain.connect(bus);

      // Gentle turquoise lagoon water lapping
      const waterSrc = ctx.createBufferSource();
      waterSrc.buffer = buf;
      waterSrc.loop = true;
      const waterFilter = ctx.createBiquadFilter();
      waterFilter.type = 'lowpass';
      waterFilter.frequency.value = 340;
      waterSrc.connect(waterFilter);
      waterFilter.connect(masterGain);
      waterSrc.start();

      // Soft distant twin waterfall mist hush
      const fallSrc = ctx.createBufferSource();
      fallSrc.buffer = buf;
      fallSrc.loop = true;
      const fallFilter = ctx.createBiquadFilter();
      fallFilter.type = 'bandpass';
      fallFilter.frequency.value = 680;
      fallFilter.Q.value = 0.7;
      const fallGain = ctx.createGain();
      fallGain.gain.value = 0.42;
      fallSrc.connect(fallFilter);
      fallFilter.connect(fallGain);
      fallGain.connect(masterGain);
      fallSrc.start();

      this.lgWaterNode = waterSrc;
      this.lgFallNode = fallSrc;
      this.lgGainNode = masterGain;

      const scheduleLagoonBird = () => {
        if (!this.lagoonAmbienceActive || !this.audio.context || !this.audio.sfxGain) return;
        const c = this.audio.context;
        const now = c.currentTime;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sine';
        const base = 1850 + Math.random() * 750;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.09);
        osc.frequency.exponentialRampToValueAtTime(base * 0.94, now + 0.21);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.02, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc.connect(g);
        g.connect(this.audio.sfxGain);
        osc.start(now);
        osc.stop(now + 0.26);

        this.lgBirdTimer = window.setTimeout(scheduleLagoonBird, 4600 + Math.random() * 5600);
      };
      this.lgBirdTimer = window.setTimeout(scheduleLagoonBird, 2200);
    } catch {
      this.lagoonAmbienceActive = false;
    }
  }

  private sunsetPierAmbienceActive = false;
  private spWaveNode: AudioBufferSourceNode | null = null;
  private spWindNode: AudioBufferSourceNode | null = null;
  private spGainNode: GainNode | null = null;
  private spBirdTimer: number | null = null;

  /**
   * Peaceful golden-hour Sunset Pier coastal audio environment:
   * rhythmic gentle ocean swells around pier pilings + soft evening breeze + distant seabirds.
   */
  setSunsetPierAmbience(active: boolean): void {
    if (this.sunsetPierAmbienceActive === active) return;
    this.sunsetPierAmbienceActive = active;

    if (!active) {
      if (this.spBirdTimer !== null) {
        window.clearTimeout(this.spBirdTimer);
        this.spBirdTimer = null;
      }
      if (this.spGainNode && this.audio.context) {
        try {
          const now = this.audio.context.currentTime;
          this.spGainNode.gain.cancelScheduledValues(now);
          this.spGainNode.gain.setTargetAtTime(0.0001, now, 0.30);
        } catch {
          // ignore
        }
      }
      const oldWave = this.spWaveNode;
      const oldWind = this.spWindNode;
      this.spWaveNode = null;
      this.spWindNode = null;
      this.spGainNode = null;
      window.setTimeout(() => {
        try {
          oldWave?.stop();
          oldWave?.disconnect();
          oldWind?.stop();
          oldWind?.disconnect();
        } catch {
          // ignore
        }
      }, 480);
      return;
    }

    this.unlockAndStartBgm();
    const ctx = this.audio.context;
    const bus = this.audio.bgmGain;
    if (!ctx || !bus) {
      this.sunsetPierAmbienceActive = false;
      return;
    }

    try {
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        // Gentle rhythmic swell envelope (~4 sec wave cycle)
        const swell = 0.58 + 0.42 * Math.sin((i / len) * Math.PI * 2);
        last = last * 0.965 + (Math.random() * 2 - 1) * 0.035;
        data[i] = last * 2.4 * swell;
      }

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 1.4);
      masterGain.connect(bus);

      // Gentle ocean wave swells & pier piling water movement
      const waveSrc = ctx.createBufferSource();
      waveSrc.buffer = buf;
      waveSrc.loop = true;
      const waveFilter = ctx.createBiquadFilter();
      waveFilter.type = 'lowpass';
      waveFilter.frequency.value = 310;
      waveSrc.connect(waveFilter);
      waveFilter.connect(masterGain);
      waveSrc.start();

      // Soft warm coastal evening breeze
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 540;
      windFilter.Q.value = 0.9;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.28;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);
      windSrc.start();

      this.spWaveNode = waveSrc;
      this.spWindNode = windSrc;
      this.spGainNode = masterGain;

      const scheduleSeabird = () => {
        if (!this.sunsetPierAmbienceActive || !this.audio.context || !this.audio.sfxGain) return;
        const c = this.audio.context;
        const now = c.currentTime;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sine';
        const base = 1480 + Math.random() * 520;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.12);
        osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + 0.34);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.016, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        osc.connect(g);
        g.connect(this.audio.sfxGain);
        osc.start(now);
        osc.stop(now + 0.38);

        this.spBirdTimer = window.setTimeout(scheduleSeabird, 5600 + Math.random() * 6800);
      };
      this.spBirdTimer = window.setTimeout(scheduleSeabird, 2800);
    } catch {
      this.sunsetPierAmbienceActive = false;
    }
  }

  /**
   * Subtle surface-aware footsteps (stone stairs, wooden observation decks, grass, sand).
   */
  playFootstep(surface: 'stone' | 'wood' | 'grass' | 'sand' = 'stone'): void {
    const ctx = this.audio.context;
    const bus = this.audio.sfxGain;
    if (!ctx || !bus || this.audio.isMuted()) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      if (surface === 'wood') {
        osc.type = 'triangle';
        const f = 148 + Math.random() * 28;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.48, now + 0.055);
        filter.type = 'lowpass';
        filter.frequency.value = 540;
      } else if (surface === 'stone') {
        osc.type = 'sine';
        const f = 225 + Math.random() * 45;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.42, now + 0.042);
        filter.type = 'bandpass';
        filter.frequency.value = 820;
        filter.Q.value = 1.1;
      } else {
        osc.type = 'sine';
        const f = 110 + Math.random() * 20;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.05);
        filter.type = 'lowpass';
        filter.frequency.value = 320;
      }

      const vol = surface === 'wood' ? 0.042 : surface === 'stone' ? 0.036 : 0.024;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {
      // ignore
    }
  }

  /**
   * Original celebratory Birthday Melody (public-domain classic birthday intervals)
   * synthesized cleanly on the shared Web Audio context with synchronized soft clapping.
   */
  playBirthdaySong(): void {
    this.unlockAndStartBgm();
    const ctx = this.audio.context;
    const bus = this.audio.sfxGain;
    if (!ctx || !bus || this.audio.isMuted()) return;
    try {
      const now = ctx.currentTime + 0.05;
      // Classic public-domain Birthday Song melody in C major (Hz, startBeat, durBeats)
      const tempo = 0.34;
      const notes: Array<[number, number, number]> = [
        [392.0, 0.0, 0.75], [392.0, 0.75, 0.25], [440.0, 1.0, 1.0], [392.0, 2.0, 1.0], [523.25, 3.0, 1.0], [493.88, 4.0, 2.0],
        [392.0, 6.0, 0.75], [392.0, 6.75, 0.25], [440.0, 7.0, 1.0], [392.0, 8.0, 1.0], [587.33, 9.0, 1.0], [523.25, 10.0, 2.0],
        [392.0, 12.0, 0.75], [392.0, 12.75, 0.25], [783.99, 13.0, 1.0], [659.25, 14.0, 1.0], [523.25, 15.0, 1.0], [493.88, 16.0, 1.0], [440.0, 17.0, 1.5],
        [698.46, 18.8, 0.75], [698.46, 19.55, 0.25], [659.25, 19.8, 1.0], [523.25, 20.8, 1.0], [587.33, 21.8, 1.0], [523.25, 22.8, 2.2],
      ];

      for (const [freq, beat, dur] of notes) {
        const t0 = now + beat * tempo;
        const d = dur * tempo;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.11, t0 + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d * 0.95);
        osc.connect(g);
        g.connect(bus);
        osc.start(t0);
        osc.stop(t0 + d);
      }

      // Synchronized rhythmic gentle clapping on beats
      for (let b = 0; b < 24; b += 2) {
        this.scheduleSingleClap(ctx, bus, now + b * tempo, 0.045);
      }
    } catch {
      // ignore
    }
  }

  private scheduleSingleClap(ctx: AudioContext, bus: GainNode, t0: number, vol: number): void {
    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1450;
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus);
    src.start(t0);
  }

  playApplause(): void {
    this.unlockAndStartBgm();
    const ctx = this.audio.context;
    const bus = this.audio.sfxGain;
    if (!ctx || !bus || this.audio.isMuted()) return;
    try {
      const now = ctx.currentTime;
      for (let i = 0; i < 18; i++) {
        this.scheduleSingleClap(ctx, bus, now + i * 0.09 + Math.random() * 0.05, 0.055 + Math.random() * 0.03);
      }
    } catch {
      // ignore
    }
  }

  playCandleBlow(): void {
    this.unlockAndStartBgm();
    const ctx = this.audio.context;
    const bus = this.audio.sfxGain;
    if (!ctx || !bus || this.audio.isMuted()) return;
    try {
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.65);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.35;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      src.connect(filter);
      filter.connect(g);
      g.connect(bus);
      src.start(now);
    } catch {
      // ignore
    }
  }

  playFireworkBurst(): void {
    this.unlockAndStartBgm();
    const ctx = this.audio.context;
    const bus = this.audio.sfxGain;
    if (!ctx || !bus || this.audio.isMuted()) return;
    try {
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.45);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.42);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      src.connect(filter);
      filter.connect(g);
      g.connect(bus);
      src.start(now);
    } catch {
      // ignore
    }
  }
}

