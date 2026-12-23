import { bump, clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { sprigHalo, wireBendGleam, woodPegBench } from '../../shapes/ambient-paper-watermark-wire.ts';

type Params =
  | 'bendTightness'
  | 'wireGleam'
  | 'sprigSize'
  | 'wireThickness'
  | 'bendSpeed'
  | 'pegSize'
  | 'tinSparks';

const DURATION = 1.55;

/** Continuous three-leaf watermark wire path from stem base -> left leaf -> crown leaf -> right leaf -> tail. */
function sprigPoint(s: number, scale: number, tight: number, curlProg: number): Vec2 {
  const tn = clamp01((tight - 0.45) / 1.3);
  const leafLen = lerp(0.66, 0.74, tn) * scale;
  const leafW = lerp(0.32, 0.18, tn) * scale;
  const knotY = -0.14 * scale;

  // Segment 1 (0..0.14): straight wire stem threading upward between the twin guide pegs to the central knot.
  if (s < 0.14) {
    const t = s / 0.14;
    return [0, lerp(-0.66 * scale, knotY, t)];
  }
  // Helper for one teardrop botanical leaf loop wrapping tightly around its turned wooden peg.
  const leafLoop = (t: number, ang: number, len: number, width: number, active: number): Vec2 => {
    const a = t * Math.PI * 2;
    const bend = 0.68 + 0.32 * active;
    const along = Math.sin(t * Math.PI) * len * bend;
    const across = Math.sin(a) * Math.sin(t * Math.PI) * width * bend;
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    return [along * c - across * sn, knotY + along * sn + across * c];
  };

  // Segment 2 (0.14..0.42): left botanical leaf curling around the left wooden peg.
  if (s < 0.42) {
    const t = (s - 0.14) / 0.28;
    return leafLoop(t, Math.PI * 0.78, leafLen * 0.94, leafW, clamp01((curlProg - 0.14) / 0.28));
  }
  // Segment 3 (0.42..0.70): tall central crown leaf arching over the top wooden peg.
  if (s < 0.70) {
    const t = (s - 0.42) / 0.28;
    return leafLoop(t, Math.PI * 0.50, leafLen * 1.12, leafW * 1.04, clamp01((curlProg - 0.42) / 0.28));
  }
  // Segment 4 (0.70..0.96): right botanical leaf curling around the right wooden peg.
  if (s < 0.96) {
    const t = (s - 0.70) / 0.26;
    return leafLoop(t, Math.PI * 0.22, leafLen * 0.94, leafW, clamp01((curlProg - 0.70) / 0.26));
  }
  // Segment 5 (0.96..1.00): short wire twist tail tucked beneath the central knot peg.
  const t = (s - 0.96) / 0.04;
  return [t * 0.09 * scale, knotY - t * 0.14 * scale];
}

function compose(fx: Fx<Params>, reduced: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light' ? 1 : 0;
  const k = Math.sqrt(fx.intensity);

  const tight = fx.p.bendTightness;
  const gleam = fx.p.wireGleam;
  const size = fx.p.sprigSize * k;
  const gauge = fx.p.wireThickness;
  const speed = fx.p.bendSpeed;
  const pegScale = fx.p.pegSize;

  // Timing inside 1.55 s:
  // 0.00..0.10: wooden peg bench opens briskly
  // 0.08..bendEnd: thin tinned wire curls around pegs leaf-by-leaf, each bend landing with a sharp metallic shine
  // bendEnd..1.14: finished three-leaf sprig holds its rigid shape while the backlit watermark light dims gently
  // 1.14..1.34: clean cohesive retract/fade to zero so every theme (including 12fps pixel) ends spotless well before 1.55 s
  const activeDur = 1.34;
  const bendStart = 0.08;
  const bendDur = Math.max(0.42, Math.min(0.88, 0.68 / speed));
  const bendEnd = Math.min(0.98, bendStart + bendDur);
  const uToT = (u: number): number => u * activeDur;

  const openEnv = (u: number): number => {
    const t = uToT(u);
    if (t < 0.10) return ease.outCubic(t / 0.10);
    if (t > 1.14) return Math.max(0, 1 - ease.in((t - 1.14) / (activeDur - 1.14)));
    return 1;
  };
  const bendProg = (t: number): number => {
    const raw = clamp01((t - bendStart) / Math.max(0.1, bendEnd - bendStart));
    return reduced ? raw : ease.inOut(raw);
  };
  const dimPhase = (u: number): number => {
    const t = uToT(u);
    if (t < bendEnd) return 0.35 + 0.65 * clamp01((t - bendStart) / Math.max(0.1, bendEnd - bendStart));
    const holdT = clamp01((t - bendEnd) / Math.max(0.14, 1.14 - bendEnd));
    return 1 - 0.74 * ease.out(holdT);
  };

  const hot: Role = lightBg > 0.5 ? 'accent' : 'core';
  const benchQuad = size * 1.22;

  // 1. Tapered artisan hardwood peg jig bench with subtle woodgrain, brass inlay rim, and six turned pegs.
  fx.shape(woodPegBench, {
    name: 'pegBench',
    space: 'ground',
    at: 0,
    dur: activeDur,
    size: benchQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : fade(0.06, 0.16),
    glow: 0,
    p: {
      open: openEnv,
      pegR: 0.072 * pegScale,
      tight,
      progress: (u) => bendProg(uToT(u)),
      gleam,
      dim: dimPhase,
      lightBg,
    },
  });

  // 2. Backlit three-leaf watermark radiance glowing beneath the tinned wire on the bench, dimming as the lamp fades.
  fx.shape(sprigHalo, {
    name: 'wireGlow',
    space: 'ground',
    at: 0,
    dur: activeDur,
    size: benchQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : fade(0.08, 0.22),
    glow: flat ? 0 : 0.72,
    p: {
      open: openEnv,
      tight,
      gleam,
      glowPhase: dimPhase,
      progress: (u) => bendProg(uToT(u)),
      pegR: 0.072 * pegScale,
    },
  });

  // 3. Continuous thin tinned wire curling around the turned wooden pegs into a three-leaf watermark sprig.
  const wireW = (0.056 + 0.040 * gauge) * k * (flat ? 1.24 : 1);
  fx.ribbon({
    name: 'sprigWire',
    space: 'ground',
    at: bendStart,
    dur: activeDur - bendStart,
    segments: 48,
    path: (s, u) => {
      const t = bendStart + u * (activeDur - bendStart);
      const env = openEnv(t / activeDur);
      return sprigPoint(s, size * (0.24 + 0.76 * env), tight, bendProg(t));
    },
    head: (u) => {
      const t = bendStart + u * (activeDur - bendStart);
      return bendProg(t);
    },
    tail: 0,
    width: (u) => {
      const t = bendStart + u * (activeDur - bendStart);
      if (t > 1.14) return wireW * Math.max(0, 1 - ease.in((t - 1.14) / (activeDur - 1.14)));
      return wireW;
    },
    taper: (s) => 0.86 + 0.14 * Math.sin(s * Math.PI),
    color: [hot, 'primary', 'accent'],
    alpha: flat ? keys([0, 1], [0.96, 1], [0.99, 0]) : keys([0, 0.96], [0.62, 1], [0.86, 0.72], [1, 0]),
    glow: flat ? 0 : 0.76,
  });

  // 4. Three timed sharp metallic star gleams landing right as each leaf bend seats around its wooden peg.
  const bendAnchors: readonly (readonly [number, number])[] = [
    [0.28, 0.28], // left leaf apex
    [0.56, 0.56], // crown leaf apex
    [0.83, 0.83], // right leaf apex
  ];
  const gleamQuad = (0.30 + 0.12 * gleam) * size;
  for (let i = 0; i < bendAnchors.length; i += 1) {
    const entry = bendAnchors[i]!;
    const sAt = entry[0];
    const pAt = entry[1];
    const landAt = bendStart + pAt * (bendEnd - bendStart);
    const pos = sprigPoint(sAt, size, tight, 1);
    const gDur = Math.min(0.36, Math.max(0.22, activeDur - landAt));

    fx.shape(wireBendGleam, {
      name: 'bendGleams',
      space: 'ground',
      at: landAt,
      dur: gDur,
      pos,
      size: gleamQuad,
      color: 'accent',
      color2: hot,
      alpha: flat ? 1 : fade(0.08, 0.44),
      glow: flat ? 0 : 0.90,
      p: {
        open: (u) => bump(0.28)(u),
        gleam,
        ringR: (u) => lerp(0.14, 0.58, ease.outCubic(u)),
        lightBg,
      },
    });
  }

  // 5. Tiny metallic tin sparks snapping lightly off each seated wire bend (real downward gravity).
  const totalSparks = Math.round(fx.p.tinSparks * fx.intensity * (reduced ? 0.45 : 1));
  if (totalSparks > 0) {
    const sparkSize = pixel ? [0.056 * k, 0.088 * k] as const : [0.048 * k, 0.084 * k] as const;
    const perBend = Math.max(2, Math.round(totalSparks / 3));

    for (let i = 0; i < bendAnchors.length; i += 1) {
      const entry = bendAnchors[i]!;
      const landAt = bendStart + entry[1] * (bendEnd - bendStart);
      const pos = sprigPoint(entry[0], size, tight, 1);
      const maxLife = Math.max(0.18, Math.min(0.34, 1.42 - landAt));

      fx.sprites({
        name: 'tinFlecks',
        at: landAt,
        count: perBend,
        sprite: 'spark',
        life: [maxLife * 0.6, maxLife],
        from: { shape: 'disc', r: 0.08 * size, at: pos },
        dir: Math.PI / 2,
        spread: reduced ? 0.8 : 2.2,
        speed: reduced ? [0.5 * k, 1.0 * k] : [0.9 * k, 2.0 * k],
        gravity: 4.8,
        drag: 2.4,
        size: sparkSize,
        aspect: pixel ? 1 : [1.4, 2.4],
        sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.72, 0.55], [0.721, 0]) : bump(0.24),
        color: [hot, 'accent', 'primary'],
        alphaOver: flat ? fade(0, 0) : fade(0.06, 0.4),
        glow: flat ? 0.1 : 0.92,
      });
    }
  }

  // Subtle workshop lamp light brightening as the finished sprig gleams, then dimming cleanly.
  fx.light({
    name: 'wireGlow',
    at: bendStart,
    dur: activeDur - bendStart,
    color: 'primary',
    intensity: (u) => (0.55 + 0.45 * gleam) * dimPhase(u),
    radius: size * 2.0,
  });

  // Delicate artisanal audio: wire curl sweep and three rising metallic gleam ticks.
  fx.sound('sweep', { at: bendStart, volume: 0.3, pitch: 1.25 + 0.15 * speed });
  for (let i = 0; i < bendAnchors.length; i += 1) {
    const landAt = bendStart + bendAnchors[i]![1] * (bendEnd - bendStart);
    fx.sound('sparkle', { at: landAt, volume: 0.34, pitch: 1.1 + i * 0.18 });
  }
  fx.sound('pop', { at: bendEnd, volume: 0.32, pitch: 1.45 });
}

export default defineEffect({
  id: 'ambient.paper-watermark-wire',
  title: 'Paper watermark wire',
  category: 'ambient',
  kind: 'trace',
  objects: ['pegBench', 'sprigWire'],
  use: 'A thin tinned wire curls around turned wooden pegs into a three-leaf watermark sprig, flashing at each bend before holding its shape as the light dims. Play for crafting completions, seal forging, botanical marks or workshop beats.',
  find: {
    en: ['watermark wire', 'wire bending', 'three leaf sprig', 'papermaking', 'wooden pegs', 'tinned wire', 'craft seal', 'wire motif'],
    zh: ['水印铜丝', '折丝工艺', '三叶枝', '造纸模具', '木钉板', '金属光泽'],
  },
  events: ['ui.confirm', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.65,
  source: 'paper-watermark-wire/tinned-sprig-wire-bend',
  params: {
    bendTightness: { default: 1, min: 0.45, max: 1.75, about: 'How tightly the tinned wire curls into narrow pinched leaves: 0.45 broad open loops, 1.75 tight botanical sprigs.' },
    wireGleam: { default: 1, min: 0.25, max: 2.2, about: 'Strength and size of the metallic shine landing at each bend and the watermark glow.' },
    sprigSize: { default: 1.15, min: 0.7, max: 1.65, about: 'Overall scale of the three-leaf wire sprig and wooden peg jig, in units.' },
    wireThickness: { default: 1, min: 0.5, max: 2, about: 'Gauge thickness of the tinned watermark wire.' },
    bendSpeed: { default: 1, min: 0.55, max: 1.85, about: 'How briskly the wire curls through all three leaves before holding its finished shape.' },
    pegSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the turned wooden bending pegs on the jig bench.' },
    tinSparks: { default: 16, min: 0, max: 32, about: 'Tiny metallic glints snapping off the wire as each bend seats; 0 for none.' },
  },
  variants: {
    silverTinned: {
      about: 'Cool bright silver-blue tinned wire curling briskly on dark slate pegs with sharp specular shines.',
      colors: ['#d6f0ff', '#4b5563', '#7dd3fc'],
      params: { wireGleam: 1.65, bendSpeed: 1.4, bendTightness: 1.25 },
    },
    brassGuild: {
      about: 'Heavy warm gold-brass wire bending tightly into an ornate guild seal with abundant metallic glints.',
      colors: ['#ffd166', '#7c4a1d', '#fff3a1'],
      params: { wireThickness: 1.65, bendTightness: 1.5, wireGleam: 1.8, tinSparks: 28 },
    },
    copperCoil: {
      about: 'Open, wide copper-rose loops curling slowly over chunky cedar pegs with gentle shimmer.',
      colors: ['#fb7185', '#7f1d1d', '#fde047'],
      params: { bendTightness: 0.55, pegSize: 1.5, bendSpeed: 0.7, sprigSize: 1.4 },
    },
    hairlineMark: {
      about: 'A delicate minimal watermark sprig formed from fine wire on small pegs with no metal sparks.',
      scale: 0.82,
      params: { wireThickness: 0.6, tinSparks: 0, pegSize: 0.65, wireGleam: 0.75 },
      parts: { tinFlecks: { off: true } },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
