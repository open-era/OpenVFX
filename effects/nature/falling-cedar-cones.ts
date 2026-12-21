import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { cedarBough, cedarCone } from '../../shapes/falling-cedar-cones.ts';

const PI = Math.PI;

export default defineEffect({
  id: 'nature.falling-cedar-cones',
  title: 'Falling cedar cones bouncing',
  category: 'nature',
  use: 'Place at ground level beneath a cedar bough as its woody cones drop, bounce intact and rock to rest.',
  find: {
    en: ['falling cedar cones bouncing', 'cedar cones drop', 'woody cones bounce', 'cedar bough cones', 'cones falling and rebounding'],
    zh: ['雪松球果落下弹跳', '雪松果落地', '木质球果弹跳', '雪松枝', '球果掉落'],
  },
  events: ['land', 'hit.light'],
  timing: 'once',
  duration: 3,
  extent: 2,
  extentMax: 2.6,
  center: [0, 1.6],
  kind: 'debris',
  objects: ['bough'],
  params: {
    count: { default: 4, min: 1, max: 6, about: 'How many cones let go of the bough in turn.' },
    size: { default: 0.42, min: 0.3, max: 0.56, about: 'Half-length of each cone in units.' },
    height: { default: 1.45, min: 1, max: 1.9, about: 'Height of the bough above the ground the cones drop from.' },
    bounce: { default: 0.56, min: 0.28, max: 0.68, about: 'Fraction of falling speed each rebound returns.' },
    spread: { default: 1.25, min: 0.8, max: 1.45, about: 'Distance from the middle to the outer landing spots.' },
    stagger: { default: 0.38, min: 0.12, max: 0.55, about: 'Seconds separating the first and last cone letting go.' },
    needles: { default: 1.05, min: 0.7, max: 1.32, about: 'Half-width of the cedar bough and its needle sprays.' },
    dust: { default: 5, min: 0, max: 12, about: 'Dust puffs kicked up along the landing ground; 0 for none.' },
  },
  variants: {
    bare: {
      about: 'Cones bounce on bare ground with no bough overhead.',
      colors: ['#c98a4b', '#6b3d24', '#f6d28b'],
      parts: { bough: { off: true } },
      params: { count: 4, spread: 1.2, bounce: 0.6, height: 1.7 },
    },
    shower: {
      about: 'A quick shower of small cones drops from a wide bough.',
      colors: ['#e2a34d', '#7a4424', '#ffe08a'],
      params: { count: 6, size: 0.32, stagger: 0.16, spread: 1.15, bounce: 0.62, needles: 1.25, dust: 8 },
    },
    heavy: {
      about: 'Two large cones land hard with a short, heavy bounce and thick dust.',
      colors: ['#9c6a3f', '#4a2a1b', '#e8b06a'],
      params: { count: 2, size: 0.56, bounce: 0.3, height: 1.85, spread: 0.8, stagger: 0.5, needles: 0.85, dust: 12 },
    },
  },
  build(fx) {
    const { count, size, height, bounce, spread, stagger, needles, dust } = fx.p as Record<
      'count' | 'size' | 'height' | 'bounce' | 'spread' | 'stagger' | 'needles' | 'dust', number>;
    const D = fx.duration;
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const gg = fx.look.gravity;
    const wind = fx.look.wind;
    const N = Math.max(1, Math.round(count));
    const sizeBase = size * (N > 4 ? Math.sqrt(4 / N) : 1);
    const gravityTime = gg > 0 ? Math.min(1.25, Math.max(0.8, Math.sqrt(2 / (gg + 1)))) : 1;
    // Everything is settled before the fade, so the last cone never vanishes in mid-air.
    const fadeStart = D - 0.52;
    const fadeLen = 0.34;
    const fade = (t: number) => 1 - ease.smooth(clamp01((t - fadeStart) / fadeLen));
    const settleBy = D - 0.72;
    const parity = fx.rand.sign();
    const boughPhase = fx.rand.angle();
    // The bough hangs so the longest needle spray just brushes the top of a cone at release.
    const boughY = height + 2 * sizeBase + 0.04 + 0.44 * needles;

    const cones = Array.from({ length: N }, (_, i) => {
      const lane = N === 1 ? 0 : (2 * i) / (N - 1) - 1;
      const dirSign = ((i % 2 === 0 ? 1 : -1) * (parity >= 0 ? 1 : -1));
      const x0 = lane * spread + fx.rand.range(-0.08, 0.08) * spread;
      const s = sizeBase * fx.rand.range(0.86, 1.1);
      const rest = dirSign * (PI / 2 + fx.rand.range(-0.35, 0.42));
      const tumble = fx.rand.range(2.3, 3.5);
      const drop = height * fx.rand.range(0.9, 1);
      const e = Math.max(0.05, calm ? bounce * 0.42 : bounce);
      const start = 0.04 + (N === 1 ? 0 : (stagger * i) / (N - 1));
      const factor = 1 + 2 * (e + e * e + e * e * e);
      const tfBase = 0.62 * Math.sqrt(Math.max(0.05, drop) / 1.45) * gravityTime;
      const tf = Math.max(0.08, Math.min(tfBase, Math.max(0.12, (settleBy - start - 0.02) / factor)));
      const i1 = tf;
      const i2 = tf * (1 + 2 * e);
      const i3 = tf * (1 + 2 * e + 2 * e * e);
      const i4 = tf * factor;
      const impacts = [i1, i2, i3, i4] as const;
      const slideDir = fx.rand.sign();
      const slideAmt = (calm ? 0.03 : fx.rand.range(0.08, 0.2)) * sizeBase;

      const lift = (t: number) => {
        const r0 = t - start;
        if (r0 <= 0) return drop;
        if (gg > 0) {
          const q = r0 / tf;
          if (q < 1) return drop * (1 - q * q);
          let a = tf;
          let v = e;
          for (let b = 0; b < 3; b++) {
            const dur = 2 * tf * v;
            if (r0 < a + dur) {
              const ss = (r0 - a) / dur;
              return 4 * drop * v * v * ss * (1 - ss);
            }
            a += dur;
            v *= e;
          }
          return 0;
        }
        return drop * (gg === 0 ? 1 : 1 + (r0 / tf) ** 2);
      };

      const rot = (t: number) => {
        const r0 = t - start;
        if (r0 <= 0) return rest + dirSign * tumble;
        if (gg <= 0) {
          const q = clamp01(r0 / tf);
          return rest + dirSign * tumble * (1 - q) ** 1.5;
        }
        if (r0 < tf) {
          const q = clamp01(r0 / tf);
          return rest + dirSign * tumble * (1 - q) ** 1.5;
        }
        let a = tf;
        let v = e;
        for (let b = 0; b < 3; b++) {
          const dur = 2 * tf * v;
          if (r0 < a + dur) {
            const ss = (r0 - a) / dur;
            const amp = (calm ? 0.07 : 0.3) * v;
            return rest + dirSign * (b % 2 === 0 ? 1 : -1) * amp * Math.sin(PI * ss);
          }
          a += dur;
          v *= e;
        }
        const tau = r0 - i4;
        const ampS = (calm ? 0.1 : 0.46) * Math.max(0.35, e);
        return rest + dirSign * ampS * Math.exp(-4.2 * tau) * Math.sin(13 * tau);
      };

      const dip = (t: number) => {
        if (gg <= 0) return 0;
        let sum = 0;
        let w = 1;
        for (const it of impacts) {
          const dt = t - start - it;
          if (dt > 0 && dt < 0.4) sum += w * Math.exp(-16 * dt) * Math.sin(24 * dt);
          w *= e * e;
        }
        return Math.max(-0.1, Math.min(0.2, sum * (calm ? 0.35 : 1)));
      };

      const xAt = (t: number) => {
        const r0 = t - start;
        const windOff = 0.5 * wind * Math.min(Math.max(0, r0), tf) ** 2;
        const slideT = clamp01((t - start - tf) / Math.max(0.05, i4 - tf));
        return x0 + windOff + slideDir * slideAmt * ease.outCubic(slideT);
      };

      const state = (t: number) => {
        const f = fade(t);
        const grow = ease.outCubic(clamp01((t - start) / 0.13));
        const d = dip(t);
        const r = rot(t);
        const aw = s * 0.732 * f * grow * (1 + d);
        const ah = s * 1.087 * f * grow * (1 - d * 0.85);
        const dw = 0.6 * s * f * grow * (1 + d);
        const dl = s * f * grow * (1 - d * 0.85);
        const dy = dw * Math.abs(Math.sin(r)) + dl * Math.abs(Math.cos(r));
        return { x: xAt(t), y: lift(t) + dy + 0.008, aw, ah, r };
      };

      const shadow = (t: number) => {
        const appear = ease.smooth(clamp01((t - start) / 0.14));
        const near = 1 - 0.5 * clamp01(lift(t) / Math.max(0.05, drop));
        return appear * near * fade(t);
      };

      const firstImpact = start + i1;
      return { x0, s, e, start, i1, i2, firstImpact, state, shadow };
    });

    for (const c of cones) {
      fx.shape(disc, {
        name: 'shadows', space: 'ground',
        pos: u => [c.state(u * D).x * k, 0],
        size: [u => 1.08 * c.s * k * c.shadow(u * D), u => 0.26 * c.s * k * c.shadow(u * D)],
        color: 'dark', color2: 'dark', glow: 0,
        alpha: fx.look.solid > 0 ? 1 : 0.42,
        p: { radius: 0.92, hole: -0.1, bloom: 0 },
      });
    }

    fx.shape(cedarBough, {
      name: 'bough', color: 'primary', color2: 'secondary', color3: 'accent',
      pos: () => [0, boughY * k],
      size: [u => needles * k * fade(u * D), u => needles * 0.55 * k * fade(u * D)],
      rot: u => {
        const t = u * D;
        let jiggle = 0.018 * Math.sin(t * 2.4 + boughPhase);
        for (const c of cones) {
          const dt = t - c.start;
          if (dt > 0 && dt < 1.2) jiggle += (c.x0 / Math.max(0.3, spread)) * 0.03 * Math.exp(-5 * dt) * Math.sin(15 * dt);
        }
        return jiggle;
      },
      p: { light: 1 },
    });

    for (const c of cones) {
      fx.shape(cedarCone, {
        name: 'cones', color: 'primary', color2: 'secondary', color3: 'accent',
        pos: u => { const st = c.state(u * D); return [st.x * k, st.y * k]; },
        size: [u => c.state(u * D).aw * k, u => c.state(u * D).ah * k],
        rot: u => c.state(u * D).r,
        p: { sheen: 1 },
      });
    }

    const firsts = cones.map(c => c.firstImpact);
    const earliest = Math.min(...firsts);
    const latest = Math.max(...firsts);
    if (gg > 0 && dust > 0) {
      const scale = Math.max(0.7, sizeBase / 0.44);
      fx.sprites({
        name: 'dust', at: earliest, sprite: 'puff',
        count: Math.max(1, Math.round(dust * N * fx.intensity)),
        emit: Math.max(0, latest - earliest) + 0.05,
        from: { shape: 'line', from: [-spread * k, 0.04 * k], to: [spread * k, 0.04 * k] },
        dir: PI / 2, spread: 2.3, speed: [0.9 * scale, 2.6 * scale],
        drag: 2.2, gravity: 3.2, life: [0.22, 0.36],
        size: [0.055 * scale, 0.115 * scale], rot: [0, 6.28], spin: [-1.6, 1.6],
        sizeOver: keys([0, 0.28], [0.24, 1], [0.56, 1.03], [1, 0]),
        alphaOver: u => 0.9 * (1 - u * u),
        color: ['core', 'primary', 'secondary'], glow: 0.1,
      });
    }

    for (const c of cones) {
      const a0 = c.start + c.i1;
      if (a0 < D - 0.08) fx.sound('hit', { at: a0, volume: 0.2, pitch: 1.05 + 0.35 * (c.s / sizeBase - 0.92) });
      const a1 = c.start + c.i2;
      if (a1 < D - 0.1 && bounce > 0.3) fx.sound('click', { at: a1, volume: 0.09 * c.e, pitch: 1.2 + 0.3 * (c.s / sizeBase - 0.92) });
    }
    fx.feel({ at: earliest, shake: 0.08 });
  },
});
