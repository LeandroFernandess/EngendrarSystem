import { SYMBOL_PATH, SYMBOL_VIEWBOX } from "../../lib/brandSymbol";
import {
  BALLOONS,
  circle,
  DIM,
  EXPLODED,
  frame,
  ITEMS,
  LAYERS,
  project,
  type Pt,
  roundedRect,
  SHANK_END,
  shankFaces,
  slot,
} from "./assemblyModel";

const { plate, leg, flange, rib, bolt, washer, nut } = DIM;
const HEX_HALF = bolt.across * Math.cos(Math.PI / 6);
const NUT_BACK = plate.x0 - washer.thick;

/** Writes a closed path through 2D points. */
function poly(points: readonly Pt[]): string {
  return (
    points
      .map(
        ([x, y], index) =>
          `${index === 0 ? "M" : "L"}${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`,
      )
      .join(" ") + " Z"
  );
}

/** Rectangle between two corners, as a closed path. */
function box(u0: number, u1: number, v0: number, v1: number): string {
  return poly([
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ]);
}

/** Side view (from +y): x to the right, z up. */
function SideView() {
  const outline = [
    box(plate.x0, plate.x1, -plate.z1, -plate.z0),
    poly([
      [plate.x1, -flange.z1],
      [flange.x1, -flange.z1],
      [flange.x1, -leg.z1],
      [leg.x1, -leg.z1],
      [leg.x1, -leg.z0],
      [plate.x1, -leg.z0],
    ]),
    poly([
      [leg.x1, -rib.top],
      [rib.reach, -rib.top],
      [leg.x1, -rib.foot],
    ]),
    box(
      SHANK_END,
      NUT_BACK - nut.height,
      -bolt.z - bolt.shank,
      -bolt.z + bolt.shank,
    ),
    box(
      NUT_BACK - nut.height,
      NUT_BACK,
      -bolt.z - bolt.across,
      -bolt.z + bolt.across,
    ),
    box(NUT_BACK, plate.x0, -bolt.z - washer.outer, -bolt.z + washer.outer),
    box(
      leg.x1,
      leg.x1 + bolt.head,
      -bolt.z - bolt.across,
      -bolt.z + bolt.across,
    ),
  ];
  const hexEdges = [
    NUT_BACK - nut.height,
    NUT_BACK,
    leg.x1,
    leg.x1 + bolt.head,
  ];
  return (
    <g>
      {outline.map((d) => (
        <path key={d} className="asm-sheet__line" d={d} />
      ))}
      <path
        className="asm-sheet__thin"
        d={[
          `M${hexEdges[0]} ${-bolt.z - bolt.across / 2} H${hexEdges[1]}`,
          `M${hexEdges[0]} ${-bolt.z + bolt.across / 2} H${hexEdges[1]}`,
          `M${hexEdges[2]} ${-bolt.z - bolt.across / 2} H${hexEdges[3]}`,
          `M${hexEdges[2]} ${-bolt.z + bolt.across / 2} H${hexEdges[3]}`,
        ].join(" ")}
      />
    </g>
  );
}

/** Front view (from +x): y to the right, z up. */
function FrontView() {
  const flip = (points: readonly Pt[]) =>
    points.map(([u, v]) => [u, -v] as const);
  return (
    <g>
      <path
        className="asm-sheet__line"
        d={box(-plate.y, plate.y, -plate.z1, -plate.z0)}
      />
      <path
        className="asm-sheet__line"
        d={poly(
          flip(
            roundedRect(-leg.y, leg.y, leg.z0, leg.z1, [
              leg.corner,
              leg.corner,
              0,
              0,
            ]),
          ),
        )}
      />
      <path
        className="asm-sheet__line"
        d={box(-leg.y, leg.y, -flange.z1, -leg.z1)}
      />
      <path
        className="asm-sheet__line"
        d={box(-rib.y, rib.y, -rib.top, -rib.foot)}
      />
      {[-bolt.y, bolt.y].map((y) => (
        <g key={y}>
          <path
            className="asm-sheet__line"
            d={poly(flip(circle(y, bolt.z, bolt.across, 6, Math.PI / 2)))}
          />
          <path
            className="asm-sheet__thin"
            d={poly(flip(circle(y, bolt.z, HEX_HALF * 0.9)))}
          />
        </g>
      ))}
    </g>
  );
}

/** Top view (from +z): x to the right, y down. */
function TopView() {
  const hidden = [
    box(leg.x1, rib.reach, -rib.y, rib.y),
    ...[-bolt.y, bolt.y].map((y) =>
      box(leg.x1, leg.x1 + bolt.head, y - HEX_HALF, y + HEX_HALF),
    ),
  ];
  return (
    <g>
      <path
        className="asm-sheet__line"
        d={box(plate.x0, plate.x1, -plate.y, plate.y)}
      />
      <path
        className="asm-sheet__line"
        d={poly(
          roundedRect(plate.x1, flange.x1, -leg.y, leg.y, [
            0,
            flange.corner,
            flange.corner,
            0,
          ]),
        )}
      />
      {[-bolt.y, bolt.y].map((y) => (
        <g key={y}>
          <path
            className="asm-sheet__line"
            d={poly(slot(DIM.slot.u0, DIM.slot.u1, y, DIM.slot.r))}
          />
          <path
            className="asm-sheet__line"
            d={box(NUT_BACK, plate.x0, y - washer.outer, y + washer.outer)}
          />
          <path
            className="asm-sheet__line"
            d={box(NUT_BACK - nut.height, NUT_BACK, y - HEX_HALF, y + HEX_HALF)}
          />
          <path
            className="asm-sheet__line"
            d={box(
              SHANK_END,
              NUT_BACK - nut.height,
              y - bolt.shank,
              y + bolt.shank,
            )}
          />
        </g>
      ))}
      {hidden.map((d) => (
        <path key={d} className="asm-sheet__hidden" d={d} />
      ))}
    </g>
  );
}

/** The exploded isometric view of the sheet, line art with the item balloons. */
function IsoView() {
  return (
    <g>
      {LAYERS.map((layer) => {
        const [dx, dy] = project(EXPLODED[layer.part]);
        const faces =
          layer.shank === undefined
            ? layer.faces
            : [...shankFaces(layer.shank, SHANK_END), ...layer.faces];
        return (
          <g key={layer.key} transform={`translate(${dx} ${dy})`}>
            {faces.map(([cls, d], index) => (
              <path
                key={index}
                className={cls === "h" ? "asm-sheet__hole" : "asm-sheet__face"}
                d={d}
              />
            ))}
          </g>
        );
      })}
      {BALLOONS.map(({ item, at, center }) => (
        <g key={item}>
          <path
            className="asm-sheet__thin"
            d={`M${at[0]} ${at[1]} L${center[0]} ${center[1]}`}
          />
          <circle
            className="asm-sheet__balloon"
            cx={center[0]}
            cy={center[1]}
            r="14"
          />
          <text
            className="asm-sheet__text"
            x={center[0]}
            y={center[1]}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {item}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Parts list (item, description, quantity) in the top right corner. */
function PartsList() {
  const x = [600, 680, 900, 960];
  const top = 40;
  const head = 40;
  const row = 27;
  const bottom = top + head + row * ITEMS.length;
  return (
    <g>
      <path className="asm-sheet__line" d={box(x[0], x[3], top, bottom)} />
      <path
        className="asm-sheet__thin"
        d={[
          `M${x[1]} ${top} V${bottom}`,
          `M${x[2]} ${top} V${bottom}`,
          ...ITEMS.map(
            (_, index) => `M${x[0]} ${top + head + row * index} H${x[3]}`,
          ),
        ].join(" ")}
      />
      <text
        className="asm-sheet__head"
        x={(x[0] + x[1]) / 2}
        y={top + 16}
        textAnchor="middle"
      >
        Nº DO
      </text>
      <text
        className="asm-sheet__head"
        x={(x[0] + x[1]) / 2}
        y={top + 31}
        textAnchor="middle"
      >
        ITEM
      </text>
      <text
        className="asm-sheet__head"
        x={(x[1] + x[2]) / 2}
        y={top + 25}
        textAnchor="middle"
      >
        DESCRIÇÃO
      </text>
      <text
        className="asm-sheet__head"
        x={(x[2] + x[3]) / 2}
        y={top + 25}
        textAnchor="middle"
      >
        QTD.
      </text>
      {ITEMS.map(({ item, name, qty }, index) => {
        const y = top + head + row * index + row / 2;
        return (
          <g key={item}>
            <text
              className="asm-sheet__cell"
              x={(x[0] + x[1]) / 2}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {item}
            </text>
            <text
              className="asm-sheet__cell"
              x={(x[1] + x[2]) / 2}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {name.toUpperCase()}
            </text>
            <text
              className="asm-sheet__cell"
              x={(x[2] + x[3]) / 2}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {qty}
            </text>
          </g>
        );
      })}
    </g>
  );
}

const ISO_FRAME = frame([5], 0);
const ISO_SCALE = 0.62;

/**
 * The technical drawing sheet that closes the assembly scene (RF-03), after
 * the reference document of the client: side, front and top views, the
 * exploded isometric view with the item balloons, the parts list and the
 * Engendrar mark. Every line comes from the same dimensions as the scene.
 */
export default function AssemblySheet() {
  const isoX = 780 - (ISO_FRAME[0] + ISO_FRAME[2] / 2) * ISO_SCALE;
  const isoY = 430 - (ISO_FRAME[1] + ISO_FRAME[3] / 2) * ISO_SCALE;
  return (
    <svg
      className="asm-sheet__svg"
      viewBox="0 0 1000 707"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        className="asm-sheet__paper"
        x="0"
        y="0"
        width="1000"
        height="707"
      />
      <rect
        className="asm-sheet__line"
        x="24"
        y="24"
        width="952"
        height="659"
      />
      <g transform="translate(118 157) scale(0.95)">
        <SideView />
      </g>
      <g transform="translate(400 157) scale(0.95)">
        <FrontView />
      </g>
      <g transform="translate(118 505) scale(0.95)">
        <TopView />
      </g>
      <g transform={`translate(${isoX} ${isoY}) scale(${ISO_SCALE})`}>
        <IsoView />
      </g>
      <PartsList />
      <g transform="translate(626 598)">
        <svg x="0" y="0" width="54" height="58" viewBox={SYMBOL_VIEWBOX}>
          <path className="asm-sheet__mark" d={SYMBOL_PATH} />
        </svg>
        <path className="asm-sheet__line" d="M76 4 V56" />
        <text className="asm-sheet__brand" x="92" y="42">
          ENGENDRAR
        </text>
      </g>
    </svg>
  );
}
