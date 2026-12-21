import { defineShape } from '../core/index.ts';

export const tarpHem = defineShape({
  name: 'tarp-hem',
  about: 'A bowed double-stitched hem with punched holes and tension folds running out from the ties.',
  params: { span: 3.84, sag: 0.29, fold: 0.53, radius: 0.163, phase: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float s = uv.x * 1.1;
    float height = uv.y * 1.18 + 0.1 + p_sag * (1.0 - s*s) - 0.045*s;
    float edge = p_radius + 0.056;
    float tie = 0.72 * clamp(floor(s / 0.72 + 0.5), -1.0, 1.0);
    float dx = (s - tie) * p_span * 0.5;
    float dy = uv.y * 1.18 + 0.1 + p_sag * (1.0 - tie*tie) - 0.045*tie;
    float d = length(vec2(dx, dy));
    float h = height / max(p_open, 0.001);
    float f = 12.0 * s + p_phase + 1.8 * h * sin(7.0 * s + p_phase);
    float pleat = sin(f) + 0.34 * sin(2.0*f + 0.75);
    float top = edge + p_fold * (0.9 + 0.09*pleat);
    float border = max(max(-height - edge*p_open, height - top*p_open), (abs(s)-0.985)*p_span*0.5);
    float hole = p_radius * p_open * 0.78 - d;
    float side = max(border, hole);
    float crease = abs(dx + 0.23*h*sin(6.0*tie+0.5)) / (0.06 + 0.37*max(0.0,h));
    vec3 cloth = mix(c1,c0,smoothstep(-1.0,0.85,pleat));
    cloth = mix(cloth,c2,0.6*smoothstep(0.74,1.12,pleat));
    cloth = mix(cloth,c1,0.68*(1.0-smoothstep(0.03,0.52,crease)));
    vec3 band = mix(c1,c0,0.13 + 0.24*smoothstep(-edge,edge,h));
    float welt = min(abs(h-edge+0.032),abs(h+edge-0.028));
    band = mix(band,c0,1.0-smoothstep(0.013,0.025,welt));
    float thread = abs(fract(s * p_span * 4.8)-0.5);
    float stitch = (1.0-smoothstep(0.29,0.39,thread))*(1.0-smoothstep(0.009,0.022,abs(h-edge+0.098)));
    band = mix(band,c2,stitch);
    vec3 fabric = mix(band,cloth,smoothstep(edge-0.006,edge+0.01,h));
    return vec4(inked(fabric,side*2.7),fillw(side,0.12));
  }`,
});

export const tieRim = defineShape({
  name: 'tarp-tie-rim', about: 'Rolled metal lining with a recessed bore and two opposed polished edges.',
  params: { lip: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float d = max(r-0.88,p_lip-r);
    float rake = (uv.y - uv.x*0.65) / max(r,0.01);
    float bevel = smoothstep(0.62,0.76,r);
    float shine = mix(-rake,rake,bevel);
    vec3 metal = mix(c1,c0,smoothstep(-0.96,0.35,shine));
    metal = mix(metal,c2,smoothstep(0.53,1.1,shine));
    return vec4(inked(metal,d),fillw(d,0.24));
  }`,
});
