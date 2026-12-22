import { defineEffect, ease, fall } from '../../core/index.ts';

const unit = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => unit(x) ** 2 * (3 - 2 * unit(x));

export default defineEffect({
  id: 'trail.broken-cobweb',
  title: 'Broken cobweb glowing trail',
  category: 'trail',
  use: 'Play at the centre of a web when a dash rips through it, pointing along the escape direction.',
  find: {
    en: ['broken cobweb glowing trail', 'torn spider web', 'glowing silk wake', 'snap web strands', 'tear through cobweb'],
    zh: ['破裂蛛网发光拖尾', '撕破蜘蛛网', '蛛丝断裂', '发光蛛丝轨迹'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1, elemental: true,
  extent: 2.56, extentMax: 3.7, center: [0.65, 0],
  kind: 'cord', objects: [],
  params: {
    radius: { default: 1.48, min: 1, max: 1.95, about: 'Reach of the web anchors from the torn centre.' },
    rings: { default: 4, min: 3, max: 5, about: 'Number of scalloped rows of silk between spokes.' },
    silk: { default: 0.074, min: 0.05, max: 0.092, about: 'Thickness of the web threads in units.' },
    gap: { default: 1.23, min: 0.8, max: 2, about: 'Angle in radians of the wedge ripped out of the web.' },
    reach: { default: 2.84, min: 1.85, max: 3.8, about: 'Distance the glowing knot pulls away from the web.' },
    curl: { default: 0.34, min: 0.12, max: 0.62, about: 'Height of the sweeping bend in the loose silk.' },
    travel: { default: 0.5, min: 0.34, max: 0.66, about: 'Seconds the knot takes to draw out its tail.' },
    width: { default: 0.13, min: 0.075, max: 0.2, about: 'Width of the luminous bundle of torn threads.' },
  },
  variants: {
    frost: { about: 'A dense frost web leaves a thin, nearly straight ice thread.', colors: ['#71dfff', '#5072cc', '#c2faff'], params: { rings: 5, curl: 0.12, width: 0.085, gap: 0.84 } },
    venom: { about: 'A broad venom streak curls out of a ragged three-row web.', colors: ['#98ec3d', '#387e59', '#e1ff69'], params: { rings: 3, gap: 1.94, width: 0.19, curl: 0.6 } },
    quickSnap: { about: 'A tight little web snaps apart quickly for a short dash.', speed: 1.35, params: { radius: 1.05, travel: 0.35, reach: 2, silk: 0.056 } },
    frostCrack: { about: 'A frosted cobweb splits wide apart at speed, fraying its icy threads along a stiff trail.', colors: ['#9ef4ff', '#3a5fd0', '#eaffff'], speed: 1.15, params: { rings: 4, curl: 0.13, width: 0.1, gap: 1.96, travel: 0.34, radius: 1.45, silk: 0.088 } },
  },
  build(fx) {
    const { radius, rings, silk, gap, reach, curl, travel, width } = fx.p as Record<
      'radius' | 'rings' | 'silk' | 'gap' | 'reach' | 'curl' | 'travel' | 'width', number>;
    const weight = Math.sqrt(fx.intensity);
    const rows = Math.round(rings);
    const phase = fx.rand.range(-0.16, 0.16);
    const bend = fx.rand.range(0.85, 1.15) * curl;
    const spans = 8;
    const anchors: [number, number][] = [];
    const thread = silk * weight * (1 + 0.15 * fx.look.solid);
    const tear = (u: number) => ease.outCubic(unit((0.92 * u - 0.08) / travel));
    const fray = (u: number) => smooth((u - 0.47) / 0.39);
    const appear = (u: number) => smooth(u / 0.09) * (1 - smooth((u - 0.51) / 0.35));

    // The open sector faces the escape. Both lips kick back as the centre comes loose.
    for (let i = 0; i <= spans; i++) {
      const a = phase + gap / 2 + (Math.PI * 2 - gap) * i / spans + fx.rand.range(-0.075, 0.075);
      const r = radius * fx.rand.range(0.88, 1.08);
      const x = r * Math.cos(a), y = r * Math.sin(a);
      anchors.push([x, y]);
      fx.ribbon({
        name: 'spokes', dur: 0.92, segments: 4, color: ['accent', 'primary', 'secondary'], glow: 0.55,
        width: u => thread * 1.25 * appear(u), taper: s => 1.16 - 0.86 * s,
        tail: u => 0.14 * tear(u) + 0.86 * fray(u),
        path: (s, u) => [x * s + 0.12 * radius * tear(u) * (1 - s), y * s],
      });
    }
    // Each curved row shares its knots with the spokes; the ends retreat first.
    for (let j = 1; j <= rows; j++) {
      const f = j / (rows + 0.55);
      const slack = fx.rand.range(0.11, 0.21);
      fx.ribbon({
        name: 'lace', dur: 0.92, segments: spans * 6,
        color: j % 2 ? 'primary' : 'accent', glow: 0.45,
        width: u => thread * appear(u) * (0.74 + 0.35 * f),
        tail: u => (1 - f) * 0.08 * tear(u) + 0.42 * fray(u),
        head: u => 1 - f * 0.08 * tear(u) - 0.42 * fray(u),
        path: (s, u) => {
          const i = Math.min(spans - 1, Math.floor(s * spans));
          const t = s * spans - i;
          const [ax, ay] = anchors[i]!;
          const [bx, by] = anchors[i + 1]!;
          const k = f * (1 - slack * 4 * t * (1 - t));
          return [(ax + (bx - ax) * t) * k + 0.12 * radius * tear(u) * (1 - k), (ay + (by - ay) * t) * k];
        },
      });
    }

    const wave = (s: number) => bend * Math.sin(s * 5.6) + phase * s;
    const head = (u: number) => 1 - (1 - unit((0.92 * u - 0.08) / travel)) ** 2;
    const tail = (u: number) => smooth((u - 0.23) / 0.69);
    const draw = (u: number) => smooth((u - 0.06) / 0.11) * (1 - smooth((u - 0.53) / 0.39));
    for (const side of [-1, 1]) {
      const [x, y] = anchors[side === 1 ? 0 : spans]!;
      fx.ribbon({
        name: 'fringe', dur: 0.92, color: ['primary', 'accent', 'core'], glow: 0.7,
        width: u => thread * 1.5 * draw(u), taper: s => 1 - 0.82 * s,
        tail: u => 0.86 * fray(u),
        path: (s, u) => {
          const h = head(u);
          const q = s * h * 0.87;
          const anchor = 0.78 * (1 - s) ** 2;
          const loose = Math.sin(Math.PI * s) * (0.25 + 0.22 * h);
          return [x * anchor + reach * q + 0.12 * radius * tear(u) * (1 - s) * 0.22,
            y * anchor + wave(q) + side * (loose + 0.08 * Math.sin(8 * s) * s)];
        },
      });
    }
    for (const band of [0, 1, 2]) {
      fx.ribbon({
        name: 'wake', dur: 0.92, segments: 34, head, tail,
        color: band === 0 ? 'secondary' : band === 1 ? 'primary' : ['accent', 'core'],
        glow: band === 0 ? 0.5 : 0.95,
        width: u => weight * width * (band === 0 ? 1.65 : band === 1 ? 1 : 0.4) * draw(u),
        taper: s => 0.12 + 0.88 * Math.sqrt(s),
        path: s => [reach * s, wave(s)],
      });
    }
    for (const vertical of [false, true]) {
      fx.ribbon({
        name: 'knot', dur: 0.92, segments: 8, color: ['accent', 'core', 'accent'], glow: 1,
        width: u => width * weight * draw(u) * (vertical ? 1.32 : 2.05),
        taper: s => (1 - Math.abs(2 * s - 1)) ** 1.55,
        path: (s, u) => {
          const h = head(u), d = width * (2 * s - 1) * draw(u);
          return [reach * h + (vertical ? 0 : 2.6 * d), wave(h) + (vertical ? 2 * d : 0)];
        },
      });
    }
    fx.sprites({
      name: 'flecks', at: 0.12, count: 7 * fx.intensity, sprite: 'spark', life: [0.18, 0.42],
      from: { shape: 'disc', r: 0.26 * radius }, speed: [1.2, 3.1], drag: 3, gravity: 1.6,
      size: [0.045, 0.082], aspect: [1.2, 2.7], sizeOver: fall(1), color: ['core', 'accent', 'secondary'], glow: 0.9,
    });
    fx.sound('hit', { at: 0.08, volume: 0.28 });
    fx.feel({ shake: 0.035 });
  },
});
