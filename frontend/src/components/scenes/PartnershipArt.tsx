import {
  BRIEF,
  CONTACT,
  DELIVERY,
  GEARS,
  gearPoints,
  HALF,
  HANDOVER,
  project,
  projectPoint,
  SLAB,
  stationCenter,
  WORLD,
  type Connector,
  type Screen,
} from "./partnershipGeometry";

/**
 * Art of the partnership scene (RF-15): the cycle of the partnership as three
 * stations (the client's company, the technical demand and Engendrar), the
 * four connectors between them, each numbered with its step, the packages that
 * travel on them and the seal over the client. Original drawing, tokens only.
 * Every animated piece carries `data-from` (the step it appears in),
 * `data-until` (the step it leaves in), `data-draw` (a connector drawn in that
 * step) or `data-travel` (a package moving in that step), which the player
 * reads (partnershipPlayer.ts). `data-delay` and `data-leave-delay` hold the
 * start of its entrance or exit inside the step, in seconds. Pieces with
 * `ps-pop` pop in from a small scale instead of dropping in.
 */

type Tone = "" | "s" | "a" | "k";
type LineKind = "contact" | "demand" | "solution";

const CLIENT = stationCenter("client");
const DEMAND = stationCenter("demand");
const ENGENDRAR = stationCenter("engendrar");

/** Screen center of the triangle, used to push labels outward. */
const CENTROID: Screen = [
  (CLIENT[0] + DEMAND[0] + ENGENDRAR[0]) / 3,
  (CLIENT[1] + DEMAND[1] + ENGENDRAR[1]) / 3,
];

/**
 * A point `distance` units from `point`, away from `from`.
 *
 * @param point - The point to move.
 * @param from - The point to move away from.
 * @param distance - How far to move, in screen units.
 * @returns The moved point.
 */
function awayFrom(point: Screen, from: Screen, distance: number): Screen {
  const [dx, dy] = [point[0] - from[0], point[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  return [
    point[0] + (dx / length) * distance,
    point[1] + (dy / length) * distance,
  ];
}

/** Where the number of a step sits, outside its connector. */
const MARKERS: ReadonlyArray<{ step: number; at: Screen }> = [
  { step: 1, at: awayFrom(CONTACT.at(0.5), DELIVERY.at(0.5), 20) },
  { step: 2, at: awayFrom(HANDOVER.at(0.5), CENTROID, 22) },
  { step: 3, at: awayFrom(BRIEF.at(0.5), CENTROID, 22) },
  { step: 4, at: awayFrom(DELIVERY.at(0.5), CONTACT.at(0.5), 20) },
];

/** Start and end of a package that rides `line`, lifted over the slab. */
function route(line: Connector): string {
  return [line.start[0], line.start[1] - 8, line.end[0], line.end[1] - 8].join(
    ",",
  );
}

/** An isometric box: right, left and top faces (iso-faces.css). */
function Box({
  x,
  y,
  z = 0,
  w,
  d,
  h,
  tone = "",
}: {
  x: number;
  y: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  tone?: Tone;
}) {
  const face = (suffix: string, corners: Array<[number, number, number]>) => (
    <polygon
      className={`iso iso-${tone}${suffix}`}
      points={corners.map(([a, b, c]) => project(a, b, c)).join(" ")}
    />
  );
  return (
    <>
      {face("r", [
        [x + w, y, z],
        [x + w, y + d, z],
        [x + w, y + d, z + h],
        [x + w, y, z + h],
      ])}
      {face("l", [
        [x + w, y + d, z],
        [x, y + d, z],
        [x, y + d, z + h],
        [x + w, y + d, z + h],
      ])}
      {face("t", [
        [x, y, z + h],
        [x + w, y, z + h],
        [x + w, y + d, z + h],
        [x, y + d, z + h],
      ])}
    </>
  );
}

/** The slab every station stands on. */
function Platform() {
  return (
    <Box x={-HALF} y={-HALF} w={HALF * 2} d={HALF * 2} h={SLAB} tone="s" />
  );
}

/** Height of the person: legs, torso and the radius of the head. */
const BODY = { legs: 16, torso: 22, head: 11 } as const;

/**
 * How much the person is scaled around its feet: below 1, so the client stays
 * shorter than the factory behind.
 */
const FIGURE_SCALE = 0.62;

/** Screen point between the feet of the person at ground corner (x, y). */
function personFeet(x: number, y: number): Screen {
  return projectPoint(x + 9, y + 6, SLAB);
}

/**
 * Screen point of the head of the person standing at ground corner (x, y),
 * where the status badge and the speech bubble hang.
 */
function personAnchor(x: number, y: number): Screen {
  const [fx, fy] = personFeet(x, y);
  const [hx, hy] = projectPoint(
    x + 9,
    y + 6,
    SLAB + BODY.legs + BODY.torso + BODY.head + 1,
  );
  return [fx + (hx - fx) * FIGURE_SCALE, fy + (hy - fy) * FIGURE_SCALE];
}

/**
 * The client: a person made of volumes, with no face or gender, wearing a
 * safety helmet and a vest, holding a clipboard out in front of the chest,
 * clear of the vest. Legs, arms and torso are boxes; the head is a circle with
 * the helmet dome and brim.
 */
function Person({ x, y, tone }: { x: number; y: number; tone: Tone }) {
  const hip = SLAB + BODY.legs;
  const [hx, hy] = projectPoint(
    x + 9,
    y + 6,
    SLAB + BODY.legs + BODY.torso + BODY.head + 1,
  );
  const [fx, fy] = personFeet(x, y);
  const r = BODY.head;
  const plane = y + 26;
  const board = (u: number, z: number) => [x + u, plane + 1.5, z] as const;
  return (
    <g
      className="ps-fine ps-person"
      transform={`translate(${fx} ${fy}) scale(${FIGURE_SCALE}) translate(${-fx} ${-fy})`}
    >
      <Box x={x + 2} y={y + 2} z={SLAB} w={6} d={8} h={BODY.legs} tone="k" />
      <Box x={x + 10} y={y + 2} z={SLAB} w={6} d={8} h={BODY.legs} tone="k" />
      <Box x={x - 5} y={y + 3} z={hip + 8} w={5} d={6} h={12} />
      <Box x={x} y={y} z={hip} w={18} d={12} h={BODY.torso} tone={tone} />
      <Box x={x + 18} y={y + 3} z={hip + 4} w={5} d={6} h={16} />
      <Box x={x - 5} y={y + 7} z={hip + 8} w={5} d={plane - y - 8} h={5} />
      <Box x={x - 6} y={plane - 1} z={hip + 8} w={6} d={2} h={5} />
      <Box x={x - 5} y={plane} z={hip - 2} w={14} d={1.5} h={20} tone="a" />
      <Face
        className="iso iso-t"
        corners={[
          board(-3, hip),
          board(7, hip),
          board(7, hip + 15),
          board(-3, hip + 15),
        ]}
      />
      <Strokes
        lines={[hip + 12, hip + 9, hip + 6].map((z) => [
          board(-1, z),
          board(5, z),
        ])}
      />
      <Box x={x} y={plane} z={hip + 16} w={4} d={2.5} h={4} tone="k" />
      <circle className="ps-head" cx={hx} cy={hy} r={r} />
      <path
        className="iso iso-at"
        d={`M${hx - r - 1} ${hy - 1} A${r + 1} ${r + 1} 0 0 1 ${hx + r + 1} ${hy - 1} Z`}
      />
      <rect
        className="iso iso-at"
        x={hx - r - 4}
        y={hy - 2.5}
        width={(r + 4) * 2}
        height={4}
        rx={2}
      />
    </g>
  );
}

/** The seal over the client: a red cross (problem) or a green check (solved). */
function Badge({
  kind,
  at,
  from,
  until,
  delay,
  leaveDelay,
}: {
  kind: "problem" | "solved";
  at: Screen;
  from: number;
  until?: number;
  delay?: number;
  leaveDelay?: number;
}) {
  return (
    <g transform={`translate(${at[0]} ${at[1] - 30})`}>
      <g
        className={`ps-badge ps-badge--${kind}`}
        data-from={from}
        data-until={until}
        data-delay={delay}
        data-leave-delay={leaveDelay}
      >
        <circle className="ps-badge__disc" r={15} />
        <path
          className="ps-badge__glyph"
          d={
            kind === "problem" ? "M-6 -6 L6 6 M6 -6 L-6 6" : "M-7 0 L-2 5 L7 -5"
          }
        />
      </g>
    </g>
  );
}

/** A speech bubble with three dots (no text: the conversation is in the panel). */
function Bubble({
  at,
  flip = false,
  delay = 0,
  from,
  until,
}: {
  at: Screen;
  flip?: boolean;
  delay?: number;
  from: number;
  until?: number;
}) {
  const side = flip ? -1 : 1;
  return (
    <g transform={`translate(${at[0]} ${at[1]})`}>
      <g
        className="ps-bubble"
        data-from={from}
        data-until={until}
        data-delay={delay}
      >
        <rect x={-28} y={-15} width={56} height={30} rx={10} />
        <path d={`M${-12 * side} 15 L${-20 * side} 26 L${2 * side} 15`} />
        <circle cx={-12} cy={0} r={2.6} />
        <circle cx={0} cy={0} r={2.6} />
        <circle cx={12} cy={0} r={2.6} />
      </g>
    </g>
  );
}

/**
 * A connector drawn by a mask, so dashed and dotted lines can "draw", with
 * its arrowhead, which pops in once the line has reached its end.
 */
function Line({
  id,
  line,
  kind,
  step,
}: {
  id: string;
  line: Connector;
  kind: LineKind;
  step: number;
}) {
  return (
    <>
      <mask
        id={`ps-mask-${id}`}
        maskUnits="userSpaceOnUse"
        x="-800"
        y="-600"
        width="1600"
        height="1200"
      >
        <path className="ps-draw" d={line.d} pathLength={1} data-draw={step} />
      </mask>
      <path
        className={`ps-line ps-line--${kind}`}
        d={line.d}
        mask={`url(#ps-mask-${id})`}
      />
      <g transform={`translate(${line.end.join(" ")}) rotate(${line.angle})`}>
        <g className="ps-pop" data-from={step} data-delay="0.75">
          <path
            className={`ps-arrow ps-arrow--${kind}`}
            d="M2 0 L-12 -6.5 L-12 6.5 Z"
          />
        </g>
      </g>
    </>
  );
}

/** The number of a step next to its connector, like the stepper above. */
function Marker({ step, at }: { step: number; at: Screen }) {
  return (
    <g transform={`translate(${at[0]} ${at[1]})`}>
      <g className="ps-marker ps-pop" data-from={step} data-delay="0.35">
        <circle r={12} />
        <text textAnchor="middle" dominantBaseline="central">
          {step}
        </text>
      </g>
    </g>
  );
}

/** A loose sheet of the demand, riding a connector during its step. */
function Sheet({ travel, line }: { travel: number; line: Connector }) {
  return (
    <g className="ps-pkg" data-travel={travel} data-path={route(line)}>
      <Box x={-9} y={-7} w={18} d={14} h={3} />
      <path
        className="ps-sheet"
        d={`M${project(-6, -3, 3)} L${project(5, -3, 3)} M${project(-6, 2, 3)} L${project(2, 2, 3)}`}
      />
    </g>
  );
}

/**
 * The documented solution, sent online: a closed e-mail envelope lying flat,
 * with the accent flap folded down to the middle.
 */
function Documents({ travel, line }: { travel: number; line: Connector }) {
  const top = 3;
  const at = (x: number, y: number) => [x, y, top] as const;
  return (
    <g className="ps-pkg" data-travel={travel} data-path={route(line)}>
      <g className="ps-fine">
        <Box x={-11} y={-7.5} w={22} d={15} h={top} />
        <Strokes
          lines={[
            [at(-11, 7.5), at(-2, 0.5)],
            [at(11, 7.5), at(2, 0.5)],
          ]}
        />
        <Face
          className="iso iso-at"
          corners={[at(-11, -7.5), at(11, -7.5), at(0, 2)]}
        />
      </g>
    </g>
  );
}

/** Name tag of a station, `lift` units over its center (negative: below). */
function Tag({ at, text, lift }: { at: Screen; text: string; lift: number }) {
  const width = text.length * 8.6 + 28;
  return (
    <g transform={`translate(${at[0]} ${at[1] - lift})`}>
      <g className="ps-tag">
        <rect x={-width / 2} y={-13} width={width} height={26} rx={13} />
        <text textAnchor="middle" dominantBaseline="central">
          {text}
        </text>
      </g>
    </g>
  );
}

/** A flat shape on a plane, from its corners on the ground. */
function Face({
  className,
  corners,
}: {
  className: string;
  corners: Array<readonly [number, number, number]>;
}) {
  return (
    <polygon
      className={className}
      points={corners.map(([x, y, z]) => project(x, y, z)).join(" ")}
    />
  );
}

/** Thin ink strokes through ground points (drawings, checklists, screens). */
function Strokes({
  className = "ps-check",
  lines,
}: {
  className?: string;
  lines: Array<Array<readonly [number, number, number]>>;
}) {
  return (
    <path
      className={className}
      d={lines
        .map(
          (line) => `M${line.map(([x, y, z]) => project(x, y, z)).join(" L")}`,
        )
        .join(" ")}
    />
  );
}

/** Points of a circle of radius `r` around (x, y, z), upright or flat. */
function circle(
  [x, y, z]: readonly [number, number, number],
  r: number,
  plane: "xz" | "yz" | "xy",
  segments = 16,
): Array<readonly [number, number, number]> {
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = (index / segments) * Math.PI * 2;
    const [u, v] = [Math.cos(angle) * r, Math.sin(angle) * r];
    if (plane === "xz") return [x + u, y, z + v] as const;
    if (plane === "yz") return [x, y + u, z + v] as const;
    return [x + u, y + v, z] as const;
  });
}

/** Factory walls and the sawtooth roof, in ground units of the client station. */
const PLANT = {
  x0: -44,
  x1: 22,
  y0: -44,
  y1: -2,
  wall: 22,
  rise: 10,
  teeth: 3,
} as const;

/**
 * The client's company: a factory shed with a sawtooth roof (each tooth has a
 * dark glazed side), a row of lit windows, a loading door, a chimney and the
 * client standing at the front corner.
 */
function ClientStation() {
  const { x0, x1, y0, y1, wall, rise, teeth } = PLANT;
  const eave = SLAB + wall;
  const peak = eave + rise;
  const span = (x1 - x0) / teeth;
  const roof = Array.from({ length: teeth }, (_, index) => {
    const from = x0 + index * span;
    const to = from + span;
    return (
      <g key={index}>
        <Face
          className="iso iso-at"
          corners={[
            [from, y0, eave],
            [to, y0, peak],
            [to, y1, peak],
            [from, y1, eave],
          ]}
        />
        <Face
          className="iso iso-kr"
          corners={[
            [to, y0, eave],
            [to, y1, eave],
            [to, y1, peak],
            [to, y0, peak],
          ]}
        />
        <Face
          className="iso iso-l"
          corners={[
            [from, y1, eave],
            [to, y1, peak],
            [to, y1, eave],
          ]}
        />
      </g>
    );
  });
  const windows = [-39, -25, -11, 3].map((left) => (
    <Face
      key={left}
      className="iso iso-at"
      corners={[
        [left, y1, SLAB + 10],
        [left + 9, y1, SLAB + 10],
        [left + 9, y1, SLAB + 17],
        [left, y1, SLAB + 17],
      ]}
    />
  ));
  return (
    <>
      <Platform />
      <Box x={-40} y={-40} z={SLAB} w={8} d={8} h={wall + 32} tone="k" />
      <Box x={x0} y={y0} z={SLAB} w={x1 - x0} d={y1 - y0} h={wall} />
      {roof}
      {windows}
      <Face
        className="iso iso-kr"
        corners={[
          [x1, -32, SLAB],
          [x1, -14, SLAB],
          [x1, -14, SLAB + 16],
          [x1, -32, SLAB + 16],
        ]}
      />
      <Strokes
        lines={[SLAB + 5, SLAB + 10].map((z) => [
          [x1, -32, z],
          [x1, -14, z],
        ])}
      />
      <Person x={-40} y={20} tone="a" />
    </>
  );
}

/** Convex hull of screen points (monotone chain), for the side of a roll. */
function hull(points: Screen[]): Screen[] {
  const sorted = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cross = (o: Screen, a: Screen, b: Screen) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const chain = (list: Screen[]) => {
    const out: Screen[] = [];
    for (const point of list) {
      while (
        out.length >= 2 &&
        cross(out[out.length - 2], out[out.length - 1], point) <= 0
      ) {
        out.pop();
      }
      out.push(point);
    }
    out.pop();
    return out;
  };
  return [...chain(sorted), ...chain([...sorted].reverse())];
}

/**
 * A rolled drawing lying on the slab along x: a cylinder of radius `r` from
 * `x0` to `x1`, with the paper spiral on its front end.
 */
function Roll({
  x0,
  x1,
  y,
  r,
}: {
  x0: number;
  x1: number;
  y: number;
  r: number;
}) {
  const z = SLAB + r;
  const ends = [x0, x1].map((x) => circle([x, y, z], r, "yz", 20));
  const side = hull(ends.flat().map(([a, b, c]) => projectPoint(a, b, c)));
  return (
    <>
      <polygon
        className="iso iso-l"
        points={side.map((point) => point.join(",")).join(" ")}
      />
      <Face className="iso iso-t" corners={ends[1]} />
      <Strokes
        lines={[
          circle([x1, y, z], r * 0.55, "yz", 14),
          circle([x1, y, z], r * 0.2, "yz", 10),
        ]}
      />
    </>
  );
}

/**
 * The technical demand, laid on the slab: the drawing board with the drawing
 * of a part, the clipboard with a checklist and two rolled drawings in front.
 */
function DemandStation() {
  const board = SLAB + 3;
  const clip = SLAB + 2;
  const checks = [-28, -20, -12];
  return (
    <>
      <Platform />
      <g className="ps-fine">
        <Box x={-42} y={-42} z={SLAB} w={50} d={40} h={3} tone="a" />
        <Face
          className="iso iso-t"
          corners={[
            [-38, -38, board],
            [4, -38, board],
            [4, -6, board],
            [-38, -6, board],
          ]}
        />
        <Strokes
          className="ps-sheet"
          lines={[
            [
              [-35, -35, board],
              [1, -35, board],
              [1, -9, board],
              [-35, -9, board],
              [-35, -35, board],
            ],
          ]}
        />
        <Strokes
          lines={[
            [
              [-30, -14, board],
              [-30, -24, board],
              [-22, -24, board],
              [-22, -31, board],
              [-12, -31, board],
              [-12, -24, board],
              [-4, -24, board],
              [-4, -14, board],
              [-30, -14, board],
            ],
            circle([-17, -21, board], 3, "xy", 12),
            [
              [-30, -11, board],
              [-4, -11, board],
            ],
            [
              [-30, -12.5, board],
              [-30, -9.5, board],
            ],
            [
              [-4, -12.5, board],
              [-4, -9.5, board],
            ],
          ]}
        />
        <Box x={14} y={-40} z={SLAB} w={28} d={36} h={2} tone="a" />
        <Face
          className="iso iso-t"
          corners={[
            [17, -34, clip],
            [39, -34, clip],
            [39, -7, clip],
            [17, -7, clip],
          ]}
        />
        <Box x={22} y={-42} z={clip} w={12} d={6} h={3} tone="k" />
        <Strokes
          lines={checks.flatMap((row) => [
            [
              [19, row, clip],
              [21, row + 2, clip],
              [24, row - 2, clip],
            ],
            [
              [27, row, clip],
              [37, row, clip],
            ],
          ])}
        />
        <Roll x0={-40} x1={6} y={12} r={6} />
        <Roll x0={-30} x1={18} y={30} r={7} />
      </g>
    </>
  );
}

/** The notebook on the Engendrar station: base, keyboard and the open screen. */
const LAPTOP = { x: -42, y: -12, w: 44, d: 30, lean: 8, height: 32 } as const;

/** A point on the notebook screen, `u` across and `v` up from the hinge. */
function onScreen(u: number, v: number): readonly [number, number, number] {
  return [
    LAPTOP.x + u,
    LAPTOP.y - (LAPTOP.lean * v) / LAPTOP.height,
    SLAB + 3 + v,
  ];
}

/**
 * Engendrar: a notebook showing a 3D model, two meshing gears standing beside
 * it, and the sheet of the client's demand, which lands on the desk once it
 * arrives (step 3).
 */
function EngendrarStation() {
  const { x, y, w, d, height } = LAPTOP;
  const top = SLAB + 3;
  const cube = (u: number, v: number) => onScreen(u, v);
  return (
    <>
      <Platform />
      {GEARS.map((gear, index) => (
        <g key={index}>
          <polygon
            className="iso iso-ar ps-gear"
            data-gear={index}
            data-gear-offset={-4}
            points={gearPoints(gear, 0, -4)}
          />
          <polygon
            className="iso iso-al ps-gear"
            data-gear={index}
            data-gear-offset={0}
            points={gearPoints(gear, 0)}
          />
          <Face
            className="iso iso-t"
            corners={circle([gear.x, gear.y, gear.z], gear.radius * 0.32, "xz")}
          />
        </g>
      ))}
      <Face
        className="iso iso-kl"
        corners={[
          onScreen(0, 0),
          onScreen(w, 0),
          onScreen(w, height),
          onScreen(0, height),
        ]}
      />
      <Face
        className="iso iso-t"
        corners={[
          onScreen(3, 3),
          onScreen(w - 3, 3),
          onScreen(w - 3, height - 3),
          onScreen(3, height - 3),
        ]}
      />
      <Strokes
        lines={[
          [
            cube(10, 20),
            cube(16, 23),
            cube(22, 20),
            cube(16, 17),
            cube(10, 20),
          ],
          [cube(10, 20), cube(10, 12), cube(16, 9), cube(22, 12), cube(22, 20)],
          [cube(16, 17), cube(16, 9)],
          [cube(27, 22), cube(38, 22)],
          [cube(27, 17), cube(36, 17)],
          [cube(27, 12), cube(38, 12)],
        ]}
      />
      <Box x={x} y={y} z={SLAB} w={w} d={d} h={3} />
      <Strokes
        className="ps-sheet"
        lines={[0, 5, 10].map((row) => [
          [x + 5, y + 4 + row, top],
          [x + w - 5, y + 4 + row, top],
        ])}
      />
      <Face
        className="iso iso-l"
        corners={[
          [x + 16, y + d - 9, top],
          [x + 28, y + d - 9, top],
          [x + 28, y + d - 3, top],
          [x + 16, y + d - 3, top],
        ]}
      />
      <g data-from="3" data-delay="1.15">
        <Box x={12} y={6} z={SLAB} w={24} d={20} h={2} />
        <Strokes
          className="ps-sheet"
          lines={[
            [
              [16, 10, SLAB + 2],
              [32, 10, SLAB + 2],
            ],
            [
              [16, 15, SLAB + 2],
              [28, 15, SLAB + 2],
            ],
            [
              [16, 20, SLAB + 2],
              [30, 20, SLAB + 2],
            ],
          ]}
        />
      </g>
    </>
  );
}

/**
 * The scene drawing, back to front: the client's station, the connectors and
 * their numbers, then the two stations in front. `status` mirrors the badge shown (for tests and readers
 * of the DOM); the animation itself is driven by the player.
 */
export default function PartnershipArt({
  status,
}: {
  status: "none" | "problem" | "solved";
}) {
  const client = personAnchor(-40, 20);
  const notebook = projectPoint(...onScreen(LAPTOP.w / 2, LAPTOP.height));
  return (
    <svg
      className="ps-svg"
      viewBox="-400 -250 800 500"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      data-status={status}
    >
      <defs>
        <pattern
          id="ps-grid"
          width="34.64"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 10 L17.32 0 L34.64 10 L17.32 20 Z"
            className="iso-grid-line"
          />
        </pattern>
        <radialGradient id="ps-fade" cx="50%" cy="55%" r="55%">
          <stop offset="0" stopColor="var(--color-mask)" />
          <stop offset="1" stopColor="var(--color-mask)" stopOpacity="0" />
        </radialGradient>
        <mask id="ps-grid-mask">
          <rect
            x="-400"
            y="-250"
            width="800"
            height="500"
            fill="url(#ps-fade)"
          />
        </mask>
      </defs>
      <rect
        x="-400"
        y="-250"
        width="800"
        height="500"
        fill="url(#ps-grid)"
        mask="url(#ps-grid-mask)"
      />

      <g
        className="ps-world"
        transform={`translate(${WORLD.x} ${WORLD.y}) scale(${WORLD.scale})`}
      >
        <g transform={`translate(${CLIENT[0]} ${CLIENT[1]})`}>
          <ClientStation />
          <Badge
            kind="problem"
            at={client}
            from={1}
            until={4}
            leaveDelay={1.25}
          />
          <Badge kind="solved" at={client} from={4} delay={1.4} />
        </g>
        <Tag
          at={[CLIENT[0] + 156, CLIENT[1] - 6]}
          text="Sua empresa"
          lift={0}
        />

        <Line id="contact" kind="contact" step={1} line={CONTACT} />
        <Line id="handover" kind="demand" step={2} line={HANDOVER} />
        <Line id="brief" kind="demand" step={3} line={BRIEF} />
        <Line id="delivery" kind="solution" step={4} line={DELIVERY} />
        {MARKERS.map((marker) => (
          <Marker key={marker.step} step={marker.step} at={marker.at} />
        ))}

        <g transform={`translate(${DEMAND[0]} ${DEMAND[1]})`}>
          <g data-from="2">
            <DemandStation />
          </g>
        </g>
        <g data-from="2" data-delay="0.2">
          <Tag at={DEMAND} text="Demanda técnica" lift={-84} />
        </g>

        <g transform={`translate(${ENGENDRAR[0]} ${ENGENDRAR[1]})`}>
          <g data-from="1">
            <EngendrarStation />
          </g>
        </g>
        <g data-from="1" data-delay="0.2">
          <Tag at={ENGENDRAR} text="Engendrar" lift={-84} />
        </g>

        <Bubble
          at={[CLIENT[0] + client[0] - 46, CLIENT[1] + client[1] - 22]}
          flip
          from={1}
          until={2}
          delay={0.2}
        />
        <Bubble
          at={[
            ENGENDRAR[0] + notebook[0] + 34,
            ENGENDRAR[1] + notebook[1] - 22,
          ]}
          from={1}
          until={2}
          delay={0.8}
        />

        <Sheet travel={2} line={HANDOVER} />
        <Sheet travel={3} line={BRIEF} />
        <Documents travel={4} line={DELIVERY} />
      </g>
    </svg>
  );
}
