import { defineEffect, ease } from '../../core/index.ts';
import { pleatedTube } from '../../shapes/pleated-tube.ts';

const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

export default defineEffect({
  id: 'ambient.pleated-tube-pinch',
  title: 'Pleated tube pinching shut',
  category: 'ambient',
  use: 'Place across a hose at the shutoff point when a valve squeezes its corrugated walls together.',
  find: {
    en: ['pleated tube pinching shut', 'corrugated hose squeeze', 'pinch valve closing', 'bellows collapsing inward', 'ribbed pipe constriction'],
    zh: ['褶皱管夹闭', '波纹软管收紧', '夹管阀关闭', '风箱管挤压变形'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.5, extent: 2.15, extentMax: 2.7,
  kind: 'deform', objects: ['cuffs'],
  params: {
    span: { default: 2, min: 1.45, max: 2.55, about: 'Half length of the sleeve including its two cuffs.' },
    radius: { default: 0.78, min: 0.52, max: 1.05, about: 'Outside radius of the open tube at a fold crest.' },
    ribs: { default: 12, min: 6, max: 18, about: 'Number of raised pleats between the cuffs.' },
    depth: { default: 0.22, min: 0.1, max: 0.36, about: 'Fraction of the wall radius tucked into each fold.' },
    throat: { default: 0.48, min: 0.3, max: 0.64, about: 'Reach of the pinch along each side as a fraction of the span.' },
    squeeze: { default: 0.95, min: 0.62, max: 0.97, about: 'Fraction of the open diameter pressed flat at the seal.' },
    closing: { default: 0.38, min: 0.23, max: 0.52, about: 'Share of the play spent squeezing the tube closed.' },
    rim: { default: 0.13, min: 0.08, max: 0.2, about: 'Length of each rolled cuff relative to the span.' },
  },
  variants: {
    bellows: { about: 'A squat bellows buckles slowly into deep, widely spaced folds.', params: { span: 1.52, radius: 1, depth: 0.35, ribs: 7, closing: 0.51 } },
    crimp: { about: 'A narrow crimp snaps a long fine-ribbed line shut.', params: { span: 2.45, radius: 0.55, throat: 0.31, closing: 0.24, ribs: 17 } },
    throttle: { about: 'Thick collars frame a broad partial squeeze that leaves the passage open.', params: { squeeze: 0.63, throat: 0.63, rim: 0.2, depth: 0.12, ribs: 9 } },
  },
  build(fx) {
    const { span, radius, ribs, depth, throat, squeeze, closing, rim } = fx.p as Record<
      'span' | 'radius' | 'ribs' | 'depth' | 'throat' | 'squeeze' | 'closing' | 'rim', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const center = (fx.rand.next() - 0.5) * 0.13;
    const tilt = (fx.rand.next() - 0.5) * 0.12;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const seal = 0.16 + closing;
    const pinch = (u: number) => squeeze * smooth((u - 0.16) / closing);
    const bulge = (u: number) => calm ? 0 : 0.12 * smooth((u - 0.18) / closing) * (1 - smooth((u - seal) / 0.18));
    const scale = (u: number) => k * (1 - smooth((u - 0.76) / 0.22));
    const length = (u: number) => span * 1.12 * scale(u) * (1 - 0.35 * bulge(u));
    const height = (u: number) => radius / 0.77 * scale(u);
    const halfZ = (u: number) => radius * (0.28 - 0.1 * pinch(u)) * scale(u);
    const localR = (xNorm: number, u: number) => {
      const t = Math.abs(xNorm - center) / throat;
      const sq = 1 - smooth((t - 0.035) / 0.965);
      const sh = 1 - smooth(Math.abs(t - 0.86) / 0.5);
      return 0.77 * (1 - 0.91 * pinch(u) * sq + bulge(u) * sh);
    };
    const tubeAt = (xNorm: number, rY: number, rZ: number, a: number, u: number): [number, number, number] => {
      const lx = (xNorm / 1.12) * length(u);
      const ly = rY * Math.sin(a);
      return [lx * ct - ly * st, lx * st + ly * ct, rZ * Math.cos(a)];
    };
    const p = { ribs: Math.round(ribs), depth, throat, pinch, center, bulge, rim };
    const spec = (zScale: number) => ({
      facing: 'upright' as const,
      pos: (u: number): [number, number, number] => [0, 0, zScale * halfZ(u)],
      dur: fx.duration, size: [length, height] as const, rot: tilt, glow: 0,
    });
    const ribDur = fx.duration * 0.95;
    const edge = 0.905 - rim;
    const ribCount = Math.round(ribs);
    const crestNorms = [0, 0.25, 0.5, 0.75, 1].map(t => {
      const idx = Math.round(t * (ribCount - 1));
      return ((2 * idx + 1) / ribCount - 1) * edge;
    });
    const crestAt = (baseX: number, a: number, u: number): [number, number, number] => {
      const sa = Math.sin(a);
      const rNorm = localR(baseX, u);
      const bow = 0.068 * rNorm * (1 - smooth(Math.abs(sa) / Math.max(0.05, 1 - depth)));
      const xN = baseX + bow;
      const w = Math.max(0.016, 0.052 * radius * scale(u));
      const rY = Math.max(0.012 * scale(u), rNorm * height(u) - w * 0.5);
      const rZ = Math.max(0.045 * scale(u), rY * 0.42);
      return tubeAt(xN, rY, rZ, a, u);
    };
    fx.shape(pleatedTube, { ...spec(0.75), name: 'wall', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(pleatedTube, { ...spec(-0.75), name: 'wall', alpha: flat ? 1 : 0.75, color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(pleatedTube, { ...spec(0.84), name: 'pleats', color: 'accent', color2: 'primary', color3: 'core', p: { ...p, layer: 1 } });
    fx.shape(pleatedTube, { ...spec(-0.84), name: 'pleats', alpha: flat ? 1 : 0.7, color: 'primary', color2: 'accent', color3: 'core', p: { ...p, layer: 1 } });
    // Five 3D pleat hoop ribbons aligned to fold crests around the pinching bore.
    for (const baseX of crestNorms) {
      fx.ribbon({
        name: 'pleats', dur: ribDur, segments: 23, head: 1, tail: 0, taper: () => 1,
        path: (s, u) => crestAt(baseX, s * Math.PI * 2, u * 0.95),
        width: u => Math.max(0.016, 0.052 * radius * scale(u * 0.95)),
        alpha: u => flat ? (scale(u * 0.95) > 0.04 ? 1 : 0) : 0.62 * Math.min(1, scale(u * 0.95) * 4),
        color: ['secondary', 'accent', 'core', 'accent', 'secondary'], glow: 0,
      });
    }
    fx.shape(pleatedTube, { ...spec(0.68), name: 'cuffs', color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, layer: 2 } });
    fx.shape(pleatedTube, { ...spec(-0.68), name: 'cuffs', alpha: flat ? 1 : 0.72, color: 'secondary', color2: 'primary', color3: 'core', p: { ...p, layer: 2 } });
    // Two 3D rolled collar hoops closing the open ends around the depth of the hose.
    for (const xNorm of [-0.89, 0.89]) {
      fx.ribbon({
        name: 'cuffs', dur: ribDur, segments: 23, head: 1, tail: 0, taper: () => 1,
        path: (s, u) => {
          const gu = u * 0.95;
          const a = s * Math.PI * 2;
          const w = Math.max(0.018, 0.062 * radius * scale(gu));
          const rY = Math.max(0.02 * scale(gu), 0.82 * height(gu) - w * 0.5);
          return tubeAt(xNorm, rY, rY * 0.34, a, gu);
        },
        width: u => Math.max(0.018, 0.062 * radius * scale(u * 0.95)),
        alpha: u => flat ? (scale(u * 0.95) > 0.04 ? 1 : 0) : 0.7 * Math.min(1, scale(u * 0.95) * 4),
        color: ['secondary', 'primary', 'core', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.sound('hit', { at: seal * fx.duration, volume: 0.32 });
    fx.signal('closed', seal * fx.duration);
  },
});
