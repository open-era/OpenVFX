import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { camCorners, camRim, edgePulse } from '../../shapes/ambient-esports.ts';

type Param = 'pulseStrength' | 'glowFalloff' | 'depth' | 'beats' | 'decay' | 'rimWidth' | 'breath' | 'bracket' | 'inset' | 'roundness';

/** One round of pulses. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
// Where one effect unit lands when a rim part's width is worked out: the preview shows the screen as the effect's extent
// plus a margin (see transition.iris), so a width given as a share of the screen height is tied to it the same way.
const UNITS = 4 * 1.08;
// Share of a beat the glow takes to flare up, and the rest it takes to run inward and fade.
const FLARE = 0.07;

/**
 * Both versions share this builder. `calm` is the reduced-motion one: nothing runs inward; the glow sits at the edge and
 * swells and eases back with each beat, and the rim and brackets stay.
 */
function frame(fx: Fx<Param>, calm: boolean): void {
  const beats = Math.max(1, Math.round(fx.p.beats));
  const inset = fx.p.inset;
  const round = fx.p.roundness;
  // The game can drive the strength live, for example with the damage of the last shot: handle.set('pulse', n).
  const strength = (): number => fx.p.pulseStrength * Math.max(0, Math.min(2, fx.input('pulse', 1)));
  // Beat k of the period: where in it we are (0..1) and how strong it is (each beat weaker than the one before).
  const beat = (u: number): { b: number; k: number } => {
    const x = clamp01(u) * beats;
    const k = Math.min(beats - 1, Math.floor(x));
    return { b: x - k, k };
  };
  // 0 at the start of a beat, up to 1 as it flares, and back to 0 by its end: so every beat, and the seam, is continuous.
  const level = (u: number): number => {
    const { b, k } = beat(u);
    const fade = b < FLARE ? ease.out(b / FLARE) : (1 - ease.in((b - FLARE) / (1 - FLARE))) ** 1.2;
    return fade * (1 - fx.p.decay) ** k;
  };
  const amp = (u: number): number => Math.min(1, strength() * level(u));
  const front = (u: number): number => (calm ? 0 : 2 * fx.p.depth * ease.outCubic(clamp01(beat(u).b / 0.75)));
  const crest = (u: number): number => (calm ? 0.04 : 0.022 + 0.045 * beat(u).b);

  // The deeper colour sits at the edge of the glow, and the crest is its hot centre. The corners and the rim are drawn in the
  // third and the main colour.
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  // The rim breathes once a period, twice at most, in whole cycles so the loop has no seam; the beats lift it too.
  const breath = (u: number): number => 1 + 0.45 * fx.p.breath * Math.sin(TAU * u * 2) * (calm ? 0.4 : 1);
  const close = { alpha: (e: number): number => 1 - ease.out(e) };
  const wide = fx.p.rimWidth * chunk;

  fx.post(edgePulse, {
    name: 'pulse', color: 'primary', color2: 'core', color3: 'secondary', close,
    p: {
      inset, round, front, width: crest, reach: soft ? 0.03 + 0.08 * fx.p.depth : 0.05, fall: fx.p.glowFalloff, amp,
    },
  });
  fx.post(camRim, {
    name: 'rim', color: 'primary', color2: 'core', close,
    p: { inset, round, width: (u) => 2 * wide * 0.5 * breath(u), lit: (u) => 0.9 * level(u), units: UNITS },
  });
  fx.post(camCorners, {
    name: 'corners', color: 'accent', close,
    p: { inset, len: 2 * fx.p.bracket, width: 2 * wide, units: UNITS },
  });

  // A soft knock on each beat.
  for (let k = 0; k < beats; k += 1) fx.sound('pop', { at: (k * PERIOD) / beats, volume: 0.45 * (1 - fx.p.decay) ** k });
}

export default defineEffect({
  id: 'ambient.esports',
  title: 'Camera frame pulse',
  category: 'ambient',
  kind: 'rim',
  objects: [],
  use: 'A competitive game: the edge of the camera frame lights up with each shot that lands and the glow runs inward, over a rim that keeps breathing until the round ends; play it over the whole screen.',
  find: {
    en: ['esports', 'pulse edge', 'camera frame', 'screen edge glow', 'hit confirm', 'broadcast overlay', 'hud frame', 'competitive', 'vignette pulse'],
    zh: ['电竞', '边缘脉冲', '镜头边框', '屏幕边缘发光', '命中反馈', '直播画面'],
  },
  events: ['ui.target', 'objective'],
  timing: 'reactive',
  duration: PERIOD,
  release: 0.5,
  extent: 4,
  params: {
    pulseStrength: { default: 1, min: 0.2, max: 1.5, about: 'How bright each pulse flares along the edge. The game can scale it live, for each shot, with handle.set("pulse", n).' },
    glowFalloff: { default: 2.2, min: 0.6, max: 4, about: 'How fast the glow dies away with distance from the edge: 0.6 a wide wash, 4 a glow that hugs the frame.' },
    depth: { default: 0.16, min: 0.06, max: 0.45, about: 'How far inward a pulse runs before it fades, as a share of the screen height.' },
    beats: { default: 2, min: 1, max: 4, about: 'Pulses in each three-second round: 1 one slow pulse, 4 a quick run of them. Rounded to a whole number.' },
    decay: { default: 0.4, min: 0, max: 0.7, about: 'How much weaker each beat is than the one before: 0 all alike, 0.7 a first pulse and a fading echo.' },
    rimWidth: { default: 0.008, min: 0.002, max: 0.02, about: 'Thickness of the thin rim and the brackets, as a share of the screen height; it grows with scale.' },
    breath: { default: 0.5, min: 0, max: 1, about: 'How much the rim swells and eases as it breathes: 0 holds it steady.' },
    bracket: { default: 0.12, min: 0.04, max: 0.3, about: 'Length of the corner brackets, as a share of the screen height.' },
    inset: { default: 0.03, min: 0, max: 0.08, about: 'How far the frame sits in from the screen\'s edge, as a share of the screen height (twice that in the effect\'s own units): 0 on the edge.' },
    roundness: { default: 0.12, min: 0, max: 0.4, about: 'Rounding of the frame\'s corners, in screen height shares of two: 0 square corners, 0.4 a soft pill.' },
  },
  variants: {
    crimson: {
      about: 'A hit-confirm in red: a hot red glow with a pale crest and dark-red depth.',
      colors: ['#ff3347', '#7a0a1c', '#ff8a5c', '#fff0e6'], params: { pulseStrength: 1.2, glowFalloff: 2.4 },
    },
    tight: {
      about: 'A tight broadcast frame: a hairline rim, long brackets and a glow that hugs the edge.',
      params: { glowFalloff: 3.6, depth: 0.1, rimWidth: 0.003, bracket: 0.26, inset: 0.05, roundness: 0 },
    },
    barrage: {
      about: 'A rapid exchange of shots: four quick pulses that hardly weaken, running deep.',
      params: { beats: 4, decay: 0.1, depth: 0.32, pulseStrength: 0.9 },
    },
    wash: {
      about: 'A slow wide wash of colour from the frame, one soft pulse and a broad breathing rim.',
      params: { beats: 1, decay: 0, depth: 0.42, glowFalloff: 0.8, rimWidth: 0.014, breath: 1 }, speed: 0.8,
    },
    bare: {
      about: 'Only the glow: no rim and no brackets.',
      parts: { rim: { off: true }, corners: { off: true } },
    },
    brass: {
      about: 'A slow pulsing brass border frame with a thick warm metallic rim and a soft golden edge glow.',
      colors: ['#e0a82e', '#854c0e', '#f2cc63', '#ffe599'],
      params: { beats: 1, decay: 0, rimWidth: 0.018, breath: 0.95, pulseStrength: 0.95, glowFalloff: 2.0, depth: 0.09, inset: 0.02, roundness: 0.05 },
      parts: { corners: { off: true } },
      speed: 0.5,
    },
    bump: {
      about: 'A camera bump: one hard jolt that flares at the frame and slams inward, with a thick rim and short brackets.',
      params: { beats: 1, decay: 0, pulseStrength: 1.5, depth: 0.4, glowFalloff: 1.4, rimWidth: 0.012, breath: 0.2, bracket: 0.08, roundness: 0.03 }, speed: 1.5,
    },
    indicatorFlash: {
      about: 'A blinking camera indicator flash: steady red-white flashes pulsing rhythmically around a crisp viewfinder frame and corner brackets.',
      colors: ['#ff2438', '#8f0014', '#ff5263', '#fff5f5'],
      params: { beats: 4, decay: 0, pulseStrength: 1.45, glowFalloff: 3.8, depth: 0.07, rimWidth: 0.005, breath: 0, bracket: 0.16, inset: 0.04, roundness: 0 },
      speed: 1.15,
    },
    ampCasing: {
      about: 'A soft amber glow along the edges of a warm amplifier casing: one slow gentle pulse on a thick rounded rim with no corner brackets.',
      colors: ['#aa6a30', '#4a2008', '#ffb964', '#ffe4b8'],
      params: { beats: 1, decay: 0, pulseStrength: 0.68, glowFalloff: 3.2, depth: 0.07, rimWidth: 0.018, breath: 0.6, inset: 0.02, roundness: 0.2 },
      parts: { corners: { off: true } },
      speed: 0.55,
    },
    amberBeat: {
      about: 'An amber vignette pulsing evenly to the beat: warm amber light swells in from the screen edges on two steady pulses behind a subtle breathing rim, with no corner brackets.',
      colors: ['#ffbf00', '#c25700', '#ffd45c', '#fff3cc'],
      params: { beats: 2, decay: 0, pulseStrength: 1.2, glowFalloff: 1.8, depth: 0.24, rimWidth: 0.009, breath: 0.35, inset: 0.02, roundness: 0.14 },
      parts: { corners: { off: true } },
    },
  },
  source: 'esports/pulse-edge',
  build(fx) {
    frame(fx, false);
  },
  reduced(fx) {
    frame(fx, true);
  },
});
