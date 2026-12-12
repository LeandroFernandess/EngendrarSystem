import { useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useGSAP } from "@gsap/react";
import { reducedMotion } from "../../lib/gsapMotion";
import ButtonFace from "../ButtonFace";
import DotFace from "../DotFace";
import PartnershipArt from "./PartnershipArt";
import { createPlayer, type PlayMode, type Player } from "./partnershipPlayer";
import { PARTNERSHIP_INTRO, PARTNERSHIP_STEPS } from "./partnershipSteps";

const STEP_COUNT = PARTNERSHIP_STEPS.length;

/** Icon of an action, shown in place of its text below 640 px. */
function ActionIcon({ kind }: { kind: "pause" | "play" | "repeat" }) {
  const paths = {
    pause: <path d="M7 5v14M17 5v14" />,
    play: <path d="M8 5l11 7-11 7z" />,
    repeat: (
      <path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" />
    ),
  };
  return (
    <svg
      className="ps-action__icon"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[kind]}
    </svg>
  );
}

/**
 * 2.5D scene of the partnership between Engendrar and the client, in the
 * header of /seja-cliente (RF-15): the cycle of four steps in which the client
 * gets in touch, hands over the technical demand, Engendrar develops the
 * solution and sends it back as a technical document. This component draws the scene, with the legend and the controls
 * above the card, and mirrors the state of the player (partnershipPlayer.ts).
 * The panel of the current step is portaled into `panelSlot`, in the text
 * column of the header. It is not a live region: only a change the visitor
 * makes is announced, through a hidden status, so the autoplay never talks
 * over a screen reader.
 */
export default function PartnershipScene({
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
      const player = createPlayer(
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

  const info = step === 0 ? PARTNERSHIP_INTRO : PARTNERSHIP_STEPS[step - 1];
  const running = mode === "running";
  const status =
    step === 0 ? "none" : step >= STEP_COUNT ? "solved" : "problem";

  return (
    <>
      <section
        ref={rootRef}
        className="ps"
        aria-label="Como funciona a parceria"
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
          <ol className="ps-steps" aria-label="Etapas da parceria">
            {PARTNERSHIP_STEPS.map((item, index) => {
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

        <ul className="ps-legend" aria-label="Legenda das linhas">
          <li className="ps-legend__item ps-legend__item--contact">contato</li>
          <li className="ps-legend__item ps-legend__item--demand">demanda</li>
          <li className="ps-legend__item ps-legend__item--solution">solução</li>
        </ul>

        <div className="ps-stage">
          <PartnershipArt status={status} />
        </div>
        <p className="visually-hidden" role="status" aria-live="polite">
          {announcement}
        </p>
      </section>

      {panelSlot &&
        createPortal(
          <div className="ps-panel">
            <p className="ps-panel__count" aria-hidden="true">
              {step === 0 ? "Parceria" : `Etapa ${step} de ${STEP_COUNT}`}
            </p>
            <h2 className="ps-panel__title">{info.title}</h2>
            <p className="ps-panel__text">{info.text}</p>
          </div>,
          panelSlot,
        )}
    </>
  );
}
