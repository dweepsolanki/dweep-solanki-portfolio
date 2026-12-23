import { progressAlong, PERSPECTIVE, type Form, type Segment, type Vec3 } from './forms';
import { depthAlpha, flatten, heroFormsFor, PARTS, turned, type HeroForm, type Pose } from './heroForms';
import type { Ink, Pen, Stage } from './pen';
import { projectForms } from './projectForms';
import { castData, CROWD_FRAG, CROWD_VERT, crowdData } from './crowd';
import { drawSheet, drawStands, hallPlan, proofAt, PROOF_RUN, roadAt, type HallPlan, type ProofState } from './proofSheet';
import { cityAt, CITY_RUN, drawCity, plot } from './city';
import { drawHouse, houseAt, HOUSE_RUN } from './house';
import { drawMobile, mobileRun } from './mobile';
import { drawRig, rig, rigAt, rigRun } from './rig';
import { drawJourney, journeyAt, JOURNEY_RUN } from './road';
import { FLIGHT, lineFront, score, screensInto, WORK_LEAD } from './score';
import { fitForm, placed, rounded, trailRoutes, type Box, type Pt, type Transform } from './trail';
import { trailForms } from './trailForms';
import { isPinned } from '@/lib/clock';
import { clamp01, lerp, range, smooth } from '@/lib/motion';
import { projects } from '@/data/projects';
import { thinkingPosts } from '@/data/thinkingPosts';

/**
 * The one drawing behind the page: the same points all the way down, morphing
 * from form to form, plus the hairlines between them. Plain WebGL2, four
 * programs and a handful of draw calls a frame. The points, their lines and
 * the crowd move in the vertex shader, and cost the CPU a few uniforms. From
 * Proof on, scenes are drawn anew every frame that something changes, with the
 * pen (pen.ts).
 *
 * On a laptop one line leads from the hero to Work. It is never erased: what
 * has been drawn stays until it scrolls off, and the points run along it from
 * one drawing to the next. In Proof there is exactly one person per team
 * (crowd.ts), whatever the device.
 *
 * Forms are drawn into DOM boxes marked data-draw, so HTML labels and the
 * drawing can never drift apart. With a mouse the canvas is fixed behind the
 * page. On touch screens the browser scrolls without waiting for scripts, and
 * a fixed canvas would trail the text; there the canvas is moved into the
 * scene on screen (data-draw-host) and scrolls with it.
 */

const COMMON = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uView;
uniform vec4 uPtr; // x, y (px), radius (px), strength
const float PERSP = ${PERSPECTIVE.toFixed(2)};
const float NEAR = -PERSP + 0.3;
// Moved with its part, seen from where the viewer is. Same as turned() in heroForms.ts.
vec3 turn(vec3 q, vec4 part, vec3 cam, vec2 rot) {
  q = vec3(q.x + part.x, q.y * part.z + part.y, q.z);
  float c = cos(part.w), s = sin(part.w);
  q = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c) - cam;
  c = cos(rot.x); s = sin(rot.x);
  float C = cos(rot.y), S = sin(rot.y);
  vec3 r = vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s);
  return vec3(r.x, r.y * C - r.z * S, r.y * S + r.z * C);
}
vec3 flat2(vec3 r, vec4 xf) { return vec3(xf.xy + r.xy * xf.zw * PERSP / (PERSP + r.z), r.z); }
// Points near the pointer are pushed aside, the nearer to the viewer the further.
vec2 push(vec3 p) {
  vec2 d = p.xy - uPtr.xy;
  float l = length(d) + 1.0;
  return p.xy + d / l * exp(-l * l / (uPtr.z * uPtr.z)) * uPtr.w * clamp(0.55 - p.z * 0.6, 0.0, 1.3);
}
vec4 clip(vec2 px) { return vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0); }
`;

const PATH_MAX = 48;

const POINT_VERT = `${COMMON}
layout(location=0) in vec4 aFrom; layout(location=1) in vec4 aTo;   // form A: segment ends, w = place on it, length
layout(location=2) in vec4 bFrom; layout(location=3) in vec4 bTo;   // form B
layout(location=4) in float aPart; layout(location=5) in float bPart;
uniform vec4 uXfA, uXfB; uniform vec2 uRotA, uRotB, uDepthA, uDepthB; uniform vec3 uCamA, uCamB;
uniform vec4 uPartsA[${PARTS}], uPartsB[${PARTS}]; uniform float uAlphaA[${PARTS}], uAlphaB[${PARTS}]; uniform vec2 uReveal;
uniform bool uLoose;       // the points start scattered instead of on form A
uniform vec4 uScatter;     // box the scattered points fill (px)
uniform float uP, uOrder, uSwing, uCount, uFlow, uSize, uDpr;
uniform vec3 uPath[${PATH_MAX}]; uniform int uPathLen; // the line from form A to form B: x, y, distance along it; 0 = none
out float vAlpha;
const float LEAD = ${(1 - FLIGHT).toFixed(2)};
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec2 along(float s) {
  s *= uPath[uPathLen - 1].z;
  for (int i = 1; i < uPathLen; i++) {
    vec3 b = uPath[i];
    if (s <= b.z || i == uPathLen - 1) {
      vec3 a = uPath[i - 1];
      return mix(a.xy, b.xy, clamp((s - a.z) / max(b.z - a.z, 1.0), 0.0, 1.0));
    }
  }
  return vec2(0.0);
}
float strength(float z, vec2 depth) { return clamp(depth.x - z * depth.y, 0.1, 1.4); }
vec4 onForm(vec3 q, vec4 part, float alpha, vec3 cam, vec4 xf, vec2 rot, vec2 depth, float reveal) {
  vec3 r = turn(q, part, cam, rot);
  float a = strength(r.z, depth) * alpha * (1.0 - smoothstep(reveal - 0.12, reveal, q.x)) * smoothstep(NEAR, NEAR + 0.7, r.z);
  r.z = max(r.z, NEAR);
  return vec4(flat2(r, xf), a);
}
void main() {
  float id = float(gl_VertexID), n = id / uCount, h = hash(id + 1.0);
  // Points move in strands of 50 that leave together and bend together, so the
  // drawing comes apart into lines, not into dust.
  float strand = floor(id / 50.0), hs = hash(strand + 7.0), in01 = fract(id / 50.0);
  float t = clamp((uP - mix(hs * 0.75 + in01 * 0.25, n, uOrder) * LEAD) / ${FLIGHT.toFixed(2)}, 0.0, 1.0);
  float raw = t;
  t = t * t * (3.0 - 2.0 * t);
  int ka = int(aPart + 0.5), kb = int(bPart + 0.5);
  vec4 A = uLoose
    ? vec4(uScatter.xy + uScatter.zw * vec2(h, hash(h * 91.7 + 3.1)), h - 0.5, 0.74)
    : onForm(mix(aFrom.xyz, aTo.xyz, fract(aFrom.w + uFlow / max(aTo.w, 0.02))), uPartsA[ka], uAlphaA[ka], uCamA, uXfA, uRotA, uDepthA, uReveal.x);
  vec4 p = A;
  float fly = 0.0;
  if (uP > 0.0) {
    vec4 B = onForm(mix(bFrom.xyz, bTo.xyz, fract(bFrom.w + uFlow / max(bTo.w, 0.02))), uPartsB[kb], uAlphaB[kb], uCamB, uXfB, uRotB, uDepthB, uReveal.y);
    p = mix(A, B, t);
    fly = sin(t * 3.14159);
    if (uPathLen > 0) {
      // Off form A to where the line leaves it, along the line to its very end,
      // and only there onto form B: never across the text in between.
      p.xy = along(clamp((raw - 0.1) / 0.72, 0.0, 1.0)) + (A.xy - uPath[0].xy) * (1.0 - smoothstep(0.0, 0.16, raw))
        + (B.xy - uPath[uPathLen - 1].xy) * smoothstep(0.78, 1.0, raw)
        + (vec2(h, hash(h * 57.3)) - 0.5) * 4.5 * fly;
      p.w = max(p.w, fly * 0.85);
    } else {
      vec2 d = B.xy - A.xy;
      float bend = hs - 0.5; // a whole strand bends as one, so it stays a line
      p.xy += vec2(-d.y, d.x) / max(length(d), 1.0) * min(length(d), 420.0) * bend * uSwing * fly;
      p.z -= fly * hs * 0.9; // towards the viewer on the way
      p.w = max(p.w, fly * 0.55);
    }
  }
  gl_Position = clip(push(p.xyz));
  gl_PointSize = max(1.0, uSize * uDpr * (0.75 + clamp(p.w, 0.2, 1.4) * 0.5 + fly * hs * 0.4));
  vAlpha = min(1.0, p.w);
  if (vAlpha < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const POINT_FRAG = `#version 300 es
precision mediump float;
uniform vec3 uColor; in float vAlpha; out vec4 o;
void main() { float a = vAlpha; o = vec4(uColor * a, a); }`;

const LINE_VERT = `${COMMON}
layout(location=0) in vec4 aFrom; layout(location=1) in vec4 aTo; // w = where the segment starts / ends along the drawing
layout(location=4) in vec3 aStyle; // part, width, strength
uniform vec4 uXf; uniform vec2 uRot, uWindow, uDepth; uniform vec3 uCam; uniform float uWidth, uReveal;
uniform vec4 uParts[${PARTS}]; uniform float uAlphas[${PARTS}];
out float vAlpha; flat out float vInk;
void main() {
  int k = int(aStyle.x + 0.5);
  vInk = step(1.5, aStyle.z);
  float span = max(aTo.w - aFrom.w, 1e-6);
  float s = clamp((uWindow.x - aFrom.w) / span, 0.0, 1.0), e = clamp((uWindow.y - aFrom.w) / span, 0.0, 1.0);
  vec3 qa = mix(aFrom.xyz, aTo.xyz, s), qb = mix(aFrom.xyz, aTo.xyz, e);
  vec3 ra = turn(qa, uParts[k], uCam, uRot), rb = turn(qb, uParts[k], uCam, uRot);
  bool hidden = e <= s || (ra.z < NEAR && rb.z < NEAR);
  // Cut lines that pass the viewer where they pass.
  if (ra.z < NEAR) ra = mix(ra, rb, (NEAR - ra.z) / (rb.z - ra.z));
  else if (rb.z < NEAR) rb = mix(rb, ra, (NEAR - rb.z) / (ra.z - rb.z));
  vec3 a = flat2(ra, uXf), b = flat2(rb, uXf);
  vec2 pa = push(a), pb = push(b), d = pb - pa;
  float l = length(d);
  vec2 dir = l > 0.0 ? d / l : vec2(0.0);
  float side = float(gl_VertexID & 1) * 2.0 - 1.0, end = float(gl_VertexID >> 1);
  gl_Position = hidden ? vec4(2.0, 2.0, 2.0, 1.0) : clip(mix(pa, pb, end) + vec2(-dir.y, dir.x) * side * max(uWidth, aStyle.y) * 0.5);
  float z = mix(ra.z, rb.z, end);
  vAlpha = clamp(uDepth.x - z * uDepth.y, 0.1, 1.0) * min(aStyle.z, 1.0) * uAlphas[k]
    * (1.0 - smoothstep(uReveal - 0.12, uReveal, mix(qa.x, qb.x, end))) * smoothstep(NEAR, NEAR + 0.7, z);
}`;

const LINE_FRAG = `#version 300 es
precision mediump float;
uniform vec3 uColor, uInk; uniform float uAlpha; in float vAlpha; flat in float vInk; out vec4 o;
void main() { float a = vInk > 0.5 ? uAlpha : vAlpha * uAlpha; o = vec4(mix(uColor, uInk, vInk) * a, a); }`;

/** One person per team. */
const TEAMS = 5000;

/** The pen (pen.ts): every line and face is one four-cornered shape in pixels. */
const PEN_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aAB; layout(location=1) in vec4 aCD; layout(location=2) in vec4 aColor;
uniform vec2 uView; out vec4 vColor;
void main() {
  int i = gl_VertexID;
  vec2 p = i == 0 ? aAB.xy : i == 1 ? aAB.zw : i == 2 ? aCD.zw : aCD.xy;
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  vColor = vec4(aColor.rgb * aColor.a, aColor.a);
}`;
const PEN_FRAG = `#version 300 es
precision mediump float;
in vec4 vColor; out vec4 o;
void main() { o = vColor; }`;
const PEN_FLOATS = 12;

type Uniforms = Record<string, WebGLUniformLocation | null>;
interface Program { program: WebGLProgram; u: Uniforms }
interface Mesh { points: WebGLBuffer; lines: WebGLBuffer; segments: number }
interface Placement {
  /** x, y, scale x, scale y (px) */
  xf: Transform;
  rot: [number, number];
  pose: Pose;
  depth: readonly [number, number];
}

const FLAT: Pose = {
  parts: Float32Array.from({ length: PARTS * 4 }, (_, i) => (i % 4 === 2 ? 1 : 0)),
  alpha: new Float32Array(PARTS).fill(1),
  cam: [0, 0, 0],
  reveal: 1e5, // never: these are pixels
  trace: 0,
};
const plain = (xf: Transform): Placement => ({ xf, rot: [0, 0], pose: FLAT, depth: [0.95, 0] });
const IDLE = plain([0, 0, 0, 0]);
const POINT_FLOATS = 9, LINE_FLOATS = 11;

/**
 * Spreads the points along a form's lines. A hero form is spread by how long
 * its lines are on screen, so what is near and visible gets the points, and
 * then dealt out in strands from left to right: point n is in much the same
 * part of the screen in every form, and a morph rearranges the drawing where
 * it stands instead of throwing it across the page. A form the line draws
 * (`inOrder`) keeps its points in drawing order instead.
 */
function pointData(form: Form | HeroForm, count: number, inOrder = false): Float32Array {
  const hero = 'pose' in form ? form : null;
  const pose = hero?.pose(inOrder ? 1 : 0.5);
  const all: Segment[] = form.segments.filter((s) => (s[4] ?? 1) >= 0.5);
  const len = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const weight = all.map(([a, b, part = 0]) => {
    if (!hero || !pose) return len(a, b);
    const p = turned(a, part, pose, hero.view.ry, hero.view.rx), q = turned(b, part, pose, hero.view.ry, hero.view.rx);
    if (Math.min(p[2], q[2]) < -2.6) return 0;
    const [u, v] = [flatten(p), flatten(q)];
    const x = (u[0] + v[0]) / 2, y = (u[1] + v[1]) / 2;
    return Math.abs(x) > 1.75 || Math.abs(y) > 1.15 ? 0 : Math.hypot(u[0] - v[0], u[1] - v[1]) * (0.4 + depthAlpha(hero, (p[2] + q[2]) / 2));
  });
  const total = weight.reduce((a, b) => a + b, 0);
  const rows: number[][] = [];
  for (let i = 0, k = 0, sum = 0; i < count; i++) {
    const t = ((i + 0.5) / count) * total;
    while (k < all.length - 1 && sum + weight[k]! < t) sum += weight[k++]!;
    const [a, b, part = 0] = all[k]!;
    rows.push([...a, weight[k] ? (t - sum) / weight[k]! : 0, ...b, len(a, b), part]);
  }
  if (hero && pose && !inOrder) {
    const strands = Array.from({ length: Math.ceil(count / 50) }, (_, i) => rows.slice(i * 50, i * 50 + 50));
    const x = (s: number[][]) => {
      const m = s[Math.floor(s.length / 2)]!;
      return flatten(turned([m[0]!, m[1]!, m[2]!], m[8]!, pose, hero.view.ry, hero.view.rx))[0];
    };
    return Float32Array.from(strands.map((s) => [x(s), s] as const).sort((a, b) => a[0] - b[0]).flatMap(([, s]) => s.flat()));
  }
  return Float32Array.from(rows.flat());
}

function lineData(segments: Segment[]): Float32Array {
  const along = progressAlong(segments);
  const out = new Float32Array(segments.length * LINE_FLOATS);
  segments.forEach(([a, b, part = 0, width = 1, strength = 1], i) => out.set([...a, along[i]!, ...b, along[i + 1]!, part, width, strength], i * LINE_FLOATS));
  return out;
}

interface Drawing {
  /** `delta`: milliseconds since the last one. */
  frame(delta: number): void;
  layout(): void;
  destroy(): void;
}

const IDLE_BOX: Box = { x: 0, y: 0, w: 0, h: 0 };
const NO_PATH: number[][] = [];

export async function createDrawing(canvas: HTMLCanvasElement, touch: boolean): Promise<Drawing | null> {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!context) return null;
  const gl = context;

  const COUNT = touch ? 1500 : 5000;
  const DPR_MAX = touch ? 1.5 : 1.75;
  const root = document.documentElement;

  // ---------- programs and buffers ----------
  // Asking whether a program is linked holds the page until it is, 75 ms and
  // more on a first visit. All four are started at once and compiled beside
  // the page; the drawing waits for the first two before it asks.
  const beside = gl.getExtension('KHR_parallel_shader_compile');
  function start(vert: string, frag: string): WebGLProgram {
    const program = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    return program;
  }
  const linked = async (program: WebGLProgram) => {
    while (beside && !gl.isContextLost() && !gl.getProgramParameter(program, beside.COMPLETION_STATUS_KHR)) await new Promise((next) => setTimeout(next, 16));
  };
  function finish(program: WebGLProgram): Program {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(`drawing shader: ${gl.getProgramInfoLog(program)}`);
    const u: Uniforms = {};
    const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) ?? 0;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(program, i)!.name;
      u[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
    }
    return { program, u };
  }
  function buffer(data: Float32Array): WebGLBuffer {
    const b = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  }
  const mesh = (form: Form | HeroForm, inOrder = false): Mesh => ({
    points: buffer(pointData(form, COUNT, inOrder)),
    lines: buffer(lineData(form.segments)),
    segments: form.segments.length,
  });
  const boldMesh = (segments: Segment[]): Mesh => ({ points: buffer(new Float32Array(0)), lines: buffer(lineData(segments)), segments: segments.length });
  /** Built when it is first needed, so nothing is prepared for a scene nobody reaches. */
  function lazy<T>(make: () => T): () => T {
    let made: T | undefined;
    return () => (made ??= make());
  }

  const [pointsStarted, linesStarted, penStarted, crowdStarted] = [start(POINT_VERT, POINT_FRAG), start(LINE_VERT, LINE_FRAG), start(PEN_VERT, PEN_FRAG), start(CROWD_VERT, CROWD_FRAG)];
  await linked(pointsStarted);
  await linked(linesStarted);
  if (gl.isContextLost()) return null;
  const points = finish(pointsStarted), lines = finish(linesStarted);
  const crowd = lazy(() => finish(crowdStarted));
  let narrow = window.innerWidth < 768;
  let heroForms = heroFormsFor(narrow);
  let heroMeshes = heroForms.map((f) => mesh(f));
  let heroTraces = heroForms.map((f) => boldMesh(f.trace));
  const trail = trailForms.map(({ form }) => ({ mesh: lazy(() => mesh(form, true)), trace: lazy(() => boldMesh(form.trace)) }));
  const work = projects.map(({ id }) => {
    const { wide, tall } = projectForms[id]!;
    return { wide: { form: wide, mesh: lazy(() => mesh(wide, true)) }, tall: { form: tall, mesh: lazy(() => mesh(tall, true)) } };
  });
  const penProgram = lazy(() => finish(penStarted));
  const penBuffer = gl.createBuffer()!;
  const seats = crowdData(TEAMS), seatBuffer = lazy(() => buffer(seats));
  /** Proof's 5,000 people start as points on the lines of the last project's drawing. */
  const teams = lazy(() => buffer(pointData(work[work.length - 1]!.wide.form, TEAMS, true)));
  const joints = gl.createBuffer()!; // the stretches of line between drawings, rewritten as they move

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // premultiplied

  /** Attributes 0–3 are segment ends, 4 and 5 the part (and style) they belong to. */
  function attributes(b: WebGLBuffer, first: number, extra: number, floats: number, divisor: number) {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const set = (i: number, size: number, offset: number) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, floats * 4, offset * 4);
      gl.vertexAttribDivisor(i, divisor);
    };
    set(first, 4, 0);
    set(first + 1, 4, 4);
    set(extra, floats - 8, 8);
  }

  // ---------- DOM ----------
  const find = (name: string) => document.querySelector<HTMLElement>(`[data-draw="${name}"]`);
  const heroSlots = [0, 1, 2].map((i) => find(`hero-${i}`));
  const heroSlot = heroSlots[0] ?? null;
  const heroHost = heroSlot?.closest<HTMLElement>('[data-draw-host]') ?? null;
  const heroScene = heroSlot?.closest<HTMLElement>('[data-scene]') ?? null;
  const hosts = [...document.querySelectorAll<HTMLElement>('[data-draw-host]')];
  const trailSlots = trailForms.map((_, i) => find(`trail-${i}`));
  const aboutScene = trailSlots[0]?.closest<HTMLElement>('[data-scene]') ?? null;
  const gapMarks = [...document.querySelectorAll<HTMLElement>('[data-trail-gap]')];
  const workScenes = projects.map(({ id }) => document.getElementById(`project-${id}`));
  const proofStage = document.querySelector<HTMLElement>('[data-proof-stage]');
  const proofSection = proofStage?.closest<HTMLElement>('section') ?? null;
  const proofPodiums = [0, 1].map((i) => document.querySelector<HTMLElement>(`[data-proof-podium="${i}"]`));
  const roadStage = document.querySelector<HTMLElement>('[data-road-stage]');
  /**
   * The scenes after Journey, each drawn with the pen alone. A scene starts
   * exactly where the one before it ends, on the same screen: from then on the
   * earlier one is not drawn. `alive`: it goes on moving while the scroll rests.
   * `dark`: how far the light theme has gone dark (0–1).
   */
  const shapes = thinkingPosts.map((p) => p.imageShape);
  const sheets = [
    { name: 'house', run: () => HOUSE_RUN, alive: (y: number) => y > 1.34, draw: (st: Stage, y: number) => drawHouse(pen, st, houseAt(y), life) },
    { name: 'mobile', run: mobileRun, alive: () => true, draw: (st: Stage, y: number, dt: number) => drawMobile(pen, st, y, dt, shapes) },
    { name: 'rig', run: rigRun, alive: () => false, dark: (y: number, narrow: boolean) => rigAt(y, narrow).dark, draw: (st: Stage, y: number) => drawRig(pen, st, y, rig.places, shapes) },
    { name: 'city', run: () => CITY_RUN, alive: () => true, dark: (y: number) => cityAt(y).dark, draw: (st: Stage, y: number, dt: number) => drawCity(pen, st, cityAt(y), page.paper[0] < 0.5, life, dt) },
  ].map((s) => {
    const stage = document.querySelector<HTMLElement>(`[data-${s.name}-stage]`);
    return { ...s, stage, scene: stage?.closest<HTMLElement>('[data-scene]') ?? null };
  });
  let workSlots: { el: HTMLElement; tall: boolean }[] = [];
  let pinned = false; // the laptop version: held scenes, and the line between them
  let host: HTMLElement | null = null;
  let width = 0, height = 0;
  let screen = 0, dpr = 1; // the screen's own pixel ratio, and the one drawn at (see layout)
  type Rgb = [number, number, number];
  let color: Rgb = [0, 0, 0], inkColor: Rgb = [0, 0, 0];
  type Palette = Record<Ink, Rgb>;
  const palette = (el: Element): Palette => {
    const read = (name: string): Rgb => {
      const [r = 0, g = 0, b = 0] = getComputedStyle(el).getPropertyValue(name).trim().split(/\s+/).map(Number);
      return [r / 255, g / 255, b / 255];
    };
    return { accent: read('--accent'), ink: read('--ink'), signal: read('--signal'), paper: read('--paper'), surface: read('--surface'), shade: [11 / 255, 31 / 255, 51 / 255] };
  };
  let page = palette(root), dark = page;
  /** The page's colours, some of the way to the dark ones. */
  const dimmed = (t: number): Palette => {
    if (t <= 0) return page;
    if (t >= 1) return dark;
    return Object.fromEntries((Object.keys(page) as Ink[]).map((k) => [k, page[k].map((v, i) => lerp(v, dark[k][i]!, t))])) as Palette;
  };
  let dirty = true;

  // The few points nearest the viewer have a canvas of their own, over the page.
  const front = heroHost?.querySelector<HTMLCanvasElement>('[data-draw-front]') ?? null;
  const ink = front?.getContext('2d') ?? null;
  /** The name's letters and the small text, which those points stay clear of. */
  let quiet: Box[] = [];

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const w = Math.round(width * dpr), h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    dirty = true;
  }

  /**
   * When each stretch of line and each drawing on it happens, in scroll
   * pixels: line 0, About, line 1, Software, line 2, Security, line 3, AI,
   * line 4 (which ends as the first project starts).
   */
  let cues: [number, number][] = [];
  function cue() {
    cues = [];
    if (!pinned || !heroScene || !aboutScene || trailSlots.some((s) => !s) || !workScenes[0]) return;
    const vh = window.innerHeight;
    const top = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
    const heroEnd = top(heroScene) + heroScene.offsetHeight - vh, run = heroEnd - top(heroScene);
    const marks: number[] = [heroEnd - run * 0.035, top(aboutScene) - vh * 0.3, top(aboutScene) + aboutScene.offsetHeight - vh * 1.04];
    for (const slot of trailSlots.slice(1)) marks.push(top(slot!) - vh * 0.72, top(slot!) + slot!.offsetHeight / 2 - vh * 0.45);
    marks.push(top(workScenes[0]) - vh * WORK_LEAD);
    for (let i = 1; i < marks.length; i++) marks[i] = Math.max(marks[i]!, marks[i - 1]! + 60);
    cues = marks.slice(1).map((end, i) => [marks[i]!, end]);
  }

  function layout() {
    if (screen !== window.devicePixelRatio) {
      screen = window.devicePixelRatio;
      dpr = Math.min(screen || 1, DPR_MAX);
    }
    pinned = !touch && isPinned();
    root.dataset.trail = pinned ? 'gl' : 'svg';
    workSlots = projects.map(({ id }) => {
      const wide = find(`work-${id}`), tall = find(`work-${id}-tall`);
      return wide && wide.offsetWidth > 0 ? { el: wide, tall: false } : { el: tall ?? wide!, tall: true };
    });
    if (narrow !== window.innerWidth < 768) {
      narrow = !narrow;
      for (const m of [...heroMeshes, ...heroTraces]) {
        gl.deleteBuffer(m.points);
        gl.deleteBuffer(m.lines);
      }
      heroForms = heroFormsFor(narrow);
      heroMeshes = heroForms.map((f) => mesh(f));
      heroTraces = heroForms.map((f) => boldMesh(f.trace));
    }
    resize();
    cue();
    if (heroHost) {
      const h = heroHost.getBoundingClientRect();
      const letters = [...heroHost.querySelectorAll('h1 > span')].map((el) => {
        const range = document.createRange(); // the letters, not the full-width line they stand on
        range.selectNodeContents(el);
        const r = range.getBoundingClientRect();
        return { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height };
      });
      quiet = [...letters, ...[...heroHost.querySelectorAll<HTMLElement>('.quiet')].map((el) => boxOf(el, h.left, h.top))];
      if (front) {
        const d = Math.min(dpr, 1.5);
        front.width = Math.round(h.width * d);
        front.height = Math.round(h.height * d);
        ink?.setTransform(d, 0, 0, d, 0, 0);
      }
    }
  }

  let paper = '';
  function readColor() {
    paper = `rgb(${getComputedStyle(root).getPropertyValue('--paper').trim()})`;
    page = palette(root);
    color = page.accent;
    inkColor = page.ink;
    if (proofSection) dark = palette(proofSection);
    dirty = true;
  }
  const themeWatcher = new MutationObserver(readColor);
  themeWatcher.observe(root, { attributes: true, attributeFilter: ['class'] });
  readColor();

  // ---------- pointer: a heavy, critically damped follower ----------
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, on: 0, seen: false };
  function onPointer(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    ptr.tx = e.clientX;
    ptr.ty = e.clientY;
    if (!ptr.seen) {
      ptr.seen = true;
      ptr.x = ptr.tx;
      ptr.y = ptr.ty;
    }
  }
  if (!touch) window.addEventListener('pointermove', onPointer, { passive: true });

  function movePointer(dt: number): boolean {
    if (!ptr.seen) return false;
    const w = 7.5; // rad/s: catches up in about half a second
    for (const [p, t, v] of [['x', 'tx', 'vx'], ['y', 'ty', 'vy']] as const) {
      const a = w * w * (ptr[t] - ptr[p]) - 2 * w * ptr[v];
      ptr[v] += a * dt;
      ptr[p] += ptr[v] * dt;
    }
    ptr.on += (1 - ptr.on) * Math.min(1, dt * 2);
    return Math.abs(ptr.vx) + Math.abs(ptr.vy) > 0.5;
  }

  const boxOf = (el: HTMLElement, ox: number, oy: number): Box => {
    const r = el.getBoundingClientRect();
    return { x: r.left - ox, y: r.top - oy, w: r.width, h: r.height };
  };

  // ---------- drawing ----------
  function setLines(at: Placement, alpha: number) {
    const { program, u } = lines;
    gl.useProgram(program);
    gl.uniform2f(u.uView!, width, height);
    gl.uniform4f(u.uPtr!, ptr.x, ptr.y, 170, 26 * ptr.on);
    gl.uniform4f(u.uXf!, ...at.xf);
    gl.uniform2f(u.uRot!, ...at.rot);
    gl.uniform2f(u.uDepth!, ...at.depth);
    gl.uniform3f(u.uCam!, ...at.pose.cam);
    gl.uniform1f(u.uReveal!, at.pose.reveal);
    gl.uniform4fv(u.uParts!, at.pose.parts);
    gl.uniform1fv(u.uAlphas!, at.pose.alpha);
    gl.uniform1f(u.uWidth!, Math.max(1, 1 / dpr));
    gl.uniform3f(u.uColor!, ...color);
    gl.uniform3f(u.uInk!, ...inkColor);
    gl.uniform1f(u.uAlpha!, alpha);
    for (const i of [2, 3, 5]) gl.disableVertexAttribArray(i);
  }
  function drawLines(m: Mesh, at: Placement, from: number, to: number, alpha: number) {
    if (to <= from || alpha <= 0) return;
    setLines(at, alpha);
    gl.uniform2f(lines.u.uWindow!, from, to);
    attributes(m.lines, 0, 4, LINE_FLOATS, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.segments);
  }
  /** A stretch of the line between two drawings, up to `to`. */
  function drawJoint(path: number[][], to: number) {
    if (to <= 0) return;
    const total = path[path.length - 1]![2]! || 1;
    const data = new Float32Array((path.length - 1) * LINE_FLOATS);
    for (let i = 1; i < path.length; i++) {
      const [ax, ay, as] = path[i - 1]!, [bx, by, bs] = path[i]!;
      data.set([ax!, ay!, 0, as! / total, bx!, by!, 0, bs! / total, 0, 3.4, 1], (i - 1) * LINE_FLOATS);
    }
    setLines(plain([0, 0, 1, 1]), 1);
    gl.uniform2f(lines.u.uDepth!, 1, 0);
    gl.uniform2f(lines.u.uWindow!, 0, to);
    gl.bindBuffer(gl.ARRAY_BUFFER, joints);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    attributes(joints, 0, 4, LINE_FLOATS, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, path.length - 1);
  }

  interface Move {
    order?: number;
    swing?: number;
    flow?: number;
    size?: number;
    /** The points travel this line from one form to the other. */
    path?: number[][];
    /** The points start scattered over this box instead of on a form. */
    scatter?: Box;
  }
  function drawPoints(a: Mesh, b: Mesh, at: Placement, to: Placement, p: number, { order = 1, swing = 0.12, flow = 0, size = 1.7, path = NO_PATH, scatter }: Move) {
    const { program, u } = points;
    gl.useProgram(program);
    gl.uniform2f(u.uView!, width, height);
    gl.uniform4f(u.uPtr!, ptr.x, ptr.y, 170, 26 * ptr.on);
    for (const [k, { xf, rot, pose, depth }] of [['A', at], ['B', to]] as const) {
      gl.uniform4f(u[`uXf${k}`]!, ...xf);
      gl.uniform2f(u[`uRot${k}`]!, ...rot);
      gl.uniform2f(u[`uDepth${k}`]!, ...depth);
      gl.uniform3f(u[`uCam${k}`]!, ...pose.cam);
      gl.uniform4fv(u[`uParts${k}`]!, pose.parts);
      gl.uniform1fv(u[`uAlpha${k}`]!, pose.alpha);
    }
    gl.uniform2f(u.uReveal!, at.pose.reveal, to.pose.reveal);
    gl.uniform1i(u.uLoose!, scatter ? 1 : 0);
    gl.uniform1f(u.uP!, p);
    gl.uniform1f(u.uOrder!, order);
    gl.uniform1f(u.uSwing!, swing);
    gl.uniform1f(u.uCount!, COUNT);
    gl.uniform1f(u.uFlow!, flow);
    gl.uniform1f(u.uSize!, size);
    gl.uniform1f(u.uDpr!, dpr);
    const s = scatter ?? IDLE_BOX;
    gl.uniform4f(u.uScatter!, s.x, s.y, s.w, s.h);
    const steps = path.slice(0, PATH_MAX);
    gl.uniform1i(u.uPathLen!, steps.length);
    if (steps.length) gl.uniform3fv(u.uPath!, Float32Array.from(steps.flat()));
    gl.uniform3f(u.uColor!, ...color);
    attributes(a.points, 0, 4, POINT_FLOATS, 0);
    attributes(b.points, 2, 5, POINT_FLOATS, 0);
    gl.drawArrays(gl.POINTS, 0, COUNT);
  }

  // ---------- the pen ----------
  let strokes = new Float32Array(PEN_FLOATS * 4096), used = 0, inks: Palette = page;
  const put = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, ink: Ink, alpha: number) => {
    if (alpha <= 0.004) return;
    if (used + PEN_FLOATS > strokes.length) {
      const more = new Float32Array(strokes.length * 2);
      more.set(strokes);
      strokes = more;
    }
    const c = inks[ink], o = strokes;
    let i = used;
    o[i++] = ax; o[i++] = ay; o[i++] = bx; o[i++] = by; o[i++] = cx; o[i++] = cy; o[i++] = dx; o[i++] = dy;
    o[i++] = c[0]; o[i++] = c[1]; o[i++] = c[2]; o[i++] = Math.min(1, alpha);
    used = i;
  };
  const pen: Pen = {
    quad: put,
    line(ax, ay, bx, by, w, ink, alpha) {
      const l = Math.hypot(bx - ax, by - ay);
      if (l < 1e-4) return;
      const nx = ((by - ay) / l) * w * 0.5, ny = ((ax - bx) / l) * w * 0.5;
      put(ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny, ink, alpha);
    },
  };
  /** Draws with the pen, in one palette, inside one box of the page. */
  function withPen(b: Box, colors: Palette, draw: () => void) {
    used = 0;
    inks = colors;
    draw();
    if (!used) return;
    const { program, u } = penProgram();
    gl.useProgram(program);
    gl.uniform2f(u.uView!, width, height);
    gl.bindBuffer(gl.ARRAY_BUFFER, penBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, strokes.subarray(0, used), gl.DYNAMIC_DRAW);
    [0, 1, 2].forEach((i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, PEN_FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    });
    for (const i of [3, 4, 5]) gl.disableVertexAttribArray(i);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.round(b.x * dpr), Math.round((height - b.y - b.h) * dpr), Math.round(b.w * dpr), Math.round(b.h * dpr));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used / PEN_FLOATS);
    gl.disable(gl.SCISSOR_TEST);
  }

  let known: { size: string; gone: HallPlan['gone'] } | null = null;
  /** Proof's hall, where the sheet has moved it. Who has left their place is looked up once for every size of screen. */
  function planHall(stage: Box, s: ProofState, narrow: boolean): HallPlan {
    const hall = { ...stage, x: stage.x - s.camera[0] * stage.w, y: stage.y - s.camera[1] * stage.h };
    const boxes = proofPodiums.map((el) => boxOf(el!, touch && host ? host.getBoundingClientRect().left : 0, touch && host ? host.getBoundingClientRect().top : 0));
    const size = [stage, ...boxes].map((b) => `${Math.round(b.w)} ${Math.round(b.h)}`).join();
    const plan = hallPlan(pen, hall, boxes, narrow, seats, s.push, known?.size === size ? known.gone : undefined);
    known = { size, gone: plan.gone };
    return plan;
  }
  /** Proof's crowd. `from`: where the last project's drawing is, if they come from there. */
  function setCrowd(stage: Box, from: Transform | null, s: ProofState, { together, audiences, gone }: HallPlan) {
    const { program, u } = crowd();
    gl.useProgram(program);
    const all = [{ shot: together.shot, hall: together.hall, from: -together.half, to: together.half }, ...audiences];
    gl.uniform2f(u.uView!, width, height);
    gl.uniform1f(u.uDpr!, dpr);
    gl.uniform1f(u.uPeople!, TEAMS);
    gl.uniform4f(u.uXf!, ...(from ?? ([0, 0, 0, 0] as const)));
    gl.uniform1f(u.uGather!, touch ? 1 : range(stage.y, window.innerHeight * (from ? 1 : 0.75), 0));
    gl.uniform1f(u.uSplit!, s.split);
    gl.uniform4fv(u.uShot!, all.flatMap(({ shot: q }) => [q.cx, q.horizon, q.lift, q.focal]));
    gl.uniform2fv(u.uHall!, all.flatMap(({ hall }) => [hall.near, hall.far]));
    gl.uniform2fv(u.uStrip!, all.flatMap((a) => [a.from, a.to]));
    gl.uniform4fv(u.uPodium!, audiences.flatMap(({ podium: p }) => [p.x, p.z, p.half, p.front]));
    gl.uniform1f(u.uAisle!, audiences[0].aisle);
    gl.uniform2f(u.uPush!, audiences[0].push, audiences[1].push);
    gl.uniform4fv(u.uCast!, castData);
    gl.uniform2fv(u.uFade!, audiences.flatMap((a) => a.fade));
    gl.uniform2f(u.uWave!, ...s.wave);
    gl.uniform2f(u.uLight!, ...s.light);
    // Nobody has left before the second podium and I are there to be seen.
    gl.uniform4f(u.uGone!, ...(gone.map((n, i) => ((i % 2 ? s.stand : s.turn)[i >> 1]! >= 1 ? n : -1)) as [number, number, number, number]));
    const edge = proofSection!.getBoundingClientRect().top - (touch && host ? host.getBoundingClientRect().top : 0);
    gl.uniform1f(u.uEdge!, touch ? 1e6 : (height - edge) * dpr);
    gl.uniform3f(u.uPaper!, ...dark.paper);
    gl.uniform3f(u.uAccent!, ...dark.accent);
    gl.uniform3f(u.uPage!, ...color);
  }
  /** Some of the crowd, from the back: rows are drawn furthest first, so whoever is in front covers the rest. */
  function drawCrowd(from: number, to: number) {
    gl.useProgram(crowd().program);
    const set = (i: number, b: WebGLBuffer, floats: number, offset: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, floats * 4, (from * floats + offset) * 4);
      gl.vertexAttribDivisor(i, 1);
    };
    set(0, teams(), POINT_FLOATS, 0);
    set(1, teams(), POINT_FLOATS, 4);
    set(2, seatBuffer(), 4, 0);
    for (const i of [3, 4, 5]) gl.disableVertexAttribArray(i);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
  }

  // ---------- nearest the viewer ----------
  const DOTS = touch ? 14 : 26;
  const seed = (n: number) => {
    const v = Math.sin(n * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  /** Where dot i is on a form: x, y (px), strength. */
  function dotAt(form: HeroForm, at: Placement, i: number, t: number): [number, number, number] {
    const { part, path: line } = form.front[i % form.front.length]!;
    const u = (seed(i) + t * (0.5 + seed(i + 99) * 0.5)) % 1;
    const f = u * (line.length - 1), k = Math.min(line.length - 2, Math.floor(f)), a = line[k]!, b = line[k + 1]!;
    const q: Vec3 = [lerp(a[0], b[0], f - k), lerp(a[1], b[1], f - k), lerp(a[2], b[2], f - k)];
    const r = turned(q, part, at.pose, at.rot[0], at.rot[1]);
    if (r[2] < -PERSPECTIVE + 0.3 || q[0] > at.pose.reveal) return [0, 0, 0];
    const [x, y] = flatten(r);
    return [at.xf[0] + x * at.xf[2], at.xf[1] + y * at.xf[3], Math.min(1, Math.sin(u * Math.PI) * 4)];
  }
  function drawFront(a: number, b: number, A: Placement, B: Placement, p: number, t: number) {
    if (!ink || !front || !heroHost) return;
    ink.clearRect(0, 0, front.clientWidth, front.clientHeight);
    const h = boxOf(heroHost, touch && host ? host.getBoundingClientRect().left : 0, touch && host ? host.getBoundingClientRect().top : 0);
    const accent = `rgb(${color.map((c) => Math.round(c * 255)).join(' ')})`;
    for (let i = 0; i < DOTS; i++) {
      const go = smooth(clamp01(p * 1.5 - seed(i + 7) * 0.5));
      const from = dotAt(heroForms[a]!, A, i, t), to = go > 0 ? dotAt(heroForms[b]!, B, i, t) : from;
      const x = lerp(from[0], to[0], go) - h.x, y = lerp(from[1], to[1], go) - h.y;
      // Gone before it reaches a letter of the name or any small text.
      let clear = 1;
      for (const q of quiet) {
        const dx = Math.max(q.x - x, 0, x - q.x - q.w), dy = Math.max(q.y - y, 0, y - q.y - q.h);
        clear = Math.min(clear, range(Math.hypot(dx, dy), 10, 34));
      }
      if (clear <= 0) continue;
      ink.globalAlpha = lerp(from[2], to[2], go) * clear;
      // A rim of paper lifts it off the lines behind.
      const size = (touch ? 3 : 4.5) + seed(i + 31) * (touch ? 2 : 5), rim = size + (touch ? 2.5 : 4);
      ink.fillStyle = paper;
      ink.fillRect(x - rim / 2, y - rim / 2, rim, rim);
      ink.fillStyle = accent;
      ink.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }

  /** Touch: put the canvas in the scene nearest the middle of the screen. */
  function chooseHost() {
    const mid = window.innerHeight / 2;
    let best: HTMLElement | null = null, bestD = Infinity;
    for (const h of hosts) {
      const r = h.getBoundingClientRect();
      if (!r.width) continue;
      const d = r.top > mid ? r.top - mid : r.bottom < mid ? mid - r.bottom : 0;
      // Of two scenes on the same screen, the later one, once it has started.
      if (d < bestD || (d === 0 && r.top < 1)) {
        bestD = d;
        best = h;
      }
    }
    if (best && best !== host) {
      host = best;
      host.prepend(canvas);
      resize();
    }
    return bestD < window.innerHeight * 1.5;
  }

  let flow = 0, life = 0;
  let last = '';
  let slow = 0, pace = 16, before = 0; // frames that were late, how long they take, and took at full resolution
  let rest = '', since = 0;
  let cleared = false;
  let started = false;

  function frame(deltaMs: number) {
    if (gl.isContextLost()) return;
    const dt = Math.min(0.033, deltaMs / 1000);
    if (touch && !chooseHost()) return;

    if (screen !== window.devicePixelRatio) layout(); // zoomed, or on another screen

    // Late frames for half a second: drop the pixel ratio a step. If that did
    // not help, the browser is holding the frames back (to save power): undo it.
    slow = deltaMs > 21 && deltaMs < 200 ? slow + 1 : Math.max(0, slow - 0.5);
    if (deltaMs < 200) pace += (deltaMs - pace) * 0.1;
    if (slow > 30 && before >= 0) {
      const full = Math.min(screen, DPR_MAX);
      if (dpr >= full) before = pace;
      if (dpr > 1) dpr = Math.max(1, dpr - 0.25);
      else {
        if (pace > before * 0.85) dpr = Math.max(1, full);
        before = -1;
      }
      slow = 0;
      resize();
    }

    const origin = touch && host ? host.getBoundingClientRect() : { left: 0, top: 0 };
    const vh = window.innerHeight, scrollY = window.scrollY;
    const box = (el: HTMLElement) => boxOf(el, origin.left, origin.top);
    const seen = (b: Box) => b.y < height + 40 && b.y + b.h > -40;
    const pointerMoving = movePointer(dt);
    const hx = ptr.on * (ptr.x / Math.max(1, width) - 0.5), hy = ptr.on * (ptr.y / Math.max(1, height) - 0.5);
    const r = (n: number) => n.toFixed(2);

    let drew = '';
    const paint = (key: string, fn: () => void) => {
      drew = key;
      if (key === last && !dirty) return;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      fn();
      last = key;
      dirty = false;
      cleared = false;
    };

    const heroAt = (i: number): Placement => {
      const f = heroForms[i]!, turn = (score.hero - i) * 0.16;
      return { xf: fitForm(f, box(heroSlots[i]!), f.fit), rot: [f.view.ry + turn + hx * 0.12, f.view.rx - hy * 0.08], pose: f.pose(score.act[i]!), depth: f.depth };
    };
    /** A hero form's lines, with its bold line on top. */
    const drawForm = (i: number, at: Placement, alpha: number) => {
      drawLines(heroMeshes[i]!, at, 0, 1, alpha);
      drawLines(heroTraces[i]!, { ...at, depth: [1, 0] }, 0, at.pose.trace, alpha);
    };
    const drawHero = () => {
      // Between two hero forms, or inside one with traffic moving on it.
      const a = Math.min(2, Math.floor(score.hero)), b = Math.min(2, a + 1), p = score.hero - a;
      const A = heroAt(a), B = heroAt(b);
      drawForm(a, A, 1 - range(p, 0, 0.55));
      if (p > 0) drawForm(b, B, range(p, 0.42, 0.95));
      drawPoints(heroMeshes[a]!, heroMeshes[b]!, A, B, p, { order: 0, swing: 0.6, flow, size: touch ? 1.5 : 1.7 });
      drawFront(a, b, A, B, p, flow * 0.7);
    };
    const workAt = (i: number): Placement => {
      const { el, tall } = workSlots[i]!;
      return plain(fitForm(work[i]![tall ? 'tall' : 'wide'].form, box(el), 'width'));
    };
    const workMesh = (i: number) => work[i]![workSlots[i]!.tall ? 'tall' : 'wide'].mesh();

    const onHero = touch ? !!host?.contains(heroSlot) : !!heroScene && heroScene.getBoundingClientRect().bottom > 0;
    const stage = proofStage && box(proofStage), roadBox = roadStage && box(roadStage);
    const showing = (el: HTMLElement | null, b: Box | null) => (touch ? !!el && !!host?.contains(el) : !!b && b.y < vh && b.y + b.h > 0);
    const inProof = showing(proofStage, stage), onRoad = showing(roadStage, roadBox);
    const held = sheets.flatMap((s, i) => {
      if (!s.stage || !s.scene) return [];
      const b = box(s.stage), y = screensInto(s.scene, s.run(window.innerWidth < 1024));
      return showing(s.stage, b) && (i === 0 || y >= 0) ? [{ ...s, b, y }] : [];
    }).slice(-1);

    // Over the dark background of Proof and Currently, under their words.
    if (!touch) canvas.style.zIndex = inProof || held.some((s) => s.name === 'rig' && rigAt(s.y, window.innerWidth < 1024).dark >= 1) ? '1' : '';
    if ((inProof && stage) || (onRoad && roadBox) || held.length) {
      // How far past its start a held scene is, in screens: also while it is scrolling off.
      const y = inProof ? screensInto(proofStage!.closest('[data-scene]')!, PROOF_RUN) : 0, j = onRoad ? screensInto(roadStage!.closest('[data-scene]')!, JOURNEY_RUN) : 0;
      const moving = held.some((s) => s.alive(s.y));
      const where = ['held', inProof && r(y * 99), onRoad && r(j * 99), r(stage?.y ?? 0), r(stage?.x ?? 0), width, height, ...held.map((s) => `${s.name} ${r(s.y * 99)} ${r(s.b.y)}`)].join();
      // At the end of the page people stay and read. Only water and lights move there, so half the frames will do.
      since += dt;
      const calm = where === rest && held.some((s) => s.name === 'city') && !plot.wanted && plot.t === 0;
      const step = calm && since < 0.03 ? 0 : since;
      if (step) since = 0;
      rest = where;
      if (moving) life += step;
      paint(`${where} ${moving && life.toFixed(4)}`, () => {
        if (inProof && stage) {
          const s = proofAt(y), narrow = window.innerWidth < 1024;
          // Laptop: the points come straight from the last project's drawing.
          const at = pinned && y < 0.1 ? workAt(work.length - 1) : null;
          if (at && seen(box(workSlots[work.length - 1]!.el))) drawLines(workMesh(work.length - 1), at, 0, 1, 0.95);
          const plan = planHall(stage, s, narrow);
          if (s.camera[1] < 1) {
            setCrowd(stage, at?.xf ?? null, s, plan);
            drawCrowd(0, plan.behind);
            if (s.stand[0] > 0) withPen(stage, dark, () => drawStands(pen, plan.places, s));
            drawCrowd(plan.behind, TEAMS);
          }
          if (y > 0) withPen(stage, dark, () => drawSheet(pen, { ...stage, narrow }, s, plan));
        }
        if (onRoad && roadBox) {
          const narrow = window.innerWidth < 1024;
          withPen(roadBox, page, () => drawJourney(pen, { ...roadBox, narrow }, journeyAt(j), roadAt(narrow), range(j, -1, -0.15)));
        }
        const narrow = window.innerWidth < 1024;
        for (const s of held) withPen(s.b, dimmed(s.dark?.(s.y, narrow) ?? 0), () => s.draw({ ...s.b, narrow }, s.y, step));
      });
    } else if (pinned && cues.length && scrollY > cues[0]![0]) {
      drawTrail();
    } else if (onHero && heroSlot) {
      flow += dt * 0.045;
      paint(r(flow * 1000), drawHero);
    } else if (!pinned && workSlots.length) {
      // One scene at a time: its points gather out of the empty box.
      const i = touch ? workSlots.findIndex(({ el }) => host?.contains(el)) : nearest(workSlots.map(({ el }) => box(el)));
      const b = i < 0 ? null : box(workSlots[i]!.el);
      if (b && seen(b)) {
        const p = score.work[i]!;
        paint(['work', i, r(p * 999), r(b.y), r(b.w)].join(), () => {
          const B = workAt(i), m = workMesh(i);
          drawPoints(m, m, IDLE, B, p, { size: 1.6, scatter: b });
          drawLines(m, B, 0, lineFront(p), 1);
        });
      }
    }

    if (!drew && !cleared) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      cleared = true;
      last = '';
    }
    // The still SVGs step aside only once there is a real frame to replace them.
    if (!started) {
      started = true;
      root.dataset.gl = 'on';
    }

    /** Laptop, from the hero's last moments to the end of Work. */
    function drawTrail() {
      const k = score.work.reduce((m, p, i) => (p > 0 ? i : m), -1);
      if (k > 0) {
        // Inside Work the next drawing is plotted over the one before, in place.
        const p = score.work[k]!, joint = jointPaths(undefined, undefined, k);
        paint(['swap', k, r(p * 999), r(scrollY), pointerMoving ? r(ptr.x + ptr.y) : ''].join(), () => {
          const A = workAt(k - 1), B = workAt(k);
          drawJoint(joint[4]!, 1);
          drawLines(workMesh(k - 1), A, range(p, 0.02, 0.6), 1, 1);
          drawPoints(workMesh(k - 1), workMesh(k), A, B, p, { order: 0.82, swing: 0.45 });
          drawLines(workMesh(k), B, 0, lineFront(p), 1);
        });
        return;
      }
      const at = (i: number) => range(scrollY, ...cues[i]!);
      // Which two drawings the points are between: 0 hero to About … 4 AI to the first project.
      let from = 4;
      while (from > 0 && at(from * 2) <= 0) from--;
      const reached = at(from * 2);
      const q = trailForms.map((_, i) => at(i * 2 + 1));
      const settled = k === 0 && score.work[0]! >= 1;
      if (!settled) flow += dt * 0.03;
      paint(['trail', r(scrollY), settled ? '' : r(flow * 1000), r(hx * 99), r(hy * 99)].join(), () => {
        const H = heroAt(2);
        const places = trailForms.map((t, i): Placement => ({
          xf: fitForm(t.form, box(trailSlots[i]!), t.form.fit),
          rot: [t.form.view.ry + hx * 0.1, t.form.view.rx - hy * 0.06],
          pose: t.form.pose(t.act(q[i]!)),
          depth: t.form.depth,
        }));
        const W = workAt(0), joint = jointPaths(H, places);
        if (onHero) {
          drawForm(2, H, 1);
          drawFront(2, 2, H, H, 0, flow * 0.7);
        }
        trailForms.forEach((t, i) => {
          if (!seen(box(trailSlots[i]!)) || at(i * 2) < 1) return;
          drawLines(trail[i]!.mesh(), places[i]!, 0, t.drawn(q[i]!), 1);
          drawLines(trail[i]!.trace(), { ...places[i]!, depth: [1, 0] }, 0, places[i]!.pose.trace, 1);
        });
        joint.forEach((path, i) => drawJoint(path, at(i * 2)));
        if (k === 0) drawLines(workMesh(0), W, 0, lineFront(score.work[0]!), 1);

        const A = from ? places[from - 1]! : H, B = from < 4 ? places[from]! : W;
        const a = from ? trail[from - 1]!.mesh() : heroMeshes[2]!, b = from < 4 ? trail[from]!.mesh() : workMesh(0);
        const drawn = reached < 1 ? 0 : from < 4 ? trailForms[from]!.drawn(q[from]!) : lineFront(score.work[0]!);
        drawPoints(a, b, A, B, reached * FLIGHT + drawn * (1 - FLIGHT), { path: joint[from], flow: from === 4 && reached >= 1 ? 0 : flow });
      });
    }
    /** `k`: the project on show, which the last stretch of line runs into. */
    function jointPaths(H = heroAt(2), places?: Placement[], k = 0): number[][][] {
      const forms = trailForms.map((t, i) => {
        const p: Placement = places?.[i] ?? { xf: fitForm(t.form, box(trailSlots[i]!), t.form.fit), rot: [t.form.view.ry, t.form.view.rx], pose: t.form.pose(1), depth: t.form.depth };
        const put = ({ at, part }: { at: Vec3; part: number }): Pt => placed(at, part, p.pose, p.rot, p.xf);
        return { entry: put(t.entry), exit: put(t.exit) };
      });
      const end = heroForms[2]!.trace[heroForms[2]!.trace.length - 1]!;
      const first = box(workSlots[k]!.el);
      return trailRoutes({
        width,
        narrow: false,
        from: placed(end[1], 0, H.pose, H.rot, H.xf),
        forms,
        gaps: gapMarks.map((el) => el.getBoundingClientRect().top),
        to: [first.x, first.y + (first.w / 16) * 1.45],
      }).map((p) => rounded(p, 44));
    }
  }
  function nearest(boxes: Box[]): number {
    const mid = window.innerHeight / 2;
    let best = -1, bestD = Infinity;
    boxes.forEach((b, i) => {
      const d = b.y > mid ? b.y - mid : b.y + b.h < mid ? mid - b.y - b.h : 0;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  layout();

  return {
    frame,
    layout,
    destroy() {
      window.removeEventListener('pointermove', onPointer);
      themeWatcher.disconnect();
      delete root.dataset.gl;
      delete root.dataset.trail;
    },
  };
}
