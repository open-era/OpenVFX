import { defineEffect } from '../../core/index.ts';
import { baseballHide, buildBallBodyMesh, buildBallSeamMesh, buildBallStitchMesh } from '../../shapes/baseball-hide.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'impact.baseball-seam-rebound',
  title: 'Baseball seam rebound',
  category: 'impact',
  use: 'Play at the centre of a baseball on contact to show the stitched cover flatten and spring back.',
  find: {
    en: ['baseball seams compress and rebound', 'baseball stitches squash and stretch', 'ball leather impact', 'baseball spring back'],
    zh: ['棒球缝线受压回弹', '棒球变形', '棒球撞击', '棒球皮革弹性恢复'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1, extent: 1.55, extentMax: 2.08,
  kind: 'deform', objects: ['leather'],
  params: {
    radius: { default: 1, min: 0.6, max: 1.36, about: 'Radius of the ball before contact.' },
    compression: { default: 0.36, min: 0.18, max: 0.46, about: 'Fraction of the ball height lost under load.' },
    contact: { default: 0.24, min: 0.16, max: 0.34, about: 'Time in seconds to maximum compression.' },
    rebound: { default: 0.13, min: 0.05, max: 0.19, about: 'Extra height as the cover springs back.' },
    count: { default: 12, min: 8, max: 16, about: 'Stitch pairs along each curved seam.' },
    thread: { default: 0.034, min: 0.022, max: 0.042, about: 'Thread radius relative to the ball.' },
    waist: { default: 0.35, min: 0.22, max: 0.49, about: 'Distance from the centre to the narrowest point of either seam.' },
    tilt: { default: 0.28, min: -0.75, max: 0.85, about: 'Initial tilt of the seam pattern in radians.' },
  },
  variants: {
    regulation: { about: 'White leather with fine red stitches for a close replay.', colors: ['#c9ced7', '#59647c', '#c21e35', '#fff9eb'], params: { count: 16, thread: 0.022, compression: 0.22 }, speed: 0.8 },
    lineDrive: { about: 'A fast, deep squeeze with a sharp snap back.', params: { tilt: -0.56, compression: 0.46, contact: 0.16, rebound: 0.18 }, speed: 1.35 },
    practice: { about: 'A small training ball with wide, easy to see lacing.', params: { radius: 0.72, count: 8, thread: 0.039, waist: 0.45 }, colors: ['#ffbd32', '#884117', '#2e254f', '#fff1a6'] },
  },
  build(fx) {
    const { radius, compression, contact, rebound, count, thread, waist, tilt } = fx.p as Record<
      'radius' | 'compression' | 'contact' | 'rebound' | 'count' | 'thread' | 'waist' | 'tilt', number>;
    const lean = tilt + fx.rand.range(-0.19, 0.19);
    const force = fx.reduced ? 0.38 : Math.min(1, Math.sqrt(fx.intensity));
    const size = (u: number) => radius / 0.69 * Math.sqrt(fx.intensity) * (1 - smooth((u - 0.69) / 0.28));
    // Keep the bottom tangent still while the crown dips, overshoots and settles.
    const squash = (u: number) => {
      if (u < contact) return force * compression * smooth((u - 0.04) / (contact - 0.04));
      const t = (u - contact) / (0.75 - contact);
      const release = smooth((t - 0.06) / 0.32);
      const settle = smooth((t - 0.38) / 0.34);
      return force * (compression * (1 - release) - rebound * release * (1 - settle)
        + 0.26 * rebound * settle * (1 - smooth((t - 0.72) / 0.28)));
    };
    const angle = (u: number) => lean + force * 0.29 * smooth((u - contact) / 0.39);
    const stitchCount = Math.round(count);
    const p = { squash, angle, waist, count: stitchCount, thread };
    const BALL_R = 0.69;
    const wScale = (u: number) => 1 + 0.81 * squash(u);
    const states: ReadonlyArray<{ target: number; lo: number; hi: number }> = [
      { target: -0.12, lo: -Infinity, hi: -0.05 },
      { target: 0, lo: -0.05, hi: 0.1 },
      { target: 0.18, lo: 0.1, hi: 0.24 },
      { target: 0.36, lo: 0.24, hi: Infinity },
    ];
    for (const st of states) {
      const targetW = 1 + 0.81 * st.target;
      const targetH = 1 - st.target;
      const active = (u: number) => {
        const s = squash(u);
        return s >= st.lo && s < st.hi ? 1 : 0;
      };
      const meshSize = (u: number) => size(u) * (wScale(u) / targetW);
      const centerPos = (u: number): [number, number, number] => {
        const r = BALL_R * size(u);
        return [0, 0, -r + r * targetH * (wScale(u) / targetW)];
      };
      fx.mesh({
        name: 'leather', variation: 0, size: meshSize, pos: centerPos, alpha: active,
        geometry: buildBallBodyMesh(st.target),
        color: 'core', color2: 'primary', color3: 'secondary', emissive: 0.04, rim: 0.25,
        fallback: {
          shape: baseballHide,
          spec: { name: 'leather', size, color: 'core', color2: 'primary', color3: 'secondary', glow: 0, p: { ...p, layer: 0 } },
        },
      });
      const seamAngle = st.target < 0 ? lean + force * 0.22 : lean;
      fx.mesh({
        name: 'seams', variation: 0, size: meshSize, pos: centerPos, alpha: active,
        geometry: buildBallSeamMesh(waist, thread, st.target, seamAngle),
        color: 'secondary', color2: 'primary', color3: 'core', emissive: 0.08, rim: 0.2,
        fallback: {
          shape: baseballHide,
          spec: { name: 'seams', size, color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...p, layer: 1 } },
        },
      });
      fx.mesh({
        name: 'stitches', variation: 0, size: meshSize, pos: centerPos, alpha: active,
        geometry: buildBallStitchMesh(waist, stitchCount, thread, st.target, seamAngle),
        color: 'accent', color2: 'secondary', color3: 'core', emissive: 0.42, rim: 0.25,
        fallback: {
          shape: baseballHide,
          spec: { name: 'stitches', size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, layer: 2 } },
        },
      });
    }
    fx.sound('hit', { at: contact * 0.72, volume: 0.68 });
    fx.feel({ at: contact * 0.72, shake: 0.07 });
  },
});
