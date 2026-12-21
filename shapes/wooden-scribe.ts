import { defineShape } from '../core/define.ts';

/** A turned piece of wood, with the grain wrapping around the bevel and the peg holes. */
export const turnedWood = defineShape({
  name: 'scribe-turned-wood',
  about: 'Turned timber with a dowel, a carved face or a pair of recessed collars.',
  params: { face: 0, seed: 0, peg: 0, gaze: 0, blink: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv;
    float r = length(q);
    float d = r - .93;
    if (p_face < .5 && p_peg < .5) {
      d = length(vec2(q.x * .93, max(abs(q.y)-.57,0.)*2.35))-.82;
    }
    float stripe = q.x + .17*sin(3.*q.y+p_seed) + .1*q.y;
    float knot = length(vec2(stripe+.39,q.y*.62-.2));
    float ripple = sin(32.*stripe + 3.*sin(6.*knot) + p_seed);
    float lightness = clamp(.61 + .18*q.y - .3*q.x - .27*r*r + .09*ripple,0.,1.);
    vec3 wood = mix(c1, c0, .26 + lightness*.74);
    wood *= .64+.48*lightness;
    wood = mix(wood,c2,.14*smoothstep(.53,.89,lightness));
    if (p_peg > .5) {
      wood = mix(wood,c1*.38,fillw(abs(r-.56)-.055,.12));
      wood = mix(wood,c2,fillw(r-.34,.3));
      wood = mix(wood,c1*.23,fillw(length(vec2(q.x,q.y+q.x*.56)*vec2(1.,4.))-.25,.21));
    } else if (p_face > .5) {
      vec2 f = q - vec2(p_gaze,-.1);
      vec2 eye = vec2(abs(f.x)-.32,f.y);
      float pupil = length(vec2(eye.x,eye.y/(.23+p_blink*1.18)))-.103;
      float smile = max(abs(f.y+.40-.64*f.x*f.x)-.032,abs(f.x)-.18);
      wood = mix(wood,c1*.13,fillw(min(pupil,smile),.14));
      wood = mix(wood,c2,fillw(length(eye+vec2(.026,-.052))-.034,.05)*p_blink);
      float nose = length((f+vec2(0.,.16))*vec2(1.,1.55))-.128;
      wood = mix(wood,c0*1.15,fillw(nose,.13));
      float cut = abs(q.y-.5-.08*q.x*q.x)-.031;
      wood = mix(wood,c1*.48,fillw(cut,.08));
    } else {
      wood = mix(wood,c1*.52,fillw(abs(abs(q.y)-.64)-.055,.12));
    }
    return vec4(inked(wood,d),fillw(d,.34));
  }`,
});

// Keep the plotted nib and the signed-distance lettering on the same set of pen lines.
export const script: readonly (readonly [number, number, number, number])[] = [
  [-1.25,.40,-.65,.40], [-.95,.40,-.95,-.37], [-1.25,-.37,-.65,-.37],
  [-.39,-.37,-.39,.40], [-.39,.40,.25,-.37], [.25,-.37,.25,.40],
  [.60,.40,.60,-.37], [1.24,.40,.61,-.04], [.86,.13,1.28,-.37],
  [-1.29,-.55,1.34,-.52],
];
const lines = script.map(([x,y,xx,yy], i) =>
  `d = min(d, nib(q,vec2(${x},${y}),vec2(${xx},${yy}),${i}.0));`).join('\n    ');

export const penStroke = defineShape({
  name: 'scribe-pen-stroke',
  about: 'Pressure-weighted handwritten capitals and a brush flourish.',
  params: { tone: 1, seed: 0, clock: 0, weight: .1, slant: 0, height: 1 },
  glsl: `float nib(vec2 q, vec2 a, vec2 b, float n) {
    float t = smoothstep(0., n>8.5 ? 1.58 : .73, p_clock-n);
    a = vec2(a.x+p_slant*a.y,a.y*p_height);
    b = vec2(b.x+p_slant*b.y,b.y*p_height);
    vec2 ab = b-a;
    float h = clamp(dot(q-a,ab)/dot(ab,ab),0.,t);
    float grain = .08*cos(5.7*h+p_seed+n)+.036*sin(h*28.+p_seed);
    float w = p_weight*(.60+grain)*(n>8.5 ? .56 : 1.);
    return length(q-a-h*ab)-w + 2.*(1.-smoothstep(0.,.02,t));
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv*vec2(1.72,.92);
    float d = 3.;
    ${lines}
    vec3 pigment = mix(c0,c1,.18+.13*uv.x)*p_tone;
    return vec4(pigment,fillw(d,.055));
  }`,
});

export const writingPaper = defineShape({
  name: 'scribe-writing-paper',
  about: 'A sheet with deckled edges, ruled margins and two rolled sides.',
  params: { seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(abs(uv.x), uv.y);
    float fuzz = .013*sin(35.*uv.x + p_seed) + .008*sin(91.*uv.x);
    float sheet = max(q.x-.852,abs(q.y+fuzz)-.84);
    vec2 roll = vec2(q.x-.866, max(abs(q.y)-.80,0.)*.55);
    float d = min(sheet,length(roll)-.097);
    float fibre = vnoise(vec2(uv.x*19.+p_seed,uv.y*44.));
    vec3 paper = mix(c0,c1,.09+.13*fibre+.15*q.x*q.x);
    float rules = min(abs(abs(q.y)-.74)*.55,abs(q.x-.745));
    paper = mix(paper,c2,.85*fillw(rules-.018,.04));
    paper = mix(paper,c2,.53*smoothstep(.62,.85,abs(q.y)));
    if (q.x>.772) {
      float t = (q.x-.772)*5.23;
      paper = mix(c2*.57,c1,.5+.5*sin(5.8*t-1.44));
      paper = mix(paper,c0,.68*fillw(abs(t-.38)-.068,.08));
      paper = mix(paper,c2,fillw(abs(abs(q.y)-.74)-.05,.1));
    }
    return vec4(inked(paper,d),fillw(d,.16));
  }`,
});
