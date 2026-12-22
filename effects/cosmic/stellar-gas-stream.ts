import { defineEffect, keys, TAU } from '../../core/index.ts';
import { transferStar } from '../../shapes/stellar-gas-stream.ts';

type Param = 'span' | 'donor' | 'companion' | 'curl' | 'sag' | 'width' | 'threads' | 'speed' | 'rays';

export default defineEffect({
  id: 'cosmic.stellar-gas-stream',
  title: 'Curling gas stream between stars',
  category: 'cosmic',
  use: 'Place midway across a binary system to show plasma spilling from a large star into a spiral around its companion.',
  find: {
    en: ['curling gas stream between stars', 'binary star mass transfer', 'stellar gas bridge', 'accretion spiral', 'Roche lobe overflow', 'one star feeding another'],
    zh: ['双星之间卷曲的气流', '双星物质转移', '恒星气体桥', '螺旋吸积流', '洛希瓣溢出', '恒星吸取伴星物质'],
  },
  kind: 'vortex', objects: ['donorStar', 'companionStar'],
  events: ['charge.gather'], elemental: true,
  timing: 'loop', duration: 4, release: 0.7, extent: 3.25, extentMax: 4.05,
  params: {
    span: { default: 1.68, min: 1.42, max: 2.12, about: 'Horizontal distance from the centre to either star.' },
    donor: { default: 0.72, min: 0.48, max: 0.91, about: 'Radius of the star losing its atmosphere.' },
    companion: { default: 0.33, min: 0.21, max: 0.44, about: 'Radius of the star collecting the gas.' },
    curl: { default: 1.02, min: 0.78, max: 1.32, about: 'Outer radius of the spiral around the receiving star.' },
    sag: { default: 0.93, min: 0.38, max: 1.45, about: 'Depth of the bend as gas leaves the donor.' },
    width: { default: 0.37, min: 0.23, max: 0.54, about: 'Thickness of the gas before it spirals inward.' },
    threads: { default: 4, min: 2, max: 6, about: 'Number of luminous strands twisting through the flow.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole passages of a hot knot through the stream per loop.' },
    rays: { default: 0.81, min: 0.34, max: 1, about: 'Reach of the stellar flares and diffraction spikes.' },
  },
  variants: {
    redGiant: { about: 'A swollen red giant sheds a thick golden wake into a tight binary.', colors: ['#ff773e', '#a12b57', '#ffda68'], params: { donor: 0.91, span: 1.48, width: 0.53, speed: 1 } },
    blueDwarf: { about: 'A compact blue pair exchanges a fine fast stream across a wide gap.', colors: ['#56dcff', '#334dd4', '#b7a4ff'], params: { donor: 0.49, companion: 0.23, span: 2.1, speed: 4, width: 0.24, sag: 0.4 } },
    whirlpool: { about: 'An extended violet vortex catches deep loops of torn atmosphere.', colors: ['#c08aff', '#6237ae', '#ff83bc'], params: { curl: 1.31, sag: 1.41, threads: 6, rays: 0.4 }, speed: 0.72 },
    wisps: { about: 'A lone swollen star sheds loose pale-green wisps that stream away and curl up with no companion.', colors: ['#8dffb0', '#1f9e73', '#f2ffe8'], params: { donor: 0.88, companion: 0.27, span: 1.9, curl: 0.95, sag: 1.15, width: 0.54, threads: 6, speed: 3, rays: 0.92 }, parts: { companionStar: { off: true } } },
  },
  build(fx) {
    const { span, donor, companion, curl, sag, width, threads, speed, rays } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const seed = fx.rand.next() * TAU;
    const lift = 0.3 + 0.12 * fx.rand.next();
    const passes = Math.round(speed);
    const phase = (u: number) => seed + (calm ? 0.16 * Math.sin(TAU * u) : u * TAU);
    // The donor stands forward of the companion; the stream arcs out toward the viewer and then
    // winds a corkscrew around its receiver in depth, every lane holding its own distance.
    const zDonor = 0.44;
    const zComp = -0.26;
    const zArch = 0.66;
    const zCoil = 0.48;
    const zLane = 0.9;
    const close = {
      size: keys([0, 1], [0.2, 0.85], [0.7, 0], [1, 0]),
      alpha: keys([0, 1], [0.4, 1], [0.7, 0], [1, 0]),
    };
    const starClose = { size: keys([0, 1], [0.34, 0.97], [0.85, 0], [1, 0]) };

    // The falling side of a cubic joins the top of a clockwise, tightening orbit.
    // Offset each strand across the flow, turning its normal along with the spiral.
    // z runs from the donor to the companion, bows out over the bridge and coils with the orbit.
    function path(s: number, u: number, lane: number, twist: number): [number, number, number] {
      const a = phase(u);
      const wave = Math.sin(3 * TAU * s - passes * a + twist);
      const w = width * (lane + 0.23 * wave + 0.085 * Math.sin(37 * s - 2 * a + twist));
      const orbit = curl * (1 + 0.037 * Math.sin(a));
      if (s < 0.46) {
        const t = s / 0.46;
        const h = 1 - t;
        const x = -span + 2 * span * t + 0.31 * span * t * h * (2 * t - 1);
        const y = lift + (orbit - 2 * lift) * t * t * (3 - 2 * t) - 6.75 * sag * t * h * h;
        const z = zDonor + (zComp - zDonor) * t + zArch * Math.sin(Math.PI * t);
        return [k * x, k * (y + w * (1 + 0.8 * h * h)), k * (z + w * zLane)];
      }
      const t = (s - 0.46) / 0.54;
      const angle = TAU * 1.29 * t;
      const r = (orbit + w) * (1 - t) + companion * 0.64 * t;
      const z = zComp + zCoil * (r / curl) * Math.sin(angle);
      return [k * (span + r * Math.sin(angle)), k * (-lift + r * Math.cos(angle)), k * (z + w * zLane)];
    }
    const taper = (s: number) => (1.54 - 0.98 * s) * Math.min(1, (1 - s) * 7) * (1 + 0.08 * Math.sin(42 * s + seed));
    fx.ribbon({ name: 'gas', path: (s, u) => path(s, u, 0, 0), width: width * k * (flat ? 0.85 : 1.3), taper,
      color: ['primary', 'secondary', 'secondary', 'accent'], alpha: flat ? 1 : 0.53, segments: 64, glow: 0.26, close });
    const n = Math.round(threads);
    for (let i = 0; i < n; i++) {
      const lane = (i / (n - 1) - 0.5) * 1.26;
      const twist = TAU * fx.rand.next();
      fx.ribbon({ name: 'filaments', path: (s, u) => path(s, u, lane, twist), segments: 54,
        width: width * k * (i % 2 ? 0.22 : 0.14), taper: s => taper(s) * (0.78 + 0.32 * Math.sin(28 * s + twist)),
        color: i % 2 ? ['accent', 'primary', 'accent'] : ['primary', 'accent', 'primary'],
        alpha: flat ? 1 : 0.78, glow: 0.53, close });
    }
    // Short moving highlights accelerate around the companion before sinking into it.
    for (let i = 0; i < 5; i++) {
      const offset = (i + fx.rand.next() * 0.42) / 5;
      const lane = 0.68 * (fx.rand.next() - 0.5);
      const at = (u: number) => (offset + (calm ? 0 : u * passes)) % 1;
      fx.ribbon({ name: 'knots', path: (s, u) => path(at(u) + (s - 0.5) * 0.098, u, lane, i),
        segments: 12, width: u => k * width * 0.47 * Math.min(1, 14 * at(u), 14 * (1 - at(u))),
        taper: s => Math.sin(Math.PI * s) * (0.41 + s), color: ['primary', 'core', 'core'], glow: 0.85, close });
    }
    fx.shape(transferStar, { name: 'donorStar', pos: [-span * k, lift * k, zDonor * k], size: 2 * donor * k,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.15, close: starClose,
      p: { phase, rays, grain: seed } });
    fx.shape(transferStar, { name: 'companionStar', pos: [span * k, -lift * k, zComp * k], size: 2 * companion * k,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.62, close: starClose,
      p: { phase: u => -phase(u), rays, grain: seed + 9 } });
    fx.sound('hum', { loop: true, volume: 0.3 });
  },
});
