/**
 * Model of the bracket assembly drawn in the header of /projetos (RF-03): a
 * support plate, an angle bracket with a rib, and two M20 bolts with washers
 * and nuts, after the reference drawing of the client. Sizes are in
 * millimetres, x points away from the plate (out of its face), y along its
 * width and z up. The faces are generated here, not drawn by hand: every
 * solid is a convex extrusion, projected in isometric and culled against the
 * view direction, so the scene, the exploded view and the drawing sheet share
 * one set of dimensions.
 */

/** A point in model space (mm). */
export type Vec3 = readonly [number, number, number];

/** A point on the drawing (SVG user units). */
export type Pt = readonly [number, number];

/** One face: the iso class suffix (`t`, `l`, `r`, `h`, with a tone prefix) and its path. */
export type Face = readonly [cls: string, d: string];

const COS30 = Math.cos(Math.PI / 6);

/**
 * Isometric projection used by every 2.5D scene: X = (x − y)·cos30°,
 * Y = (x + y)·sin30° − z. The direction (1, 1, 1) projects to a point, so
 * it is the view direction: a face is seen when its normal points along it.
 *
 * @param point - The model point.
 * @returns The drawing point.
 */
export function project(point: Vec3): Pt {
  const [x, y, z] = point;
  return [(x - y) * COS30, (x + y) * 0.5 - z];
}

/** Formats a number for a path, with at most one decimal. */
function num(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/**
 * Writes a closed SVG path through the projection of some points.
 *
 * @param points - The model points, in order.
 * @returns The `d` attribute.
 */
export function pathOf(points: readonly Vec3[]): string {
  return (
    points
      .map(project)
      .map(([x, y], index) => `${index === 0 ? "M" : "L"}${num(x)} ${num(y)}`)
      .join(" ") + " Z"
  );
}

type Axis = 0 | 1 | 2;

/**
 * Places a point of a cross-section in model space. The section of an
 * extrusion along x is drawn in (y, z), along y in (z, x) and along z in
 * (x, y).
 */
function place(axis: Axis, [u, v]: Pt, t: number): Vec3 {
  const point = [0, 0, 0];
  point[axis] = t;
  point[(axis + 1) % 3] = u;
  point[(axis + 2) % 3] = v;
  return point as unknown as Vec3;
}

/** The face class of a normal: its largest component picks r (x), l (y) or t (z). */
function sideOf(normal: Vec3): string {
  const [x, y, z] = normal;
  if (x >= y && x >= z) return "r";
  return y >= z ? "l" : "t";
}

/** Options of an extrusion. */
interface ExtrudeOptions {
  /** Tone prefix of the classes: "" (steel), "s" (plate), "a" (accent), "k" (dark). */
  tone?: string;
  /** Holes and slots cut through the visible cap, as cross-sections. */
  holes?: readonly (readonly Pt[])[];
  /** One shaded band for the whole side (a round part), with no seams. */
  smooth?: boolean;
  /** Leaves the visible cap out (it is covered by another part). */
  noCap?: boolean;
}

/**
 * Faces of a convex prism: a cross-section extruded along an axis from `t0`
 * to `t1` (t1 > t0). Only the faces turned to the viewer are kept, adjacent
 * side faces of the same orientation are merged into one band, and the cap
 * at `t1` (always visible) carries the holes.
 *
 * @param section - The convex cross-section, in order around it.
 * @param axis - The extrusion axis (0 = x, 1 = y, 2 = z).
 * @param t0 - Start of the extrusion along the axis.
 * @param t1 - End of the extrusion along the axis.
 * @param options - Tone, holes and shading.
 * @returns The visible faces, back to front.
 */
export function extrude(
  section: readonly Pt[],
  axis: Axis,
  t0: number,
  t1: number,
  options: ExtrudeOptions = {},
): Face[] {
  const tone = options.tone ?? "";
  const count = section.length;
  const cu = section.reduce((sum, [u]) => sum + u, 0) / count;
  const cv = section.reduce((sum, [, v]) => sum + v, 0) / count;
  const sides = section.map((point, index) => {
    const next = section[(index + 1) % count];
    let nu = next[1] - point[1];
    let nv = point[0] - next[0];
    const mu = (point[0] + next[0]) / 2 - cu;
    const mv = (point[1] + next[1]) / 2 - cv;
    if (nu * mu + nv * mv < 0) {
      nu = -nu;
      nv = -nv;
    }
    const normal = place(axis, [nu, nv], 0);
    const visible = normal[0] + normal[1] + normal[2] > 1e-9;
    return { visible, cls: options.smooth ? "l" : sideOf(normal) };
  });

  const faces: Face[] = [];
  const same = (a: number, b: number) =>
    sides[a].visible && sides[b].visible && sides[a].cls === sides[b].cls;
  let start = sides.findIndex(
    (_, index) => !same(index, (index - 1 + count) % count),
  );
  if (start < 0) start = 0;
  let index = 0;
  while (index < count) {
    const first = (start + index) % count;
    let length = 1;
    while (length < count && same((first + length) % count, first)) {
      length += 1;
    }
    if (sides[first].visible) {
      const chain = Array.from(
        { length: length + 1 },
        (_, k) => section[(first + k) % count],
      );
      const points = [
        ...chain.map((point) => place(axis, point, t0)),
        ...chain.reverse().map((point) => place(axis, point, t1)),
      ];
      faces.push([`${tone}${sides[first].cls}`, pathOf(points)]);
    }
    index += length;
  }

  if (!options.noCap) {
    const capClass = `${tone}${["r", "l", "t"][axis]}`;
    faces.push([
      capClass,
      pathOf(section.map((point) => place(axis, point, t1))),
    ]);
    for (const hole of options.holes ?? []) {
      faces.push(["h", pathOf(hole.map((point) => place(axis, point, t1)))]);
    }
  }
  return faces;
}

/**
 * Points of a circle in a cross-section.
 *
 * @param cu - Centre, first coordinate.
 * @param cv - Centre, second coordinate.
 * @param r - Radius.
 * @param sides - Number of points (6 gives a hexagon).
 * @param phase - Rotation of the first point, in radians.
 */
export function circle(
  cu: number,
  cv: number,
  r: number,
  sides = 32,
  phase = 0,
): Pt[] {
  return Array.from({ length: sides }, (_, index) => {
    const angle = phase + (index / sides) * Math.PI * 2;
    return [cu + r * Math.cos(angle), cv + r * Math.sin(angle)] as const;
  });
}

/**
 * Rectangle with some rounded corners, in order around it.
 *
 * @param u0 - Low edge, first coordinate.
 * @param u1 - High edge, first coordinate.
 * @param v0 - Low edge, second coordinate.
 * @param v1 - High edge, second coordinate.
 * @param radii - Radius of each corner: [u0v0, u1v0, u1v1, u0v1].
 */
export function roundedRect(
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  radii: readonly [number, number, number, number] = [0, 0, 0, 0],
): Pt[] {
  const corners: Array<[number, number, number, number, number]> = [
    [u0, v0, 1, 1, Math.PI],
    [u1, v0, -1, 1, Math.PI * 1.5],
    [u1, v1, -1, -1, 0],
    [u0, v1, 1, -1, Math.PI * 0.5],
  ];
  const points: Pt[] = [];
  corners.forEach(([u, v, su, sv, from], index) => {
    const r = radii[index];
    if (r === 0) {
      points.push([u, v]);
      return;
    }
    const cu = u + su * r;
    const cv = v + sv * r;
    for (let k = 0; k <= 6; k += 1) {
      const angle = from + (k / 6) * (Math.PI / 2);
      points.push([cu + r * Math.cos(angle), cv + r * Math.sin(angle)]);
    }
  });
  return points;
}

/** Slot (two half circles joined by straight sides) between two centres on u. */
export function slot(u0: number, u1: number, v: number, r: number): Pt[] {
  const points: Pt[] = [];
  for (let k = 0; k <= 10; k += 1) {
    const angle = Math.PI / 2 + (k / 10) * Math.PI;
    points.push([u0 + r * Math.cos(angle), v + r * Math.sin(angle)]);
  }
  for (let k = 0; k <= 10; k += 1) {
    const angle = -Math.PI / 2 + (k / 10) * Math.PI;
    points.push([u1 + r * Math.cos(angle), v + r * Math.sin(angle)]);
  }
  return points;
}

/* --- Dimensions (mm) ---------------------------------------------------------------- */

/** Sizes of the assembly, shared by the scene and the drawing sheet. */
export const DIM = {
  plate: { x0: -10, x1: 0, y: 75, z0: -170, z1: 100 },
  leg: { x1: 10, y: 60, z0: -95, z1: 50, corner: 24 },
  flange: { x1: 130, z1: 60, corner: 22 },
  slot: { u0: 50, u1: 104, r: 9 },
  rib: { y: 5, top: 50, reach: 95, foot: -50 },
  bolt: {
    y: 35,
    z: -50,
    hole: 11,
    head: 13,
    across: 17.32,
    shank: 10,
    length: 55,
  },
  washer: { thick: 3, outer: 18.5, inner: 10.5 },
  nut: { height: 16 },
} as const;

const { plate, leg, flange, rib, bolt, washer, nut } = DIM;
const HEX_PHASE = Math.PI / 2;

/** x where the bolt shank ends behind the plate. */
export const SHANK_END = leg.x1 - bolt.length;

/** Holes of the plate and of the bracket leg, at the two bolts. */
const boltHoles = [
  circle(-bolt.y, bolt.z, bolt.hole),
  circle(bolt.y, bolt.z, bolt.hole),
];

/** One of the two bolts (head only; the shank is drawn by `shankFaces`). */
function boltHead(y: number): Face[] {
  return extrude(
    circle(y, bolt.z, bolt.across, 6, HEX_PHASE),
    0,
    leg.x1,
    leg.x1 + bolt.head,
  );
}

/** The washer behind the plate, at one bolt. */
function washerAt(y: number): Face[] {
  return extrude(
    circle(y, bolt.z, washer.outer),
    0,
    plate.x0 - washer.thick,
    plate.x0,
    {
      tone: "a",
      smooth: true,
      holes: [circle(y, bolt.z, washer.inner)],
    },
  );
}

/** The nut behind the plate, at one bolt, with its threaded hole. */
function nutAt(y: number): Face[] {
  const back = plate.x0 - washer.thick;
  return extrude(
    circle(y, bolt.z, bolt.across, 6, HEX_PHASE),
    0,
    back - nut.height,
    back,
    { holes: [circle(y, bolt.z, bolt.shank)] },
  );
}

/**
 * The visible length of a bolt shank: from where it leaves the bracket leg
 * (or its own end, once it is out) to the head. The part inside the bracket
 * and the plate is not drawn, so a bolt sliding in or out never shows through
 * the steel.
 *
 * @param y - The bolt position along the width.
 * @param from - Start of the visible length, in the bolt's own x.
 * @returns The shank faces, or none when no length is out.
 */
export function shankFaces(y: number, from: number): Face[] {
  const start = Math.max(from, SHANK_END);
  if (start >= leg.x1 - 0.5) return [];
  return extrude(circle(y, bolt.z, bolt.shank), 0, start, leg.x1, {
    smooth: true,
    noCap: true,
  });
}

/** Names of the moving parts of the assembly. */
export type PartId = "plate" | "bracket" | "rib" | "bolts" | "washers" | "nuts";

/**
 * Faces of each layer, in painting order (back to front for every state of
 * the animation). A part can have more than one layer: the bracket is split
 * so the first bolt and the rib sit between its leg and its flange.
 */
export const LAYERS: ReadonlyArray<{
  part: PartId;
  key: string;
  faces: Face[];
  shank?: number;
}> = [
  { part: "nuts", key: "nut-a", faces: nutAt(-bolt.y) },
  { part: "washers", key: "washer-a", faces: washerAt(-bolt.y) },
  { part: "nuts", key: "nut-b", faces: nutAt(bolt.y) },
  { part: "washers", key: "washer-b", faces: washerAt(bolt.y) },
  {
    part: "plate",
    key: "plate",
    faces: extrude(
      roundedRect(-plate.y, plate.y, plate.z0, plate.z1),
      0,
      plate.x0,
      plate.x1,
      { tone: "s", holes: boltHoles },
    ),
  },
  {
    part: "bracket",
    key: "leg",
    faces: extrude(
      roundedRect(-leg.y, leg.y, leg.z0, leg.z1, [
        leg.corner,
        leg.corner,
        0,
        0,
      ]),
      0,
      plate.x1,
      leg.x1,
      { tone: "a", holes: boltHoles },
    ),
  },
  { part: "bolts", key: "bolt-a", faces: boltHead(-bolt.y), shank: -bolt.y },
  {
    part: "rib",
    key: "rib",
    faces: extrude(
      [
        [rib.top, leg.x1],
        [rib.top, rib.reach],
        [rib.foot, leg.x1],
      ],
      1,
      -rib.y,
      rib.y,
      { tone: "k" },
    ),
  },
  { part: "bolts", key: "bolt-b", faces: boltHead(bolt.y), shank: bolt.y },
  {
    part: "bracket",
    key: "flange",
    faces: extrude(
      roundedRect(plate.x1, flange.x1, -leg.y, leg.y, [
        0,
        flange.corner,
        flange.corner,
        0,
      ]),
      2,
      leg.z1,
      flange.z1,
      {
        tone: "a",
        holes: [
          slot(DIM.slot.u0, DIM.slot.u1, -bolt.y, DIM.slot.r),
          slot(DIM.slot.u0, DIM.slot.u1, bolt.y, DIM.slot.r),
        ],
      },
    ),
  },
];

/** Offset of every part (mm) and whether it shows, for one state of the scene. */
export type PartState = { x: number; y: number; z: number; alpha: number };

/** Where each part waits before it comes in: the direction it is mounted from. */
export const ENTRY: Record<PartId, Vec3> = {
  plate: [0, 0, 90],
  bracket: [150, 0, 0],
  rib: [0, 0, -110],
  bolts: [160, 0, 0],
  washers: [-70, 0, 0],
  nuts: [-120, 0, 0],
};

/** Where each part goes in the exploded view, along its mounting direction. */
export const EXPLODED: Record<PartId, Vec3> = {
  plate: [0, 0, 0],
  bracket: [60, 0, 0],
  rib: [150, 0, -95],
  bolts: [240, 0, 0],
  washers: [-120, 0, 0],
  nuts: [-185, 0, 0],
};

/** The step from which each part is in place. */
export const MOUNTED_AT: Record<PartId, number> = {
  plate: 1,
  bracket: 2,
  rib: 3,
  bolts: 4,
  washers: 4,
  nuts: 4,
};

/** Step of the exploded view and of the drawing sheet. */
export const EXPLODE_STEP = 5;
export const SHEET_STEP = 6;

/**
 * State of one part at the end of a step: waiting off its seat, mounted, or
 * pulled out in the exploded view (which the drawing sheet keeps behind it).
 *
 * @param part - The part.
 * @param step - The step (0 = nothing shown).
 */
export function partState(part: PartId, step: number): PartState {
  if (step < MOUNTED_AT[part]) {
    const [x, y, z] = ENTRY[part];
    return { x, y, z, alpha: 0 };
  }
  if (step >= EXPLODE_STEP) {
    const [x, y, z] = EXPLODED[part];
    return { x, y, z, alpha: 1 };
  }
  return { x: 0, y: 0, z: 0, alpha: 1 };
}

/**
 * Where the shank of a bolt starts to show, in the bolt's own x: in front of
 * the bracket leg, wherever the bolt and the bracket are.
 *
 * @param bolts - Offset of the bolts along x.
 * @param bracket - Offset of the bracket along x.
 */
export function shankFrom(bolts: number, bracket: number): number {
  return leg.x1 + bracket - bolts;
}

/** The six items of the parts list (drawing sheet and balloons). */
export const ITEMS = [
  { item: 1, part: "plate", name: "Chapa de apoio", qty: 1 },
  { item: 2, part: "bracket", name: "Suporte para fixação", qty: 1 },
  { item: 3, part: "rib", name: "Nervura", qty: 1 },
  { item: 4, part: "bolts", name: "DIN 933 - M20 - 2,5 - 55", qty: 2 },
  { item: 5, part: "nuts", name: "DIN 934 - M20 - 2,5", qty: 2 },
  { item: 6, part: "washers", name: "DIN 125 - A21", qty: 2 },
] as const;

/** Points of each item the balloons of the exploded view point at (mm, assembled). */
export const BALLOON_ANCHORS: Record<number, Vec3> = {
  1: [plate.x1, -plate.y * 0.55, plate.z1 - 20],
  2: [flange.x1 - 20, -leg.y * 0.45, flange.z1],
  3: [leg.x1 + 25, 0, rib.foot + 45],
  4: [leg.x1 + bolt.head, -bolt.y, bolt.z - bolt.across * 0.5],
  5: [
    plate.x0 - washer.thick - nut.height,
    -bolt.y,
    bolt.z + bolt.across * 0.7,
  ],
  6: [plate.x0, bolt.y, bolt.z - washer.outer * 0.8],
};

/**
 * Projected position of a model point moved by an offset.
 *
 * @param point - The point, as assembled.
 * @param offset - The offset of its part.
 */
export function placed(point: Vec3, offset: Vec3): Pt {
  return project([
    point[0] + offset[0],
    point[1] + offset[1],
    point[2] + offset[2],
  ]);
}

/**
 * Box that holds the drawing at the end of some steps: every face of every
 * part, placed as in that step, plus a margin.
 *
 * @param steps - The steps to frame.
 * @param margin - Room around the drawing (SVG units).
 * @returns The viewBox values: x, y, width, height.
 */
export function frame(
  steps: readonly number[],
  margin: number,
): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const step of steps) {
    for (const layer of LAYERS) {
      const state = partState(layer.part, step);
      const [dx, dy] = project([state.x, state.y, state.z]);
      const faces =
        layer.shank === undefined
          ? layer.faces
          : [...layer.faces, ...shankFaces(layer.shank, SHANK_END)];
      for (const [, d] of faces) {
        const values = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
        for (let k = 0; k + 1 < values.length; k += 2) {
          x0 = Math.min(x0, values[k] + dx);
          x1 = Math.max(x1, values[k] + dx);
          y0 = Math.min(y0, values[k + 1] + dy);
          y1 = Math.max(y1, values[k + 1] + dy);
        }
      }
    }
  }
  if (steps.includes(EXPLODE_STEP)) {
    for (const { center } of BALLOONS) {
      x0 = Math.min(x0, center[0] - 16);
      x1 = Math.max(x1, center[0] + 16);
      y0 = Math.min(y0, center[1] - 16);
      y1 = Math.max(y1, center[1] + 16);
    }
  }
  return [
    Math.floor(x0 - margin),
    Math.floor(y0 - margin),
    Math.ceil(x1 - x0 + margin * 2),
    Math.ceil(y1 - y0 + margin * 2),
  ];
}

/** Where each balloon sits, from the point it marks (SVG units). */
const BALLOON_OFFSETS: Record<number, Pt> = {
  1: [-40, -46],
  2: [46, -44],
  3: [-58, 34],
  4: [46, 36],
  5: [-34, -50],
  6: [-30, 52],
};

/** One balloon of the exploded view: the item, the point it marks and its centre. */
export interface Balloon {
  item: number;
  at: Pt;
  center: Pt;
}

/** The six balloons of the exploded view, one per item of the parts list. */
export const BALLOONS: readonly Balloon[] = ITEMS.map(({ item, part }) => {
  const at = placed(BALLOON_ANCHORS[item], EXPLODED[part]);
  const [ox, oy] = BALLOON_OFFSETS[item];
  return { item, at, center: [at[0] + ox, at[1] + oy] as const };
});

/** The viewBox of the scene: steps 1 to 5 framed whole, with a margin (x, y, width, height). */
export const VIEW = frame([1, 2, 3, 4, 5], 24);
