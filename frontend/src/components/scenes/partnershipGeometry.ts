/**
 * Geometry shared by the drawing and the player of the partnership scene
 * (RF-15): the isometric projection, the platform centers and the outline of
 * the gear, which the player turns by rewriting its points.
 */

export const COS30 = Math.cos(Math.PI / 6);

/**
 * Platform centers in the world (SVG units). The two platforms sit on the same
 * isometric axis, `GAP` ground units apart, so the connectors between them run
 * at exactly 30° and the scene reads as one drawing.
 */
export const GAP = 250;
export const COMPANY = [-215, 112] as const;
export const ENGENDRAR = [
  COMPANY[0] + GAP * COS30,
  COMPANY[1] - GAP / 2,
] as const;

/**
 * The world group is scaled and moved so the composition fills the card (the
 * viewBox is -400 -250 800 500): the scene is wide and low, like the card.
 */
export const WORLD = { scale: 1.28, x: 137, y: -28 } as const;

/** Half of a platform side, in ground units. */
const HALF = 60;
/** Height of the platform slab. */
const SLAB = 14;
/** Ground distance of the two connector lanes from the axis. */
const LANE = 17;

/**
 * Start and end of a connector lane between the platforms, in world
 * coordinates. Lane -1 (contact) and +1 (solution) run parallel to the axis,
 * from the edge of the company platform to the edge of Engendrar.
 *
 * @param lane - -1 for the contact line, +1 for the solution line.
 * @returns The start (company side) and the end (Engendrar side).
 */
export function lanePoints(lane: -1 | 1): {
  start: readonly [number, number];
  end: readonly [number, number];
} {
  const place = (centerX: number, centerY: number, y: number) => {
    const [x, z] = [lane * LANE, SLAB];
    const [px, py] = projectPoint(x, y, z);
    return [centerX + px, centerY + py] as const;
  };
  return {
    start: place(COMPANY[0], COMPANY[1], -HALF),
    end: place(COMPANY[0], COMPANY[1], -(GAP - HALF)),
  };
}

/** Where the gear stands on the machine (ground x, y; height z; radius). */
export const GEAR = { x: -12, y: -8, z: 48, radius: 25 } as const;

/** Angle the gear stops at after the jolt of step 1 (radians). */
export const GEAR_STOP = 0.12;

const TEETH = 10;

/**
 * Projects a ground point (x, y) at height z to the screen.
 *
 * @param x - Ground x.
 * @param y - Ground y.
 * @param z - Height above the ground.
 * @returns The screen point, rounded to a tenth.
 */
export function projectPoint(
  x: number,
  y: number,
  z: number,
): readonly [number, number] {
  const round = (value: number) => Math.round(value * 10) / 10;
  return [round((x - y) * COS30), round((x + y) / 2 - z)];
}

/** Like `projectPoint`, as the `x,y` text of an SVG point list. */
export function project(x: number, y: number, z: number): string {
  return projectPoint(x, y, z).join(",");
}

/**
 * Points of the toothed outline of the gear, turned by `theta`.
 *
 * @param theta - Rotation around the vertical axis, in radians.
 * @param z - Height of the face (the lower copy sits a few units lower).
 * @returns The `points` attribute of the polygon.
 */
export function gearPoints(theta: number, z: number = GEAR.z): string {
  const step = (Math.PI * 2) / TEETH;
  const points: string[] = [];
  for (let tooth = 0; tooth < TEETH; tooth += 1) {
    const base = tooth * step + theta;
    const profile: Array<[number, number]> = [
      [0, 0.8],
      [0.16, 1],
      [0.5, 1],
      [0.66, 0.8],
    ];
    for (const [offset, radius] of profile) {
      const angle = base + offset * step;
      const r = GEAR.radius * radius;
      points.push(
        project(GEAR.x + Math.cos(angle) * r, GEAR.y + Math.sin(angle) * r, z),
      );
    }
  }
  return points.join(" ");
}
