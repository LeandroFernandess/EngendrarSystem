import {
  COMPANY,
  ENGENDRAR,
  GEAR,
  gearPoints,
  lanePoints,
  project,
  projectPoint,
  WORLD,
} from "./partnershipGeometry";

/**
 * Art of the partnership scene (RF-15): a client with a stopped machine, the
 * Engendrar platform, the two connectors and the packages. Original drawing,
 * tokens only. Every animated piece carries `data-from` (the step it appears
 * in), `data-until` (the step it leaves in), `data-draw` (a connector drawn in
 * that step) or `data-travel` (a package moving in that step), which the
 * player reads (partnershipPlayer.ts). `data-delay` and `data-leave-delay`
 * hold the start of its entrance or exit inside the step, in seconds.
 */

type Tone = "" | "s" | "a" | "k";

const CONTACT_LANE = lanePoints(-1);
const SOLUTION_LANE = lanePoints(1);

/** Contact (dotted), from the client to Engendrar. */
const CONTACT = `M${CONTACT_LANE.start.join(" ")} L${CONTACT_LANE.end.join(" ")}`;

/** Solution (solid), from Engendrar back to the client. */
const SOLUTION = `M${SOLUTION_LANE.end.join(" ")} L${SOLUTION_LANE.start.join(" ")}`;

/** Start and end of the package that carries the project back (step 4). */
const PROJECT_ROUTE = [
  SOLUTION_LANE.end[0],
  SOLUTION_LANE.end[1] - 8,
  SOLUTION_LANE.start[0],
  SOLUTION_LANE.start[1] - 8,
].join(",");

/** The arrowhead at the client end of the solution line, along its direction. */
const ARROW_ANGLE =
  (Math.atan2(
    SOLUTION_LANE.start[1] - SOLUTION_LANE.end[1],
    SOLUTION_LANE.start[0] - SOLUTION_LANE.end[0],
  ) *
    180) /
  Math.PI;

/** Where the "1 dia útil" tag sits: on the middle of the two lines. */
const DELAY_TAG = [
  (CONTACT_LANE.start[0] +
    CONTACT_LANE.end[0] +
    SOLUTION_LANE.start[0] +
    SOLUTION_LANE.end[0]) /
    4,
  (CONTACT_LANE.start[1] +
    CONTACT_LANE.end[1] +
    SOLUTION_LANE.start[1] +
    SOLUTION_LANE.end[1]) /
    4,
] as const;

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

/**
 * A person is made of volumes, with no face or gender: legs, torso and a round
 * head. This is the screen point over the head of the person standing at
 * ground corner (x, y), where the status badge and the speech bubble hang.
 */
function personAnchor(x: number, y: number): readonly [number, number] {
  return projectPoint(x + 8, y + 6, 14 + 12 + 24 + 11);
}

/** A person standing at ground corner (x, y) of its platform. */
function Person({ x, y, tone }: { x: number; y: number; tone: Tone }) {
  const [hx, hy] = personAnchor(x, y);
  return (
    <>
      <Box x={x} y={y} z={14} w={16} d={12} h={12} />
      <Box x={x} y={y} z={26} w={16} d={12} h={24} tone={tone} />
      <circle className="ps-head" cx={hx} cy={hy} r={11} />
    </>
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
  at: readonly [number, number];
  from: number;
  until?: number;
  delay?: number;
  leaveDelay?: number;
}) {
  return (
    <g transform={`translate(${at[0]} ${at[1] - 42})`}>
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
  at: readonly [number, number];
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

/** A connector drawn by a mask, so dashed and dotted lines can "draw". */
function Line({
  id,
  d,
  kind,
  step,
}: {
  id: string;
  d: string;
  kind: "contact" | "solution";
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
        <path className="ps-draw" d={d} pathLength={1} data-draw={step} />
      </mask>
      <path
        className={`ps-line ps-line--${kind}`}
        d={d}
        mask={`url(#ps-mask-${id})`}
      />
    </>
  );
}

/** A small box that travels between platforms during its step. */
function Package({ travel, path }: { travel: number; path: string }) {
  return (
    <g className="ps-pkg" data-travel={travel} data-path={path}>
      <Box x={-7} y={-7} w={14} d={14} h={14} tone="a" />
    </g>
  );
}

/** Name tag of a platform, `lift` units over its center. */
function Tag({
  at,
  text,
  lift,
}: {
  at: readonly [number, number];
  text: string;
  lift: number;
}) {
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

/**
 * The scene drawing. `status` mirrors the badge shown (for tests and readers
 * of the DOM); the animation itself is driven by the player.
 */
export default function PartnershipArt({
  status,
}: {
  status: "none" | "problem" | "solved";
}) {
  const client = personAnchor(-40, 34);
  const engineer = personAnchor(38, 6);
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
          <stop offset="0" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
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

      <g transform={`translate(${WORLD.x} ${WORLD.y}) scale(${WORLD.scale})`}>
        <Line id="contact" kind="contact" step={2} d={CONTACT} />
        <Line id="solution" kind="solution" step={4} d={SOLUTION} />
        <g data-from="4" data-delay="1">
          <path
            className="ps-arrow"
            d="M0 0 L-15 -7 L-15 7 Z"
            transform={`translate(${SOLUTION_LANE.start.join(" ")}) rotate(${ARROW_ANGLE})`}
          />
        </g>

        <g transform={`translate(${COMPANY[0]} ${COMPANY[1]})`}>
          <g>
            <Box x={-60} y={-60} w={120} d={120} h={14} tone="s" />
            <Box x={-44} y={-36} z={14} w={62} d={50} h={28} />
            <Box x={-44} y={-36} z={42} w={62} d={50} h={4} tone="a" />
            <Box x={8} y={-52} z={14} w={10} d={10} h={50} tone="k" />
            <Box x={26} y={26} z={14} w={28} d={22} h={14} />
            <polygon
              className="iso iso-ar ps-gear"
              data-gear-z={GEAR.z - 5}
              points={gearPoints(0, GEAR.z - 5)}
            />
            <polygon
              className="iso iso-at ps-gear"
              data-gear-z={GEAR.z}
              points={gearPoints(0, GEAR.z)}
            />
            <Person x={-40} y={34} tone="a" />
            <Badge
              kind="problem"
              at={client}
              from={1}
              until={4}
              leaveDelay={1.25}
            />
            <Badge kind="solved" at={client} from={4} delay={1.4} />
            <Bubble
              at={[client[0] - 46, client[1] - 30]}
              flip
              from={3}
              until={4}
              delay={0.15}
            />
          </g>
        </g>
        <Tag at={COMPANY} text="Sua empresa" lift={142} />

        <g transform={`translate(${ENGENDRAR[0]} ${ENGENDRAR[1]})`}>
          <g data-from="2">
            <Box x={-60} y={-60} w={120} d={120} h={14} tone="s" />
            <Box x={-48} y={-44} z={14} w={78} d={80} h={6} />
            <path
              className="ps-sheet"
              d={`M${project(-38, -28, 20)} L${project(24, -28, 20)} M${project(-38, -14, 20)} L${project(12, -14, 20)} M${project(-38, 24, 20)} L${project(18, 24, 20)}`}
            />
            <Box x={-16} y={-14} z={20} w={36} d={36} h={10} tone="a" />
            <Box x={-6} y={-4} z={30} w={16} d={16} h={12} />
            <Person x={38} y={6} tone="k" />
          </g>
          <g>
            <Bubble
              at={[engineer[0] + 46, engineer[1] - 30]}
              from={3}
              until={4}
              delay={0.7}
            />
          </g>
        </g>
        <g data-from="2" data-delay="0.2">
          <Tag at={ENGENDRAR} text="Engendrar" lift={116} />
        </g>

        <g data-from="3" data-delay="0.3">
          <g transform={`translate(${DELAY_TAG[0]} ${DELAY_TAG[1]})`}>
            <g className="ps-tag">
              <rect x={-42} y={-13} width={84} height={26} rx={13} />
              <text textAnchor="middle" dominantBaseline="central">
                1 dia útil
              </text>
            </g>
          </g>
        </g>

        <Package travel={4} path={PROJECT_ROUTE} />
      </g>
    </svg>
  );
}
