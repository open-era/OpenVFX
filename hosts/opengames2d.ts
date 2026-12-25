// Hosts for OpenGames games (github.com/open-era/OpenGames). This file holds the WebGL2 Stage2D host and the
// part every OpenGames host shares: the game's clock, camera feel through the engine's juice, sound through the
// engine's audio director, the engine's VFX density and reduced motion. hosts/opengames3d.ts and
// hosts/opengames-canvas.ts build on it.
//
// Nothing here imports the engine: the files are copied into a game under vfx/ and must type-check there, so the
// few engine members used are described structurally below. Stage2D needs `drawCustom` (added for OpenVFX).
//
//   import { getRuntimeVfxDensity } from '@engine';
//   import { mountOpenGames2D } from '../../vfx/hosts/opengames2d.ts';
//   const fx = mountOpenGames2D(stage, { theme: neon, effects: EFFECTS, events: BINDINGS, unit: 24,
//                                        density: getRuntimeVfxDensity(meta.vfxDensity) });
//   // in render(world, frame, r, events):
//   fx.update(frame);                                   // the game's clock: effects freeze in pause and hit-stop
//   stage.beginFrame(frame);
//   for (const ev of events) if (ev.kind === 'hit') fx.cue('hit.heavy', { x: ev.x, y: ev.y });
//   ...draw the world...
//   fx.draw();                                          // effects sit here in the draw order, under bloom
//   stage.endFrame(frame);
//   // in onAudio(events, audio): fx.useAudio(audio);    the engine hands its audio director out only there
//
// Positions, `target`, what `follow()` returns, a `clip` box or circle and a `floor` are all in the engine's world
// units, the ones the game's own sprites use; a floor of { y: -24 } lies 24 world units under the effect. Chains and
// groups: `fx.sequence(steps, shared)` and `fx.compose(steps, shared)` play on the current player, so a later step of
// a chain goes to the player that is current when it starts. A rebuild (reduced motion changed) or a restart of the
// game's clock clears every effect and ends every chain and group too. The game's own audio in a style's `sounds`
// (a URL or an AudioBuffer) always plays through the built-in synth, never as an engine preset; `fx.preload(urls)`
// fetches those files ahead of their first play.
//
// The effects' shaders are built as the host is mounted (`fx.warmed` resolves when they are), so a first play does
// not wait for them. Option `warm`: docs/WARM-UP.md.
import { compose, sequence } from '../core/compose.ts';
import { warmList } from '../core/describe.ts';
import type { WarmOptions } from '../core/describe.ts';
import { createVfx } from '../core/player.ts';
import { textureProbe } from './lib/backdrop-texture.ts';
import { warmAdded } from './lib/warm.ts';
import type { Vfx } from '../core/player.ts';
import type { EffectDef, FeelEvent, Handle, PlayOptions, SoundEvent, SoundName, Step, Styling, VfxOptions } from '../core/types.ts';
import { createGl2Renderer, hasWarp } from '../render/gl2/renderer.ts';
import type { Gl2Renderer, WarmReport } from '../render/gl2/renderer.ts';
import { createSynth, fetchSoundFiles } from './sound.ts';
import type { Synth } from './sound.ts';

// ---------------------------------------------------------------- the engine, as far as effects touch it

/** The engine's juice (RenderFrameContext.juice): trauma shake and hit-stop, in the engine's own units. */
export interface JuiceLike {
  shake(trauma: number): void;
  hitstop(durationMs: number): void;
}

/** The fields of the engine's RenderFrameContext a host reads. */
export interface FrameLike {
  /** Simulation time in seconds. It stands still while the game is paused or in hit-stop. */
  readonly time: number;
  readonly reducedMotion: boolean;
  readonly juice: JuiceLike;
}

/** Engine sfx presets that match an OpenVFX sound name well. */
export type EnginePreset = 'hit' | 'explosion' | 'laser' | 'dash' | 'shoot' | 'coin' | 'chime' | 'powerup';

/** The engine's audio director, as the cartridge's onAudio receives it. */
export interface AudioLike {
  sfx(preset: EnginePreset, opts?: { pitch?: number; volume?: number; pan?: number }): void;
  getVolumes(): { readonly master: number; readonly sfx: number; readonly muted: boolean };
  /** Present on the engine's director at run time: the synth shares it, so one unlock serves both. */
  readonly context?: BaseAudioContext | null;
}

/**
 * OpenVFX sound name to engine preset, where the engine has a good match. The built-in synth handles
 * all loops and any names not listed here.
 */
export const ENGINE_SOUNDS: Readonly<Partial<Record<SoundName, { preset: EnginePreset; pitch: number }>>> = {
  hit: { preset: 'hit', pitch: 1 },
  heavy: { preset: 'hit', pitch: 0.7 },
  explosion: { preset: 'explosion', pitch: 1 },
  zap: { preset: 'laser', pitch: 1 },
  whoosh: { preset: 'dash', pitch: 1 },
  shoot: { preset: 'shoot', pitch: 1 },
  coin: { preset: 'coin', pitch: 1 },
  sparkle: { preset: 'chime', pitch: 1 },
  heal: { preset: 'powerup', pitch: 1 },
};

// ---------------------------------------------------------------- the shared part

/** Rate-limiting and scaling for camera feel forwarded to the engine's juice. */
export interface OpenGamesFeelOptions {
  /** Multiplier applied to incoming effect shake values. Default 1. */
  shakeScale?: number;
  /** Forward hit-stop requests to the engine's juice. Default true. */
  hitstop?: boolean;
  /** Longest single hit-stop forwarded to the engine, in milliseconds. Default 32. */
  maxHitstopMs?: number;
  /** Minimum simulation seconds between forwarded hit-stops. Default 0.35. */
  hitstopCooldownSec?: number;
  /** Minimum hit-stop request (ms) worth forwarding; smaller rapid hits are skipped unless 0. Default 35. */
  minHitstopMs?: number;
  /** Window in simulation seconds over which rapid shakes are dampened. Default 0.08. */
  shakeCooldownSec?: number;
}

export interface OpenGamesOptions extends Omit<VfxOptions, 'yDown' | 'density' | 'reducedMotion' | 'sceneImage' | 'lights'> {
  /** 0..1, or the engine's recipe `getRuntimeVfxDensity(meta.vfxDensity)`, whose particleScale is used (capped at 1). */
  density?: number | { readonly particleScale: number };
  /** Send effects' shake and hit-stop to the engine's juice (rate-limited by default). Default true. */
  feel?: boolean | OpenGamesFeelOptions;
  /** Play effects' sounds: engine presets where they match, the built-in synth otherwise. Default true. */
  sound?: boolean;
  /**
   * Build the effects' shaders ahead of their first play (docs/WARM-UP.md). Default true: every shader the installed
   * effects need as this game is seen to play them. `{ blends: ['multiply', 'screen'] }` also builds them for those
   * blends, for a game that asks for a blend only as it plays an effect. false builds each at its first draw.
   */
  warm?: boolean | WarmOptions;
}

/** Counters for tools and tests: where sounds went and what reached the camera. */
export interface OpenGamesStats {
  engineSounds: number;
  synthSounds: number;
  /** Sounds played from the game's own audio (a style's `sounds` gave a URL or a buffer), through the synth. */
  assetSounds: number;
  shakes: number;
  hitstopMs: number;
  /** Times the player was rebuilt because reduced motion changed. */
  rebuilds: number;
  /** The last sound and where it went, such as 'hit -> engine:hit' or 'thunder -> synth'. */
  lastSound: string;
}

export interface OpenGamesBridge {
  /** The player. It is replaced when reduced motion changes, so read it here each time rather than keeping it. */
  readonly vfx: Vfx;
  /** Start an effect by id at the current game time. Positions are the engine's world units. */
  play(effect: string | EffectDef, options?: PlayOptions): Handle;
  /** Start what the bindings give for a game event such as 'hit.heavy'. */
  cue(event: string, options?: PlayOptions): Handle;
  /**
   * Play effects one after another as one chain under a shared style (core/compose.ts), each step through this
   * host's play or cue. One handle restyles, moves and stops it. A rebuild or a clock restart ends it.
   */
  sequence(steps: readonly Step[], shared?: Styling & PlayOptions): Handle;
  /** Play several effects at once as one group under a shared style, each through this host's play or cue. */
  compose(steps: readonly Step[], shared?: Styling & PlayOptions): Handle;
  /**
   * Fetch the game's own sound files (a style's `sounds: { hit: { url } }`) now, so their first play is not late; they
   * are decoded once the synth has its audio. Resolves with the URLs that could not be loaded; never rejects.
   */
  preload(urls: Iterable<string>): Promise<string[]>;
  /**
   * Follow the engine's frame: advance to its simulation time (sounds, feel and signals fire here), pick up reduced
   * motion. Call once per render, before cueing this frame's events.
   */
  update(frame: FrameLike): void;
  /** Hand over the engine's audio director (onAudio's second argument). Until then every sound uses the synth. */
  useAudio(audio: AudioLike): void;
  /** Camera punch-in from effects, 1 when idle. The engine has no zoom punch: multiply your camera zoom by it. */
  readonly zoom: number;
  readonly stats: OpenGamesStats;
  dispose(): void;
}

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Seconds of game time a zoom punch takes to settle. */
const ZOOM_SETTLE = 0.25;
const DEAD_HANDLE: Handle = { id: 0, alive: false, stop() {}, kill() {}, moveTo() {}, aim() {}, set() {}, style() {} };

/**
 * The clock, feel, sound and option handling every OpenGames host shares. `make` builds a player for the given
 * options (a host calls it again when reduced motion changes); `pan` turns an effect position into stereo pan.
 */
export function createOpenGamesBridge(
  options: OpenGamesOptions,
  make: (o: VfxOptions) => Vfx,
  pan: (x: number, y: number, z: number) => number = () => 0,
): OpenGamesBridge {
  // `warm` is for the host that draws: the player is not handed it.
  const { density, feel: feelOpt = true, sound: soundOn = true, on, warm: _warm, ...rest } = options;
  const feelOn = feelOpt !== false;
  const feelCfg = typeof feelOpt === 'object' && feelOpt !== null ? feelOpt : undefined;
  const shakeScale = Math.max(0, Number.isFinite(feelCfg?.shakeScale) ? feelCfg!.shakeScale! : 1);
  const hitstopOn = feelCfg?.hitstop !== false;
  const maxHitstopMs = Math.max(0, Number.isFinite(feelCfg?.maxHitstopMs) ? feelCfg!.maxHitstopMs! : 32);
  const hitstopCooldownSec = Math.max(0, Number.isFinite(feelCfg?.hitstopCooldownSec) ? feelCfg!.hitstopCooldownSec! : 0.35);
  const minHitstopMs = Math.max(0, Number.isFinite(feelCfg?.minHitstopMs) ? feelCfg!.minHitstopMs! : 35);
  const shakeCooldownSec = Math.max(0, Number.isFinite(feelCfg?.shakeCooldownSec) ? feelCfg!.shakeCooldownSec! : 0.08);
  const level = density === undefined ? 1 : typeof density === 'number' ? density : density.particleScale;
  const stats: OpenGamesStats = { engineSounds: 0, synthSounds: 0, assetSounds: 0, shakes: 0, hitstopMs: 0, rebuilds: 0, lastSound: '' };
  let juice: JuiceLike | null = null;
  let audio: AudioLike | null = null;
  let synth: Synth | null = null;
  let synthContext: BaseAudioContext | null = null;
  /** Files preload() was given before the synth existed: it preloads them when it is made. */
  let early: string[] = [];
  const preloaded = new Set<string>();
  let reduced = false;
  let started = false;
  let disposed = false;
  let punch = 0;
  let punchAt = 0;
  let lastHitstopAt = -Infinity;
  let lastShakeAt = -Infinity;
  let shakeBurst = 0;
  let recentShake = 0;

  const voice = (): Synth => {
    if (!synth) {
      synthContext = audio?.context ?? null;
      synth = createSynth({ ...(synthContext ? { context: synthContext } : {}), ...(on?.warn ? { warn: on.warn } : {}) });
      if (early.length > 0) void synth.preload(early);
      early = [];
    }
    return synth;
  };
  const callbacks = {
    sound(e: SoundEvent): void {
      if (soundOn) {
        // The game's own audio (a style's `sounds` gave a URL or a buffer) is played by the synth, never as a preset.
        const match = e.loop || e.asset ? undefined : ENGINE_SOUNDS[e.name];
        if (audio && match) {
          audio.sfx(match.preset, { pitch: e.pitch * match.pitch, volume: e.volume, pan: pan(e.x, e.y, e.z) });
          stats.engineSounds += 1;
          stats.lastSound = `${e.name} -> engine:${match.preset}`;
        } else if (e.asset) {
          voice().play(e);
          stats.assetSounds += 1;
          stats.lastSound = `${e.name} -> asset`;
        } else {
          voice().play(e);
          stats.synthSounds += 1;
          stats.lastSound = `${e.name} -> synth`;
        }
      }
      on?.sound?.(e);
    },
    soundStop(id: number): void {
      synth?.stop(id);
      on?.soundStop?.(id);
    },
    feel(e: FeelEvent): void {
      if (feelOn && juice) {
        const now = vfx.time;
        if (e.shake > 0 && shakeScale > 0) {
          const raw = e.shake * shakeScale;
          let delivered = raw;
          if (shakeCooldownSec > 0) {
            const dt = now >= lastShakeAt ? now - lastShakeAt : Infinity;
            const decay = Number.isFinite(dt) ? Math.exp(-dt / (shakeCooldownSec * 2.5)) : 0;
            shakeBurst *= decay;
            recentShake *= decay;
            const fatigue = 1 / (1 + shakeBurst * 1.5);
            if (dt < shakeCooldownSec) {
              if (raw > recentShake) {
                delivered = (raw - recentShake) * 0.85 + Math.min(raw, recentShake) * 0.15 * fatigue;
              } else {
                delivered = raw * 0.25 * (dt / shakeCooldownSec) * fatigue;
              }
            } else {
              delivered = raw * fatigue;
            }
            shakeBurst += 1;
            recentShake = Math.max(recentShake, raw);
            lastShakeAt = now;
          }
          delivered = Math.min(1, delivered);
          if (delivered >= 0.005) {
            juice.shake(delivered);
            stats.shakes += 1;
          }
        }
        if (hitstopOn && maxHitstopMs > 0 && e.hitstop > 0 && e.hitstop >= minHitstopMs) {
          const dt = now >= lastHitstopAt ? now - lastHitstopAt : Infinity;
          if (dt >= hitstopCooldownSec) {
            const ms = Math.min(maxHitstopMs, e.hitstop);
            juice.hitstop(ms);
            stats.hitstopMs += ms;
            lastHitstopAt = now;
          }
        }
        if (e.zoom > 0) {
          punch = Math.max(punch * zoomEnvelope(), e.zoom);
          punchAt = now;
        }
      }
      on?.feel?.(e);
    },
    signal: on?.signal,
    warn: on?.warn,
  };
  /** Effects the game added to a player (vfx.add): a player made again for reduced motion gets them too. */
  const added: EffectDef[] = [];
  const build = (): Vfx => {
    // An omitted engine setting must not mask the profile's size and quality budget.
    const budget = rest.profile && density === undefined ? undefined : clamp01(level);
    const made = make({ unit: 48, ...rest, density: budget, reducedMotion: reduced, on: callbacks });
    const add = made.add;
    if (add) {
      if (added.length > 0) add(added);
      made.add = (effects) => {
        const fresh = add(effects);
        added.push(...fresh);
        return fresh;
      };
    }
    return made;
  };
  let vfx = build();
  const zoomEnvelope = (): number => (vfx.time < punchAt ? 0 : Math.max(0, 1 - (vfx.time - punchAt) / ZOOM_SETTLE));
  // Chains and groups play each step through these, on the player current when the step starts.
  const plays = {
    play: (effect: string | EffectDef, o?: PlayOptions): Handle => (disposed ? DEAD_HANDLE : vfx.play(effect, o)),
    cue: (event: string, o?: PlayOptions): Handle => (disposed ? DEAD_HANDLE : vfx.cue(event, o)),
  };
  /** Chains and groups that may still be going: ended with the effects when the player is cleared. */
  const groups = new Set<Handle>();
  const grouped = (h: Handle): Handle => {
    if (h.alive) groups.add(h);
    return h;
  };
  /** Clear every effect, and end every chain and group, which would otherwise wait for a step that never ends. */
  const clear = (): void => {
    punch = 0;
    punchAt = 0;
    lastHitstopAt = -Infinity;
    lastShakeAt = -Infinity;
    shakeBurst = 0;
    recentShake = 0;
    for (const g of groups) g.kill();
    groups.clear();
    vfx.clear();
  };

  return {
    get vfx() { return vfx; },
    play: plays.play,
    cue: plays.cue,
    sequence: (steps, shared) => (disposed ? DEAD_HANDLE : grouped(sequence(plays, steps, shared))),
    compose: (steps, shared) => (disposed ? DEAD_HANDLE : grouped(compose(plays, steps, shared))),
    preload(urls) {
      if (disposed) return Promise.resolve([]);
      let list: string[] = [];
      try {
        list = typeof urls === 'string' ? [urls] : Array.from(urls, String);
      } catch {
        // Not a list of URLs: nothing to fetch.
      }
      for (const u of list) preloaded.add(u);
      if (synth) return synth.preload(list);
      // No synth yet, so no audio context to decode in: fetch the files now, and the synth preloads them when made.
      early.push(...list);
      return fetchSoundFiles(list);
    },
    update(frame) {
      if (disposed) return;
      juice = frame.juice;
      if (frame.reducedMotion !== reduced) {
        // The core reads reduced motion when a player is made, so a change in the game's settings needs a new one.
        reduced = frame.reducedMotion;
        clear();
        vfx = build();
        stats.rebuilds += 1;
        started = false;
      }
      const t = frame.time;
      if (!started || t < vfx.time) {
        // First frame, or the game restarted its world: start the clock here without replaying anything.
        if (started) clear();
        vfx.setTime(t);
        started = true;
      } else if (t > vfx.time) vfx.update(t - vfx.time);
      for (const g of groups) if (!g.alive) groups.delete(g);
      if (synth && audio) {
        const v = audio.getVolumes();
        synth.muted = v.muted;
        synth.volume = 0.5 * v.master * v.sfx;
      }
    },
    useAudio(a) {
      if (disposed) return;
      audio = a;
      if (synth && !synthContext && a.context && synth.context !== a.context) {
        synth.dispose();
        synth = null;
        synthContext = null;
        if (preloaded.size > 0) early.push(...preloaded);
      }
    },
    get zoom() { return 1 + punch * zoomEnvelope(); },
    stats,
    dispose() {
      if (disposed) return;
      disposed = true;
      clear();
      synth?.dispose();
      synth = null;
      synthContext = null;
      audio = null;
      juice = null;
      early = [];
      preloaded.clear();
    },
  };
}

// ---------------------------------------------------------------- Stage2D

/** What a Stage2D custom draw command receives (engine CustomDraw2D). */
export interface CustomDrawLike {
  /** World units to clip space, camera and shake included. */
  readonly viewProj: Float32Array;
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly scene: WebGLTexture | null;
}

/** The part of an OpenGames Stage2D this host uses. */
export interface Stage2DLike {
  readonly gl: WebGL2RenderingContext;
  drawCustom(fn: (draw: CustomDrawLike) => void, opts?: { readonly scene?: boolean }): void;
}

export interface OpenGames2DHost extends OpenGamesBridge {
  /** Put this frame's effects at this point of the stage's draw order. Call between beginFrame and endFrame. */
  draw(): void;
  readonly renderer: Gl2Renderer;
  /**
   * Resolves when the shaders asked for at mount are built. Building them changes nothing the stage has bound. The
   * driver's own share of the work, done at a shader's first draw, is spread over the frames that draw effects, one
   * shader a frame: an idle host still adds no command to the stage. Never rejects.
   */
  readonly warmed: Promise<WarmReport>;
}

/**
 * Effects drawn inside a Stage2D frame with plain WebGL2: in world units (y down, like the stage), in the game's
 * draw order, before the engine's bloom and tone mapping. Warps get the scene drawn so far from the stage: a copy
 * of its scene target taken just before the effects, target-sized, bottom row first.
 */
export function mountOpenGames2D(stage: Stage2DLike, options: OpenGamesOptions): OpenGames2DHost {
  const renderer = createGl2Renderer(stage.gl);
  const backdrop = textureProbe(stage.gl);
  let disposed = false;
  const lastViewProj = new Float32Array(16);
  // Stereo pan from where the effect is on screen, using the matrix of the last frame drawn.
  const pan = (x: number, y: number): number =>
    lastViewProj[15] === 0 ? 0 : Math.max(-1, Math.min(1, (lastViewProj[0] ?? 0) * x + (lastViewProj[4] ?? 0) * y + (lastViewProj[12] ?? 0))) * 0.7;
  const bridge = createOpenGamesBridge(options, (o) => warmAdded(createVfx({ ...o, yDown: true, sceneImage: true }),
    (added) => renderer.warm(warmList({ ...o, effects: added, sceneImage: true }, options.warm))), pan);
  const warmed = renderer.warm(warmList(bridge.vfx.options, options.warm));
  // profile.maxCover: the stage tells its camera only to a queued command, so the size is known from the first one on.
  let width = 0;
  let height = 0;
  const screen = (): number => {
    const zoom = Math.hypot((lastViewProj[0]! * width) / 2, (lastViewProj[1]! * height) / 2);
    return zoom > 0 ? Math.min(width, height) / zoom : 0;
  };
  const look = (d: CustomDrawLike): void => {
    lastViewProj.set(d.viewProj);
    width = d.width;
    height = d.height;
    bridge.vfx.measureScreen?.(screen);
  };
  return {
    get vfx() { return bridge.vfx; },
    play: bridge.play,
    cue: bridge.cue,
    sequence: bridge.sequence,
    compose: bridge.compose,
    preload: bridge.preload,
    update: bridge.update,
    useAudio: bridge.useAudio,
    get zoom() { return bridge.zoom; },
    stats: bridge.stats,
    renderer,
    warmed,
    draw() {
      if (disposed) return;
      const vfx = bridge.vfx;
      // An idle host adds no command at all, so the engine's frame is exactly what it would be without OpenVFX.
      // With a cover cap it adds one that only reads the camera, so the next play is measured against it.
      const capped = vfx.options.profile?.maxCover !== undefined;
      if (vfx.active === 0) {
        if (capped) stage.drawCustom(look);
        return;
      }
      // A player made again since the last command is measured here, before it builds its frame. Before the first
      // command of all the frame is built inside it, once the cap has reached the plays.
      if (width > 0) vfx.measureScreen?.(screen);
      // Only a fresh snapshot needs the queued command's scene and camera. On a cache hit, build now so
      // we can tell the stage whether it needs a full-size copy for a warp, just as for a fixed backdrop.
      const measure = vfx.needsBackdrop;
      const probe = measure && backdrop.cached(vfx);
      const ready = capped && width === 0 ? null : !measure ? vfx.frame() : probe ? vfx.frame(undefined, false, { probe }) : null;
      if (ready && ready.items.length === 0) {
        if (capped) stage.drawCustom(look);
        return;
      }
      stage.drawCustom((d) => {
        if (disposed) return;
        look(d);
        const frame = ready ?? vfx.frame(undefined, false, { probe: backdrop.stage(vfx, d) });
        renderer.draw(frame, { viewProj: d.viewProj, width: d.width, height: d.height, pixelRatio: d.dpr, scene: d.scene });
      }, !ready || hasWarp(ready) ? { scene: true } : undefined);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      bridge.dispose();
      backdrop.dispose();
      renderer.dispose();
    },
  };
}
