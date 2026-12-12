/**
 * Geometry shared by the drawing and the player of the partnership scene
 * (RF-15): the isometric projection, the three stations of the cycle and the
 * connectors between them, and the outline of the gear, which the player turns
 * by rewriting its points.
 */

export const COS30 = Math.cos(Math.PI / 6);

/** A point on the ground (x, y), in ground units. */
type Ground = readonly [number, number];

/** A point on the screen (x, y), in SVG units of the world group. */
export type Screen = readonly [number, number];

/** Ground distance between the stations of the cycle. */
const GAP = 240;

/**
 * The three stations, on the ground. The client sits at the top of the
 * triangle; the technical demand and Engendrar sit below it, on the left and
 * on the right, so the cycle reads clockwise like the panel: client, demand,
 * Engendrar and back to the client.
 */
export const STATIONS = {
  client: [0, 0],
  demand: [0, GAP],
  engendrar: [GAP, 0],
} as const satisfies Record<string, Ground>;

export type Station = keyof typeof STATIONS;

/** Half of a platform side, in ground units. */
export const HALF = 48;
/** Height of the platform slab. */
export const SLAB = 14;
/** Ground distance of the contact and solution lanes from their shared axis. */
const LANE = 15;
/** Free ground between a platform edge and the start of a connector. */
const MARGIN = 6;

/**
 * Projects a ground point (x, y) at height z to the screen.
 *
 * @param x - Ground x.
 * @param y - Ground y.
 * @param z - Height above the ground.
 * @returns The screen point, rounded to a tenth.
 */
export function projectPoint(x: number, y: number, z: number): Screen {
  const round = (value: number) => Math.round(value * 10) / 10;
  return [round((x - y) * COS30), round((x + y) / 2 - z)];
}

/** Like `projectPoint`, as the `x,y` text of an SVG point list. */
export function project(x: number, y: number, z: number): string {
  return projectPoint(x, y, z).join(",");
}

/** Screen center of a station, at ground level. */
export function stationCenter(station: Station): Screen {
  const [x, y] = STATIONS[station];
  return projectPoint(x, y, 0);
}

/** A straight connector between two stations, on the top of the slabs. */
export interface Connector {
  start: Screen;
  end: Screen;
  /** Screen point a fraction of the way from start to end. */
  at: (fraction: number) => Screen;
  /** Screen angle of the direction from start to end, in degrees. */
  angle: number;
  /** The `d` attribute of the path. */
  d: string;
}

/**
 * The connector from station `from` to station `to`, moved `lane` ground
 * units to the side, so two connectors can share one pair of stations. It
 * leaves and reaches each platform `MARGIN` units outside its edge: through
 * the middle of a side on the ground axes, through a corner on the diagonal.
 *
 * @param from - The station the connector leaves.
 * @param to - The station it reaches.
 * @param lane - Sideways offset in ground units (0 for the middle).
 * @returns The ends, a point sampler, the angle and the path.
 */
export function connector(from: Station, to: Station, lane = 0): Connector {
  const [ax, ay] = STATIONS[from];
  const [bx, by] = STATIONS[to];
  const length = Math.hypot(bx - ax, by - ay);
  const [dx, dy] = [(bx - ax) / length, (by - ay) / length];
  const [nx, ny] = [-dy, dx];
  const diagonal = Math.abs(dx) > 0.01 && Math.abs(dy) > 0.01;
  const edge = (diagonal ? HALF * Math.SQRT2 : HALF) + MARGIN;
  const ground = (t: number): Screen =>
    projectPoint(ax + dx * t + nx * lane, ay + dy * t + ny * lane, SLAB);
  const start = ground(edge);
  const end = ground(length - edge);
  const at = (fraction: number): Screen => {
    const round = (value: number) => Math.round(value * 10) / 10;
    return [
      round(start[0] + (end[0] - start[0]) * fraction),
      round(start[1] + (end[1] - start[1]) * fraction),
    ];
  };
  const angle =
    (Math.atan2(end[1] - start[1], end[0] - start[0]) * 180) / Math.PI;
  return {
    start,
    end,
    at,
    angle,
    d: `M${start.join(" ")} L${end.join(" ")}`,
  };
}

/** Step 1: the client gets in touch with Engendrar (dotted). */
export const CONTACT = connector("client", "engendrar", -LANE);
/** Step 2: the client hands over the technical demand. */
export const HANDOVER = connector("client", "demand");
/** Step 3: the demand reaches the Engendrar team. */
export const BRIEF = connector("demand", "engendrar");
/** Step 4: the documented solution goes back to the client (solid). */
export const DELIVERY = connector("engendrar", "client", -LANE);

/**
 * The world group is scaled and moved so the triangle fills the card. The
 * attribute holds the values for the narrow cards (the slice shows only the
 * middle 600 units of the width below 640 px); the stylesheet scales it up on
 * the wide card from 1024 px.
 */
export const WORLD = { scale: 1, x: 0, y: -52 } as const;

/**
 * A gear of the Engendrar station. An upright gear stands in a plane facing
 * the viewer's left (its face looks down the ground y axis); a lying gear rests
 * flat. `ratio` is how fast it turns against the main gear: negative for a
 * gear driven by it, so meshing gears turn the right way.
 */
export interface Gear {
  x: number;
  y: number;
  z: number;
  radius: number;
  teeth: number;
  upright: boolean;
  ratio: number;
}

/** The two meshing gears beside the notebook, on the Engendrar station. */
export const GEARS: readonly Gear[] = [
  {
    x: 22,
    y: -22,
    z: SLAB + 19,
    radius: 18,
    teeth: 12,
    upright: true,
    ratio: 1,
  },
  {
    x: 36.9,
    y: -22,
    z: SLAB + 40.3,
    radius: 11,
    teeth: 8,
    upright: true,
    ratio: -18 / 11,
  },
];

/**
 * Angle of the main gear once the team has worked on the demand (step 3): a
 * full turn and half a tooth, so the rest position differs from the start.
 */
export const GEAR_WORKED = Math.PI * 2 + Math.PI / GEARS[0].teeth;

/**
 * Points of the toothed outline of a gear, turned by `theta`.
 *
 * @param gear - The gear to draw.
 * @param theta - Rotation around its axle, in radians.
 * @param offset - Shift along the axle (the back copy sits a few units back).
 * @returns The `points` attribute of the polygon.
 */
export function gearPoints(gear: Gear, theta: number, offset = 0): string {
  const step = (Math.PI * 2) / gear.teeth;
  const points: string[] = [];
  for (let tooth = 0; tooth < gear.teeth; tooth += 1) {
    const base = tooth * step + theta;
    const profile: Array<[number, number]> = [
      [0, 0.78],
      [0.16, 1],
      [0.5, 1],
      [0.66, 0.78],
    ];
    for (const [shift, scale] of profile) {
      const angle = base + shift * step;
      const [u, v] = [
        Math.cos(angle) * gear.radius * scale,
        Math.sin(angle) * gear.radius * scale,
      ];
      points.push(
        gear.upright
          ? project(gear.x + u, gear.y + offset, gear.z + v)
          : project(gear.x + u, gear.y + v, gear.z + offset),
      );
    }
  }
  return points.join(" ");
}
