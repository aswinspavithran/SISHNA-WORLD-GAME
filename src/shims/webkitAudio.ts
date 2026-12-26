/**
 * Local replacement for `@pillowfort/web-kit/audio`.
 *
 * The upstream package is not published to npm, so the browser build could never
 * resolve it. This module re-implements the small surface the game actually uses:
 * a shared AudioContext with separate BGM / SFX gain buses, buffer-based playback
 * for the shipped .mp3/.wav assets, mute persistence and per-sound throttling.
 */

export interface AudioManagerOptions {
  bgmVolume?: number;
  sfxVolume?: number;
  muteStorageKey?: string;
  defaultSfxMinGapMs?: number;
}

export interface PlayBgmOptions {
  loop?: boolean;
  fadeMs?: number;
}

export interface PlaySfxOptions {
  volume?: number;
  jitter?: number;
  rate?: number;
}

export interface AudioAssetMap {
  [name: string]: string;
}

export class AudioManager {
  context: AudioContext | null = null;
  bgmGain: GainNode | null = null;
  sfxGain: GainNode | null = null;

  private buffers = new Map<string, AudioBuffer>();
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmVolumeValue: number;
  private sfxVolumeValue: number;
  private muted = false;
  private readonly muteStorageKey: string;
  private readonly minGapMs: number;
  private lastPlayedAt = new Map<string, number>();

  constructor(options: AudioManagerOptions = {}) {
    this.bgmVolumeValue = options.bgmVolume ?? 0.5;
    this.sfxVolumeValue = options.sfxVolume ?? 0.7;
    this.muteStorageKey = options.muteStorageKey ?? 'pillowfort_audio_muted';
    this.minGapMs = options.defaultSfxMinGapMs ?? 30;
    try {
      this.muted = localStorage.getItem(this.muteStorageKey) === '1';
    } catch {
      this.muted = false;
    }
  }

  /** Create the context lazily; browsers only allow it after a user gesture. */
  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;

    const ctx = new Ctor();
    this.context = ctx;
    this.bgmGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.bgmGain.gain.value = this.muted ? 0 : this.bgmVolumeValue;
    this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolumeValue;
    this.bgmGain.connect(ctx.destination);
    this.sfxGain.connect(ctx.destination);
    return ctx;
  }

  /** Resume a suspended context (call from a pointer/key event). */
  unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  /** Fetch + decode every asset before it is needed. Failures are non-fatal. */
  async load(assets: AudioAssetMap): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;

    await Promise.all(
      Object.entries(assets).map(async ([name, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.arrayBuffer();
          this.buffers.set(name, await ctx.decodeAudioData(data));
        } catch (err) {
          console.warn(`[audio] Could not load "${name}" from ${url}`, err);
        }
      }),
    );
  }

  private startBuffer(
    name: string,
    destination: AudioNode | null,
    options: { loop?: boolean; rate?: number; volume?: number; jitter?: number },
  ): AudioBufferSourceNode | null {
    const ctx = this.ensureContext();
    const buffer = this.buffers.get(name);
    if (!ctx || !destination || !buffer) return null;

    const now = ctx.currentTime;
    const last = this.lastPlayedAt.get(name) ?? -Infinity;
    if (now * 1000 - last < this.minGapMs) return null;
    this.lastPlayedAt.set(name, now * 1000);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = options.loop ?? false;

    const jitter = options.jitter ?? 0;
    src.playbackRate.value = (options.rate ?? 1) * (1 + (Math.random() * 2 - 1) * jitter);

    const gain = ctx.createGain();
    gain.gain.value = options.volume ?? 1;
    src.connect(gain);
    gain.connect(destination);
    src.start(now);
    return src;
  }

  playBgm(name: string, options: PlayBgmOptions = {}): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain) return;

    this.stopBgm();
    const src = this.startBuffer(name, this.bgmGain, { loop: options.loop ?? true });
    if (!src) return;
    this.bgmSource = src;
  }

  private stopBgm(): void {
    const src = this.bgmSource;
    if (src) {
      try {
        src.stop();
      } catch {
        /* already stopped */
      }
    }
    this.bgmSource = null;
  }

  playSfx(name: string, options: PlaySfxOptions = {}): void {
    this.startBuffer(name, this.sfxGain, options);
  }

  setBgmVolume(value: number): void {
    this.bgmVolumeValue = Math.max(0, Math.min(1, value));
    if (this.bgmGain && this.context) {
      this.bgmGain.gain.setTargetAtTime(
        this.muted ? 0 : this.bgmVolumeValue,
        this.context.currentTime,
        0.02,
      );
    }
  }

  setSfxVolume(value: number): void {
    this.sfxVolumeValue = Math.max(0, Math.min(1, value));
    if (this.sfxGain && this.context) {
      this.sfxGain.gain.setTargetAtTime(
        this.muted ? 0 : this.sfxVolumeValue,
        this.context.currentTime,
        0.02,
      );
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(this.muteStorageKey, muted ? '1' : '0');
    } catch {
      /* private mode */
    }
    if (this.bgmGain && this.sfxGain && this.context) {
      const now = this.context.currentTime;
      this.bgmGain.gain.setTargetAtTime(muted ? 0 : this.bgmVolumeValue, now, 0.02);
      this.sfxGain.gain.setTargetAtTime(muted ? 0 : this.sfxVolumeValue, now, 0.02);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }
}

export function createAudio(options: AudioManagerOptions = {}): AudioManager {
  return new AudioManager(options);
}
