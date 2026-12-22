import { defineShape } from '../core/define.ts';

/** A shallow cross-section, with streaks reflected in the near face of the swell. */
export const floodLine = defineShape({
  name: 'algae-flood-line',
  about: 'A rising meniscus with broken reflections and a scalloped lower edge.',
  params: { level: 0, chop: 1, phase: 0, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float t = p_phase;
  float wave = p_chop * (0.025 * sin(12.0*x-t) + 0.013 * cos(23.0*x+1.4*t));
  float top = p_level + wave;
  float depth = top-uv.y;
  float edge = 0.91 - abs(x) - 0.035 * sin(28.0*uv.y+t);
  float belly = 0.57 + uv.y - 0.21*x*x + 0.045*sin(11.0*x+t) + 0.018*cos(25.0*x);
  float d = max(-depth, max(-belly, depth*0.40-edge));
  float caustic = vnoise(vec2(x*7.0 + 0.4*t, depth*29.0 + sin(7.0*x+t)));
  float gleam = smoothstep(0.58,0.77,caustic);
  d = max(d, min(0.07-belly, (0.46-caustic)*0.23));
  vec3 water = mix(c1, c0, 0.08 + 0.59*exp(-max(depth,0.0)*4.0) + 0.29*gleam);
  float rim = stroke(depth-0.024,0.034);
  float streak = stroke(depth-0.09-0.022*sin(8.0*x+t),0.026)*smoothstep(0.22,0.62,cos(14.0*x+t));
  float reflected = stroke(caustic-0.76,0.083)*smoothstep(0.14,0.27,depth);
  water = mix(water, c2, max(max(rim,streak),0.48*reflected));
  float farSide = 1.0 - smoothstep(0.04,0.67,depth);
  float coverage = EDGE > 0.2 ? (0.32 + 0.39*farSide + 0.26*max(rim,streak)) * p_gain : 1.0;
  return vec4(inked(water,d*3.0),fillw(d,0.15)*coverage);
}`,
});

/** Project a ragged mat in two passes: the face and the short, turned-back leading lip. */
export const algaeFold = defineShape({
  name: 'algae-fold',
  about: 'A porous film that lifts from one end, exposing its shaded underside in a curl.',
  params: { lift: 0, front: 0.5, curl: 1, grain: 1, phase: 0, sway: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float t = p_phase;
  float tip = 0.72 - 0.12*p_lift;
  float s = (x+0.72)/(tip+0.72);
  float v = clamp((s-p_front)/(1.0-p_front),0.0,1.0);
  float arch = smoothstep(0.06,0.78,v);
  float base = -0.31 + 0.024*sin(10.0*x+PLAY*9.0);
  float wet = p_sway * (0.035*sin(10.0*x-t) + 0.02*cos(16.0*x+t));
  float height = base + p_lift*(arch + wet*(0.25+arch));
  float y = uv.y-height;
  vec2 st = vec2(s*6.0, y*5.0) + PLAY*8.0;
  float colony = vnoise(st*1.6);
  float moss = vnoise(st*4.1);
  float flecks = vnoise(st*8.3);
  float rag = p_grain*(0.11*(colony-0.5) + 0.074*(moss-0.5) + 0.045*(flecks-0.5));
  float side = max(-0.72-x,x-tip) + 1.6*y*y;
  float thickness = 0.157 + 0.041*sin(4.0*s+0.4) + 0.042*sin(13.0*s+PLAY*3.0);
  float cut = abs(y)-thickness;
  float d = max(side,cut) + rag;
  float pore = (0.14 - colony - 0.16*moss)*0.23;
  d = max(d,pore);
  float nap = smoothstep(0.39,0.68,colony*0.56 + moss*0.31 + flecks*0.13);
  float shade = smoothstep(-0.02,0.02,y + thickness - 0.067 + rag);
  vec3 mat = mix(c2,c0,0.26 + 0.59*shade + 0.13*nap);
  mat = mix(mat,c1,0.39*nap + 0.46*stroke(d+0.019,0.021)*shade);
  mat = mix(mat,c2,0.36*sin(v*3.14159)*p_lift);

  // The lip doubles back across the front rather than extending the silhouette upward.
  float lengthX = 0.43*p_lift*p_curl;
  float q = (tip-x)/max(lengthX,0.001);
  float endY = -0.31 + 0.024*sin(10.0*tip+PLAY*9.0) + p_lift*(1.0 + p_sway*1.25*(0.035*sin(10.0*tip-t)+0.02*cos(16.0*tip+t)));
  float roll = clamp(q,0.0,1.0);
  float h = uv.y-endY + p_lift*(0.31*sqrt(roll) + 0.07*sin(roll*3.14159));
  float underside = max(max(x-tip-0.055*p_lift,tip-lengthX-x)+1.4*h*h, abs(h)-0.126*p_lift) + 0.35*rag;
  float lip = stroke(h+0.071*p_lift,0.035);
  vec3 reverse = mix(c2,c0,0.16+0.45*roll+0.13*nap);
  reverse = mix(reverse,c1,0.8*lip + 0.15*nap);
  float fold = fillw(underside,0.08)*smoothstep(0.01,0.16,p_lift);
  vec3 paint = mix(inked(mat,2.0*d),inked(reverse,2.7*underside),fold);
  return vec4(paint,max(fillw(d,0.09),fold));
}`,
});
