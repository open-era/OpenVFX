import { defineEffect, fade } from '../../core/index.ts';
import { forearm, gooseflesh } from '../../shapes/goosebump-wave.ts';

export default defineEffect({
  id: 'status.goosebump-wave',
  title: 'Goosebumps down the arm',
  category: 'status',
  use: 'Centre on the forearm with the wrist to the right when a chill or a fright makes the hairs stand up.',
  find: {
    en: ['skin bumps rippling down arm', 'goosebumps', 'goose flesh', 'hairs standing on end', 'forearm shiver', 'cold chills', 'piloerection'],
    zh: ['手臂起鸡皮疙瘩', '寒毛竖起', '打寒战', '起鸡皮疙瘩', '皮肤颤动'],
  },
  events: ['player.hurt'],
  timing: 'once', duration: 1.8, extent: 3.2, extentMax: 3.9,
  kind: 'wave', objects: ['arm'],
  params: {
    length: { default: 3.1, min: 2.35, max: 3.8, about: 'Half length of the arm and hand in units.' },
    girth: { default: 1, min: 0.82, max: 1.28, about: 'Thickness of the forearm relative to its length.' },
    columns: { default: 10, min: 7, max: 14, about: 'Follicle spacing expressed as rows from sleeve to wrist.' },
    radius: { default: 0.34, min: 0.22, max: 0.39, about: 'Raised bump radius as a fraction of the spacing.' },
    travel: { default: 0.46, min: 0.25, max: 0.59, about: 'Fraction of the play taken by the chill to reach the wrist.' },
    bristle: { default: 0.48, min: 0.21, max: 0.56, about: 'Height of each standing hair relative to the follicle spacing.' },
  },
  variants: {
    coldSnap: { about: 'A rush of fine icy bumps for a sudden blast of cold.', colors: ['#9bddff', '#285280', '#d8fffc', '#ffffff'], speed: 1.35, params: { columns: 14, travel: 0.34 } },
    dread: { about: 'A slow crawl of coarse bumps with tall hairs for mounting fear.', colors: ['#df976c', '#71384b', '#ffda91', '#fff1cf'], speed: 0.77, params: { columns: 7, radius: 0.39, bristle: 0.55, travel: 0.56 } },
    tingle: { about: 'A broad, gentle tingle without bristles for a passing thrill.', parts: { hairs: { off: true } }, params: { radius: 0.25, travel: 0.26, girth: 0.87 }, scale: 0.85 },
  },
  build(fx) {
    const { length, girth, columns, radius, travel, bristle } = fx.p as Record<'length' | 'girth' | 'columns' | 'radius' | 'travel' | 'bristle', number>;
    const calm = fx.reduced ? 1 : 0;
    const envelope = fade(0.09, 0.2);
    const frame = { dur: fx.duration, size: (u: number) => length * envelope(u), glow: 0 };
    const pores = {
      girth, columns: Math.round(columns * Math.pow(fx.intensity, 0.2)), radius,
      travel: calm ? 0 : travel, bristle, salt: fx.rand.angle(), calm,
    };
    // The arm is an organic subject: keep the drawn forearm, stand it upright in space and lay its
    // parts at separate depths so the skin, the raised follicles and the standing hairs move apart
    // under a turning camera. 2D hosts read only x and y, so the projection stays as it was.
    fx.shape(forearm, { ...frame, name: 'arm', pos: [0, 0, -0.16], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', p: { girth, travel: pores.travel, calm } });
    fx.shape(gooseflesh, { ...frame, name: 'bumps', pos: [0, 0, -0.06], facing: 'upright', color: 'accent', color2: 'secondary', color3: 'core', p: { ...pores, hair: 0 } });
    fx.shape(gooseflesh, { ...frame, name: 'hairs', pos: [0, 0, 0.26], facing: 'upright', color: 'secondary', color2: 'primary', p: { ...pores, hair: 1 } });
    fx.sound('whoosh', { at: 0.14, pitch: 1.25, volume: 0.12 });
  },
});
