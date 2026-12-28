// Baked sheets in Phaser: a minimal Phaser 4 page that plays baked sprite sheets (docs/SPRITE-SHEETS.md). No OpenVFX player
// runs here; only the baked PNG, its atlas and the sheet JSON (docs/SPRITE-SHEETS.md). The one library import is the
// optional sound synth, which turns the sheet's sound events into sound.
//   click: play the chosen sheet at the pointer · hold: a looping sheet keeps looping until you let go · 1, 2, 3: choose
//
// What the sheet JSON gives the game, and where this file uses it:
//   pivot         where the effect's origin sits in a cell: the sprite's origin, so the effect lands on the click
//   pixelsPerUnit how many sheet pixels one effect unit is: scale = the game's pixels per unit / pixelsPerUnit
//   frames        each frame's own duration, which Phaser uses in place of the animation's frame rate
//   sections      once, or intro / loop / outro: one animation each, the loop repeating until released
//   events        sounds, camera feel and signals, each tied to the frame where it happens
import * as Phaser from 'phaser';
import { SOUND_NAMES } from '../../core/types.ts';
import type { SoundName } from '../../core/types.ts';
import { createSynth } from '../../hosts/sound.ts';

/** The fields of an openvfx-sheet (version 1) this page uses. schema/sheet.schema.json describes them all. */
interface SheetFrame { name: string; page: number; section: string; duration: number }
interface SheetSection { from: number; count: number; repeat: boolean }
interface SheetEvent { type: string; time: number; frame: number; name?: string; pitch?: number; volume?: number; loop?: boolean; shake?: number; hitstop?: number; asset?: { url: string } }
interface Sheet {
  format: string;
  version: number;
  bakeable: boolean;
  reason?: string;
  effect: { id: string; title: string; timing: string };
  look: { theme: string };
  /** The game's restyle the sheet was baked with, when it was. */
  style?: Record<string, unknown>;
  pivot: { u: number; v: number };
  pixelsPerUnit: number;
  frames: SheetFrame[];
  sections: Record<string, SheetSection | undefined>;
  images: { premultiplied: { pages: { image: string; atlas: string }[] } };
  events: SheetEvent[];
}

/** Screen pixels per effect unit in this game: the game's own choice, like a tile size. */
const UNIT = 32;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const synth = createSynth();
const soundNames = new Set<string>(SOUND_NAMES);

/** A record of what happened, shown on the page and read by the headless smoke test in build.mjs. */
const log: string[] = [];
const report = { log, ready: false, playing: 0, error: '' };
(window as unknown as { __sheetExample: typeof report }).__sheetExample = report;
window.addEventListener('error', (e) => {
  report.error = e.message;
});

function asSheet(data: unknown, file: string): Sheet {
  const s = data as Partial<Sheet> | null;
  if (!s || s.format !== 'openvfx-sheet' || s.version !== 1) throw new Error(`${file} is not an openvfx-sheet, version 1`);
  if (!s.bakeable) throw new Error(`${file} holds no frames: ${s.reason ?? 'not bakeable'}`);
  return s as Sheet;
}

/** A sheet and its place in sheets.json, which names its textures and animations (two themes of one effect differ). */
interface Entry { n: number; sheet: Sheet }
const pageKey = (e: Entry, page: number): string => `sheet${e.n}#${page}`;
const animKey = (e: Entry, section: string): string => `sheet${e.n}:${section}`;

/**
 * Phaser premultiplies every image as it uploads it, which is right for ordinary PNGs. The premultiplied sheet is
 * premultiplied already (its glow keeps colour where alpha is low), so upload it again as it is. Phaser's NORMAL
 * blend is (ONE, ONE_MINUS_SRC_ALPHA), the sheet's own blend, so it then draws exactly as the library does.
 */
function usePremultiplied(scene: Phaser.Scene, key: string): void {
  for (const src of scene.textures.get(key).source) {
    const w = src.glTexture;
    if (!w) throw new Error(`texture ${key} has no WebGL texture (this page needs WebGL)`);
    w.pma = false;
    w.update(src.image ?? undefined, src.width, src.height, w.flipY, w.wrapS, w.wrapT, w.minFilter, w.magFilter, w.format);
  }
}

class SheetDemo extends Phaser.Scene {
  sheets: Entry[] = [];
  chosen = 0;
  info: Phaser.GameObjects.Text | null = null;
  held: { sprite: Phaser.GameObjects.Sprite; entry: Entry; id: number } | null = null;
  frozenUntil = 0;
  nextId = 1;

  constructor() {
    super('sheet-demo');
  }

  preload(): void {
    // sheets.json lists the sheet files (build.mjs writes it); each sheet names its own atlas pages.
    this.load.json('manifest', 'sheets.json');
    this.load.once('filecomplete-json-manifest', (_key: string, _type: string, data: unknown) => {
      const files = (data as { sheets?: unknown }).sheets;
      if (!Array.isArray(files)) throw new Error('sheets.json has no "sheets" list');
      files.forEach((file: unknown, n) => {
        if (typeof file !== 'string' || !/^[\w.+-]+\.json$/.test(file)) throw new Error(`sheets.json: ${String(file)} is not a plain file name`);
        this.load.json(file, file);
        this.load.once(`filecomplete-json-${file}`, (_k: string, _t: string, sheetData: unknown) => {
          const entry = { n, sheet: asSheet(sheetData, file) };
          this.sheets.push(entry);
          entry.sheet.images.premultiplied.pages.forEach((page, p) => this.load.atlas(pageKey(entry, p), page.image, page.atlas));
        });
      });
    });
  }

  create(): void {
    // Files arrive in any order; keep the manifest's order for the number keys.
    this.sheets.sort((a, b) => a.n - b.n);
    for (const entry of this.sheets) {
      const { sheet } = entry;
      sheet.images.premultiplied.pages.forEach((_, p) => usePremultiplied(this, pageKey(entry, p)));
      for (const [section, range] of Object.entries(sheet.sections)) {
        if (!range) continue;
        this.anims.create({
          key: animKey(entry, section),
          // Each frame keeps its own length (a held frame lasts longer); Phaser uses it instead of a frame rate.
          frames: sheet.frames.slice(range.from, range.from + range.count).map((f) => ({ key: pageKey(entry, f.page), frame: f.name, duration: f.duration * 1000 })),
          repeat: range.repeat ? -1 : 0,
        });
      }
    }
    this.info = this.add.text(12, 10, '', { fontFamily: 'monospace', fontSize: '14px', color: '#c8d0e0' }).setDepth(10);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      void synth.resume();
      this.start(p.worldX, p.worldY);
    });
    this.input.on('pointerup', () => this.release());
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= this.sheets.length) this.chosen = n - 1;
      this.showInfo();
    });
    report.ready = true;
    this.showInfo();
  }

  showInfo(): void {
    const lines = this.sheets.map(({ sheet: s }, i) => `${i === this.chosen ? '>' : ' '} ${i + 1} ${s.effect.title}, ${s.look.theme}${s.style ? ', restyled' : ''} (${s.effect.timing === 'once' ? 'click' : 'hold'})`);
    this.info?.setText([...lines, '', ...log.slice(-8)].join('\n'));
  }

  start(x: number, y: number): void {
    const entry = this.sheets[this.chosen];
    if (!entry) return;
    const { sheet } = entry;
    this.release();
    const sprite = this.add.sprite(x, y, pageKey(entry, 0));
    // The pivot puts the effect's origin under the pointer; the scale turns sheet pixels into this game's units.
    sprite.setOrigin(sheet.pivot.u, sheet.pivot.v).setScale(UNIT / sheet.pixelsPerUnit).setBlendMode(Phaser.BlendModes.NORMAL);
    report.playing += 1;
    const id = this.nextId;
    this.nextId += 1;
    const fired = new Set<SheetEvent>();
    const onFrame = (_anim: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame): void => {
      // Each event once per play, on the first showing of its frame (a held loop does not repeat them).
      for (const e of sheet.events) {
        if (fired.has(e) || sheet.frames[e.frame]?.name !== frame.textureFrame) continue;
        fired.add(e);
        this.fire(e, id, sheet);
      }
    };
    sprite.on(Phaser.Animations.Events.ANIMATION_START, onFrame);
    sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, onFrame);
    const last = animKey(entry, sheet.sections.once ? 'once' : 'outro');
    sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, (anim: Phaser.Animations.Animation) => {
      if (anim.key !== last) return;
      sprite.destroy();
      report.playing -= 1;
      log.push(`${sheet.effect.id}: done`);
      this.showInfo();
    });
    if (sheet.sections.once) {
      sprite.play(animKey(entry, 'once'));
      return;
    }
    if (sheet.sections.intro) {
      sprite.play(animKey(entry, 'intro'));
      sprite.chain(animKey(entry, 'loop'));
    } else sprite.play(animKey(entry, 'loop'));
    this.held = { sprite, entry, id };
  }

  /** Let go of a looping sheet: the outro starts where the baked loop ended, so the current pass finishes first. */
  release(): void {
    const held = this.held;
    this.held = null;
    if (!held) return;
    const { sprite, entry, id } = held;
    if (!entry.sheet.sections.outro) {
      synth.stop(id);
      sprite.destroy();
      report.playing -= 1;
      log.push(`${entry.sheet.effect.id}: done`);
      this.showInfo();
      return;
    }
    const outro = animKey(entry, 'outro');
    if (sprite.anims.currentAnim?.key === animKey(entry, 'intro')) {
      // Still in the intro: skip the loop. The loop is seamless, so its start looks like its end and the outro follows.
      sprite.chain();
      sprite.chain(outro);
    } else {
      sprite.chain(outro);
      sprite.stopAfterRepeat(0);
    }
  }

  fire(e: SheetEvent, id: number, sheet: Sheet): void {
    log.push(`${sheet.effect.id} @${e.time.toFixed(2)}s frame ${e.frame}: ${e.type}${e.name ? ` ${e.name}` : ''}`);
    if (e.type === 'sound' && e.name && soundNames.has(e.name)) {
      synth.play({ name: e.name as SoundName, pitch: e.pitch ?? 1, volume: e.volume ?? 1, loop: e.loop ?? false, id, ...(e.asset ? { asset: e.asset } : {}) });
    } else if (e.type === 'sound-stop') synth.stop(id);
    else if (e.type === 'feel') {
      const shake = e.shake ?? 0;
      if (!reduced && shake > 0) this.cameras.main.shake(100 + 300 * shake, 0.012 * shake);
      // Hitstop (milliseconds): freeze every animation briefly, as the library's hosts do.
      const hold = e.hitstop ?? 0;
      if (hold > 0) {
        this.frozenUntil = Math.max(this.frozenUntil, this.time.now + hold);
        this.anims.pauseAll();
        this.time.delayedCall(hold, () => {
          if (this.time.now >= this.frozenUntil - 1) this.anims.resumeAll();
        });
      }
    }
    // A signal (for example "covered" or "impact") is the game's cue: act on it here.
    this.showInfo();
  }
}

new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'stage',
  width: 960,
  height: 540,
  backgroundColor: '#1a1e2a',
  banner: false,
  scene: [SheetDemo],
});
