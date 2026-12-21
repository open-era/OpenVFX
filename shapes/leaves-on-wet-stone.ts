import { defineShape } from '../core/define.ts';

export const rainSlate = defineShape({
  name: 'rain-slate',
  about: 'Chipped edge of a flat stone with a dark bevel and streaks of sky in a shallow film of water.',
  params: { wet: 0.6, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv + vec2(0.0, 0.22 * uv.x);
    float grit = vnoise(q * vec2(15.0, 9.0) + PLAY * 14.0);
    float chip = (grit - 0.5) * 0.064 * p_grain;
    float edge = max(max(abs(q.x + 0.09*q.y) - 0.84, abs(q.y) - 0.64),
                     max(abs(q.x + 0.55*q.y) - 0.97, abs(q.x - 0.42*q.y) - 0.93)) + chip;
    float d = max(edge - 0.065, -q.y - 0.79 + chip);
    float face = fillw(edge, 0.16);
    float fleck = vnoise(q * vec2(42.0, 25.0) + PLAY * 31.0);
    vec3 rock = mix(c0, c1, 0.12 + 0.24*grit + 0.11*fleck);
    vec3 bed = rock * (0.24 + 0.25*face + 0.09*fleck);
    float line = q.y + 0.14*sin(q.x * 6.0 + PLAY*4.0) + 0.2*(grit - 0.5);
    float pool = smoothstep(0.06, 0.18, p_wet - abs(line) - 0.22*grit);
    float reflected = smoothstep(0.46, 0.86, vnoise(vec2(uv.x*7.0 + PLAY*7.0, uv.y*15.0 + 0.22*U + grit*0.48)));
    vec3 water = mix(c0*0.38, c1*0.72, 0.17 + 0.62*reflected);
    bed = mix(bed, mix(water, c2*0.7, 0.12 + 0.3*reflected), face*pool);
    float seam = abs(q.x + 0.34 + q.y*0.29 + 0.08*grit) - 0.012;
    bed *= 1.0 - 0.62*fillw(seam,0.04)*smoothstep(-0.42,0.42,q.y);
    float lip = stroke(edge + 0.03, 0.037) * smoothstep(-0.6, 0.5, q.y - q.x*0.3);
    float shine = smoothstep(0.77, 0.91, reflected)*pool*face;
    return vec4(inked(mix(bed, c2, 0.63*max(lip,shine)), d), fillw(d,0.3));
  }`,
});

export const curledBlade = defineShape({
  name: 'slate-curled-blade',
  about: 'An arched leaf with a fine stem, uneven serrations, a raised midrib and paired side veins.',
  params: { curl: 0.1, breadth: 0.46 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y - p_curl*(0.8 - x*x);
    float t = clamp((x + 0.62) / 1.52, 0.0, 1.0);
    float w = p_breadth*pow(max(0.0, 4.0*t*(1.0-t)),0.84)*(1.23-0.61*t);
    w *= 0.97 + 0.03*sin(43.0*x + 3.0*y);
    float leaf = max(abs(y) - w, max(-x-0.62,x-0.9));
    float stem = max(abs(y)-0.052, max(-0.94-x,x+0.44));
    float d = min(leaf,stem);
    float spine = stroke(y,0.067)*(1.0-smoothstep(0.46,0.89,x));
    float v = abs(fract(3.35*(x - 0.83*abs(y))+0.5)-0.5);
    float ribs = (1.0-smoothstep(0.025,0.096,v))*smoothstep(0.01,0.13,w-abs(y));
    vec3 face = mix(c1,c0,0.15+0.75*smoothstep(-0.025,0.035,y));
    face = mix(face,c2,0.12*t+0.23*ribs+0.56*spine);
    return vec4(inked(face,d*1.5),fillw(d,0.23));
  }`,
});

export const skimRipple = defineShape({
  name: 'slate-skim-ripple',
  about: 'Two interrupted reflections spreading from the point where the leaf touches the water.',
  params: { travel: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float wave = r - (0.18 + 0.69*p_travel);
    float crest = stroke(wave,0.087) * smoothstep(0.05,0.34,abs(uv.y+0.35*uv.x));
    float echo = stroke(wave+0.21,0.048) * smoothstep(0.06,0.28,abs(uv.x-0.55*uv.y));
    return vec4(mix(c0,c1,crest),max(crest,echo));
  }`,
});
