import { useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useGSAP } from "@gsap/react";
import { reducedMotion } from "../../lib/gsapMotion";
import ButtonFace from "../ButtonFace";
import DotFace from "../DotFace";
import ActionIcon from "./ActionIcon";
import AssemblySheet from "./AssemblySheet";
import { BALLOONS, ITEMS, LAYERS, VIEW } from "./assemblyModel";
import { createAssemblyPlayer } from "./assemblyPlayer";
import { ASSEMBLY_INTRO, ASSEMBLY_STEPS } from "./assemblySteps";
import type { PlayMode, Player } from "./scenePlayer";

const STEP_COUNT = ASSEMBLY_STEPS.length;
const [VX, VY, VW, VH] = VIEW;
const GRID_PAD = 200;

/**
 * 2.5D scene of a real assembly in the header of /projetos (RF-03), after the
 * client's reference model and drawing: a fixing bracket is built piece by
 * piece (support plate, bracket, rib, bolts with washers and nuts), pulled
 * apart in the exploded view with numbered items, and closes on its technical
 * drawing sheet. The controls and the autoplay are the ones of the
 * partnership scene (shared player); the panel of the current step is
 * portaled into `panelSlot`, in the text column of the header, and only a
 * change the visitor makes is announced.
 */
export default function AssemblyScene({
  panelSlot,
}: {
  panelSlot: HTMLElement | null;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const playerRef = useRef<Player | null>(null);
  const [step, setStep] = useState(() => (reducedMotion() ? STEP_COUNT : 0));
  const [mode, setMode] = useState<PlayMode>("stopped");
  const [announcement, setAnnouncement] = useState("");

  useGSAP(
    (_context, contextSafe) => {
      const root = rootRef.current;
      if (!root || !contextSafe) return;
      const player = createAssemblyPlayer(
        root,
        contextSafe,
        { onStep: setStep, onMode: setMode, onAnnounce: setAnnouncement },
        reducedMotion() ? STEP_COUNT : 0,
      );
      playerRef.current = player;
      return () => {
        player.destroy();
        playerRef.current = null;
      };
    },
    { scope: rootRef },
  );

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowRight" && step < STEP_COUNT) {
      event.preventDefault();
      playerRef.current?.go(step + 1, true);
    } else if (event.key === "ArrowLeft" && step > 1) {
      event.preventDefault();
      playerRef.current?.go(step - 1, true);
    }
  };

  const info = step === 0 ? ASSEMBLY_INTRO : ASSEMBLY_STEPS[step - 1];
  const running = mode === "running";

  return (
    <>
      <section
        ref={rootRef}
        className="asm"
        aria-label="Montagem de um projeto"
        onKeyDown={onKeyDown}
        onPointerEnter={() => playerRef.current?.hold("pointer", true)}
        onPointerLeave={() => playerRef.current?.hold("pointer", false)}
        onFocus={() => playerRef.current?.hold("focus", true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            playerRef.current?.hold("focus", false);
          }
        }}
      >
        <div className="ps-bar">
          <ol className="ps-steps" aria-label="Etapas da montagem">
            {ASSEMBLY_STEPS.map((item, index) => {
              const number = index + 1;
              return (
                <li key={item.title}>
                  <button
                    type="button"
                    className="ps-step dot-btn press"
                    data-done={step >= number}
                    aria-current={step === number ? "step" : undefined}
                    aria-label={`Etapa ${number}: ${item.title}`}
                    onClick={() => playerRef.current?.go(number, true)}
                  >
                    <span className="ps-step__dot" aria-hidden="true">
                      <DotFace>{number}</DotFace>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="ps-actions">
            <button
              type="button"
              className="btn-outline ps-action"
              disabled={mode === "stopped" && step >= STEP_COUNT}
              onClick={() => playerRef.current?.toggle()}
            >
              <ButtonFace
                icon={<ActionIcon kind={running ? "pause" : "play"} />}
              >
                <span className="ps-action__text">
                  {running ? "Pausar" : "Continuar"}
                </span>
              </ButtonFace>
            </button>
            <button
              type="button"
              className="btn-outline ps-action"
              onClick={() => playerRef.current?.restart()}
            >
              <ButtonFace icon={<ActionIcon kind="repeat" />}>
                <span className="ps-action__text">Repetir</span>
              </ButtonFace>
            </button>
          </div>
        </div>

        <div className="asm-stage" data-step={step}>
          <svg
            className="asm-svg"
            viewBox={`${VX} ${VY} ${VW} ${VH}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-labelledby="asm-title"
          >
            <title id="asm-title">
              Suporte de fixação em perspectiva isométrica: chapa de apoio,
              suporte, nervura, parafusos, arruelas e porcas, montados e em
              vista explodida.
            </title>
            <defs>
              <pattern
                id="asm-grid"
                width="34.64"
                height="20"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M0 10 L17.32 0 L34.64 10 L17.32 20 Z"
                  className="iso-grid-line"
                />
              </pattern>
              <radialGradient id="asm-fade" cx="50%" cy="50%" r="55%">
                <stop offset="0" stopColor="var(--color-mask)" />
                <stop
                  offset="1"
                  stopColor="var(--color-mask)"
                  stopOpacity="0"
                />
              </radialGradient>
              <mask id="asm-grid-mask">
                <rect
                  x={VX - GRID_PAD}
                  y={VY - GRID_PAD}
                  width={VW + GRID_PAD * 2}
                  height={VH + GRID_PAD * 2}
                  fill="url(#asm-fade)"
                />
              </mask>
            </defs>
            <rect
              x={VX - GRID_PAD}
              y={VY - GRID_PAD}
              width={VW + GRID_PAD * 2}
              height={VH + GRID_PAD * 2}
              fill="url(#asm-grid)"
              mask="url(#asm-grid-mask)"
            />

            <g
              className="asm-world"
              style={{ transformOrigin: `${VX + VW}px ${VY}px` }}
            >
              {LAYERS.map((layer) => (
                <g key={layer.key} className="asm-part" data-part={layer.part}>
                  {layer.shank !== undefined && (
                    <path className="iso iso-l" data-shank={layer.shank} d="" />
                  )}
                  {layer.faces.map(([cls, d], index) => (
                    <path key={index} className={`iso iso-${cls}`} d={d} />
                  ))}
                </g>
              ))}

              <g className="asm-balloons">
                {BALLOONS.map(({ item, at, center }) => (
                  <g key={item}>
                    <path
                      className="asm-leader"
                      d={`M${at[0]} ${at[1]} L${center[0]} ${center[1]}`}
                    />
                    <circle
                      className="asm-balloon"
                      cx={center[0]}
                      cy={center[1]}
                      r="15"
                    />
                    <text
                      className="asm-balloon-text"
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
            </g>
          </svg>
          <table className="asm-legend">
            <caption className="visually-hidden">
              Lista de materiais da vista explodida
            </caption>
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Descrição</th>
                <th scope="col">Qtd.</th>
              </tr>
            </thead>
            <tbody>
              {ITEMS.map(({ item, name, qty }) => (
                <tr key={item}>
                  <td>
                    <span className="asm-legend__item">{item}</span>
                  </td>
                  <td>{name}</td>
                  <td>{qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="asm-sheet">
            <AssemblySheet />
          </div>
        </div>
        <p className="visually-hidden" role="status" aria-live="polite">
          {announcement}
        </p>
      </section>

      {panelSlot &&
        createPortal(
          <div className="ps-panel">
            <p className="ps-panel__count" aria-hidden="true">
              {step === 0 ? "Montagem" : `Etapa ${step} de ${STEP_COUNT}`}
            </p>
            <h2 className="ps-panel__title">{info.title}</h2>
            <p className="ps-panel__text">{info.text}</p>
          </div>,
          panelSlot,
        )}
    </>
  );
}
