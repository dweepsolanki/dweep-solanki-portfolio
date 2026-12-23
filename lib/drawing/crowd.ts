import { lerp, range, smooth } from '../motion';
import { CAST, HEAD, HIP, SHOULDER } from './figure';
import { hash } from './heroForms';

/**
 * Proof's crowd: 5,000 people on one floor, one for each team, seen by one
 * viewer. They stand in a hall that runs away from us; then each half of them
 * steps back to leave a clearing for its podium and a path up to it, and is
 * the audience of one hackathon.
 *
 * Distances are in people: 1 is how tall someone is. x is across, z away from
 * the viewer. Nobody moves nearer or further, only sideways, so whoever is in
 * front stays in front and the order they are drawn in never changes.
 */
export interface Shot {
  /** Where the vanishing point is (px). */
  cx: number;
  horizon: number;
  /** How high the viewer's eyes are. */
  lift: number;
  focal: number;
}
export interface Audience {
  shot: Shot;
  /** The strip of floor it fills, as shares of the distance: x runs from from·z to to·z. */
  from: number;
  to: number;
  /** The podium's middle, how far away it is, and the room kept clear beside and in front of it. */
  podium: { x: number; z: number; half: number; front: number };
  /** The path to it runs along x = 0; half its width. */
  aisle: number;
  hall: Hall;
  /** How far the viewer has moved in towards the podium. */
  push: number;
  /** Down the picture, where the light on the crowd starts to go and where it is gone (px). */
  fade: readonly [number, number];
}
/** Nearest and furthest row. */
export interface Hall { near: number; far: number }

export const onFloor = ({ cx, horizon, lift, focal }: Shot, x: number, z: number): readonly [number, number, number] => {
  const s = focal / z;
  return [cx + x * s, horizon + lift * s, s];
};

/** What the shader needs to know about each person: which place across, which row, and two numbers of their own. */
export function crowdData(people: number): Float32Array {
  const out = new Float32Array(people * 4);
  for (let i = 0; i < people; i++) {
    const k = i >> 1; // they come in pairs, one for each audience
    out[i * 4] = Math.min(0.995, Math.max(0.005, ((0.5 + k * 0.618034) % 1) + (hash(i + 1) - 0.5) * 0.02));
    out[i * 4 + 1] = (i + 0.5) / people; // 0 the furthest
    out[i * 4 + 2] = hash(i * 1.7 + 5);
    out[i * 4 + 3] = hash(i * 2.3 + 11);
  }
  return out;
}
/** There is more floor further away, so more people; a little fewer than its share, so the front is not thin. */
const EVEN = 1.55;
export const rowOf = ({ near, far }: Hall, v: number) => lerp(far ** EVEN, near ** EVEN, v) ** (1 / EVEN);
export const shareOf = ({ near, far }: Hall, z: number) => (far ** EVEN - z ** EVEN) / (far ** EVEN - near ** EVEN);
/** The path is wider on its right, where the words stand. */
const RIGHT_HAND = 1.3;
/** The empty stretch of a row: from, to. Nothing behind the podium, room round it, then the path. */
function opening({ podium: p, aisle }: Audience, z: number): readonly [number, number] {
  if (z > p.z) return [p.x, p.x];
  const room = 1 - smooth(range(p.z - z, p.front, p.front + 0.9));
  return [lerp(-aisle, Math.min(p.x - p.half, -aisle), room), lerp(aisle * RIGHT_HAND, p.x + p.half, room)];
}
/** Where someone stands once their audience has made room. */
export function parted(a: Audience, u: number, z: number): number {
  // The strip is measured from where the viewer is, so nobody ends up in front of the other podium.
  const x0 = a.from * (z - a.push), x1 = a.to * (z - a.push), [l, r] = opening(a, z);
  const wide = (n: number) => (n < 0.8 ? 0 : n); // nobody squeezes into a gap
  const left = wide(l - x0), right = wide(x1 - r), split = left / Math.max(1e-6, left + right);
  return u < split ? lerp(x0, l, u / split) : lerp(r, x1, (u - split) / Math.max(1e-6, 1 - split));
}

/**
 * The crowd, drawn. Every person is one quad and works out for themselves
 * where they stand, from their numbers and how far the scene has got: up out
 * of the last project's drawing, onto the floor, and aside. The arithmetic is
 * the same as above. The figure is the one in figure.ts, as distances to its
 * parts, so it stays sharp from twelve pixels tall to two hundred.
 */
export const CROWD_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec4 aFrom; layout(location=1) in vec4 aTo; // the drawing they come out of
layout(location=2) in vec4 aSeat; // across, row, two numbers of their own
uniform vec2 uView; uniform float uDpr, uPeople;
uniform vec4 uXf;          // where that drawing is; scale 0 = they rise out of the floor
uniform float uGather, uSplit;
uniform vec4 uShot[3];     // the whole hall, then each audience: cx, horizon, lift, focal
uniform vec2 uHall[3], uStrip[3]; // nearest and furthest row; from and to, as shares of the distance
uniform vec4 uPodium[2];   // x, z, half the room beside it, the room in front
uniform float uAisle;
uniform vec2 uFade[2], uWave, uLight;
uniform vec4 uGone;        // whoever has left their place: me and the winner, twice
uniform vec2 uPush;        // how far the viewer has moved in, for each audience
uniform vec4 uCast[${CAST.length}];    // shoulders, hair, jacket, skirt
out vec2 vAt; flat out float vPx, vRaise, vStrength, vBack; flat out vec4 vWho;
float rowOf(vec2 hall, float v) { return pow(mix(pow(hall.y, ${EVEN}), pow(hall.x, ${EVEN}), v), 1.0 / ${EVEN}); }
float ease(float t) { return t * t * (3.0 - 2.0 * t); }
vec3 floorAt(vec4 shot, float x, float z) { float s = shot.w / z; return vec3(shot.x + x * s, shot.y + shot.z * s, s); }
void main() {
  float id = floor(aSeat.y * uPeople);
  int g = int(mod(id, 2.0));
  float u = aSeat.x, h = aSeat.z, h2 = aSeat.w;

  // All together: this half of the hall.
  float z = rowOf(uHall[0], aSeat.y);
  vec3 together = floorAt(uShot[0], (float(g) + u - 1.0) * uStrip[0].y * z, z);
  // As an audience.
  float az = rowOf(uHall[g + 1], aSeat.y);
  vec4 pod = uPodium[g];
  vec2 open = vec2(pod.x);
  if (az <= pod.y) {
    float room = 1.0 - smoothstep(pod.w, pod.w + 0.9, pod.y - az);
    open = mix(vec2(-uAisle, uAisle * ${RIGHT_HAND}), vec2(min(pod.x - pod.z, -uAisle), pod.x + pod.z), room);
  }
  float close = az - uPush[g]; // from where the viewer is now
  vec2 strip = uStrip[g + 1] * close;
  float left = open.x - strip.x, right = strip.y - open.y;
  left *= step(0.8, left); right *= step(0.8, right);
  float part = left / max(1e-5, left + right);
  float ax = u < part ? mix(strip.x, open.x, u / part) : mix(open.y, strip.y, (u - part) / max(1e-5, 1.0 - part));
  vec3 apart = floorAt(uShot[g + 1], ax, max(close, 0.2));
  float t = ease(clamp(uSplit * 1.4 - h * 0.4, 0.0, 1.0));
  vec3 at = mix(together, apart, t);

  float tall = at.z * (0.9 + h * 0.18);
  float away = mix(clamp((uHall[0].y - z) / (uHall[0].y * 0.75), 0.0, 1.0), clamp((uHall[g + 1].y - az) / (uHall[g + 1].y * 0.75), 0.0, 1.0), t);
  float lit = exp(-pow((az - pod.y) / (pod.y * 0.5), 2.0)) * uLight[g];
  float low = 1.0 - smoothstep(uFade[g].x, uFade[g].y, at.y - tall * 0.5);
  vStrength = mix(0.24 + 0.62 * away, (0.16 + 0.44 * away + 0.42 * lit) * low, t);

  // Whoever is in front of the podium has turned round to it.
  vBack = t > 0.5 && az < pod.y ? 1.0 : 0.0;
  vWho = uCast[int(mod(id * 3.0 + floor(h2 * 3.0), ${CAST.length}.0))];

  // The wave runs out from the podium; some keep their arms up after it.
  float d = clamp(length(vec2((ax - pod.x) * 0.9, az - pod.y)) / (pod.y * 1.5), 0.0, 1.0);
  float w = uWave[g] * 1.7 - d * 0.7 - h2 * 0.12;
  float stays = h2 < 0.4 ? 0.72 + h * 0.28 : 0.0;
  vRaise = smoothstep(0.0, 0.3, w) * mix(1.0, stays, smoothstep(0.42, 0.95, w));

  // Gathering.
  vec2 p = at.xy;
  float in01 = clamp(uGather * 1.5 - mix(h, away, 0.5) * 0.5, 0.0, 1.0), grown = ease(in01);
  if (in01 < 1.0) {
    if (uXf.z > 0.0) {
      vec2 from = uXf.xy + mix(aFrom.xy, aTo.xy, aFrom.w) * uXf.zw;
      p = mix(from, p, grown) + vec2(sin(grown * 3.14159) * (h - 0.5) * 260.0, 0.0);
      tall = mix(2.4, tall, grown * grown);
    } else {
      tall *= grown;
      vStrength *= in01;
    }
  }
  int corner = gl_VertexID;
  vAt = vec2(float(corner & 1) * 0.84 - 0.42, float(corner >> 1) * 1.28 - 0.02);
  vPx = tall * uDpr;
  p += vec2(vAt.x, -vAt.y) * tall;
  bool gone = id == uGone.x || id == uGone.y || id == uGone.z || id == uGone.w;
  gl_Position = gone || vStrength < 0.02 || (t > 0.5 && close < 0.9) ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}`;

const f = (n: number) => n.toFixed(4);
const HAIR = { short: 0, crop: 0, bun: 1, bob: 2, long: 3 } as const;
/** Who is in the crowd, for uCast. */
export const castData = CAST.flatMap((p) => [p.shoulders, HAIR[p.hair], p.top === 'jacket' ? 1 : 0, p.legs === 'skirt' ? 1 : 0]);
export const CROWD_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform float uEdge; // above this line (device px from the bottom) the page is not dark yet
uniform vec3 uPaper, uAccent, uPage;
in vec2 vAt; flat in float vPx, vRaise, vStrength, vBack; flat in vec4 vWho; out vec4 o;
float edge_, soft, body = 0.0, line = 0.0, tint = 0.0;
float limb(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 q = p - a, d = b - a;
  float t = clamp(dot(q, d) / dot(d, d), 0.0, 1.0);
  return length(q - d * t) - mix(r0, r1, t);
}
vec2 swing(float a, float l) { return vec2(sin(a), -cos(a)) * l; }
/** Puts a shape over what is already there. */
void lay(float d, float hair) {
  float in_ = 1.0 - smoothstep(edge_ - soft, edge_ + soft, d);
  line = mix(line, 1.0 - smoothstep(edge_ - soft, edge_ + soft, abs(d)), in_);
  tint = mix(tint, hair, in_);
  body = max(body, in_);
}
void main() {
  vec2 p = vec2(abs(vAt.x), vAt.y);
  edge_ = clamp(vPx * 0.0075, 0.4, 1.15) / vPx; soft = 0.7 / vPx;
  float w = vWho.x, hair = vWho.y, hem = 0.46;
  float ends = hair > 2.5 ? 0.785 : 0.858, locks = max(limb(p, vec2(0.0, 0.945), vec2(0.0, ends), 0.056, 0.043), ends + p.x * p.x * 5.0 - p.y);
  if (hair > 1.5 && vBack < 0.5) lay(locks, 0.4);
  // Shoes, then trousers, or a skirt.
  if (vPx > 26.0) lay(limb(p, vec2(0.046, 0.017), vec2(0.068, 0.014), 0.015, 0.012), 0.0);
  float bare = vWho.w;
  lay(max(limb(p, vec2(${f(HIP.x)}, 0.47), vec2(0.052, 0.03), mix(0.047, 0.03, bare), mix(0.03, 0.017, bare)), 0.03 - p.y), 0.0);
  if (bare > 0.5) lay(max((p.x - mix(0.112, 0.082, clamp((p.y - 0.29) / 0.21, 0.0, 1.0))) * 0.98, max(p.y - 0.5, 0.29 - p.y)), 0.0);
  // Arms, and the hands at the end of them.
  vec2 shoulder = vec2(${f(SHOULDER.x)} * w - 0.004, ${f(SHOULDER.y)});
  vec2 elbow = shoulder + swing(mix(0.16, 2.25, vRaise), 0.165), wrist = elbow + swing(mix(-0.02, 2.95, vRaise), 0.14), palm = wrist + swing(mix(-0.02, 2.95, vRaise), 0.022);
  lay(length(p - palm) - 0.021, 0.0);
  lay(min(limb(p, shoulder, elbow, 0.035, 0.03), limb(p, elbow, wrist, 0.03, 0.023)), 0.0);
  // Neck, top, head.
  lay(max(p.x - 0.024, max(p.y - 0.89, 0.82 - p.y)), 0.0);
  float half_ = mix(mix(0.088, 0.093, smoothstep(0.6, 0.47, p.y)), 0.111 * w, smoothstep(0.6, 0.76, p.y));
  lay(min(max((p.x - half_) * 0.98, max(p.y - 0.8, hem - p.y)), limb(p, vec2(0.0, 0.832), vec2(0.088 * w, 0.8), 0.026, 0.028)), 0.0);
  if (vPx > 54.0 && vBack < 0.5 && p.y < 0.85 && p.y > hem && p.x < 0.08) {
    // An open jacket, or the front of a shirt.
    float at = vWho.z > 0.5 ? abs(p.x - mix(0.03, 0.022, smoothstep(0.5, 0.72, p.y))) : p.x;
    line = max(line, (1.0 - smoothstep(edge_ * 0.7 - soft, edge_ * 0.7 + soft, at)) * 0.75);
  }
  if (hair > 0.5 && hair < 1.5) lay(length(p - vec2(0.0, 1.004)) - 0.022, 0.4);
  vec2 q = p - vec2(0.0, ${f(HEAD.y)});
  float head = (length(q * vec2(${f(HEAD.ry / HEAD.rx)}, 1.0)) - ${f(HEAD.ry)}) * 0.9;
  if (vBack > 0.5) lay(hair > 1.5 ? min(head, locks) : max(head - 0.004, 0.876 - p.y), 0.4);
  else {
    lay(head, 0.0);
    // Hair, down to the hairline.
    lay(max(head - 0.006, 0.962 + p.x * p.x * -9.0 - p.y), 0.4);
  }
  if (body < 0.01) discard;
  bool dark = gl_FragCoord.y <= uEdge;
  float s = vStrength * max(line, tint);
  o = dark ? vec4(mix(uPaper, uAccent, min(1.0, s)) * body, body) : vec4(uPage * s, s);
}`;
