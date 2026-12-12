import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "../../lib/gsapMotion";
import { mostlyVisible, VISIBLE_THRESHOLDS } from "../../lib/inView";
import ButtonFace from "../ButtonFace";
import DotFace from "../DotFace";
import { PARTS } from "./assemblyGeometry";

interface Step {
  title: string;
  text: string;
}

const STEPS: Step[] = [
  { title: "Base", text: "Chapa de base com a furação para fixação." },
  { title: "Mancal", text: "Alojamento do rolamento, centrado na base." },
  { title: "Engrenagem", text: "Engrenagem de dentes retos com cubo." },
  { title: "Fixação", text: "Parafusos e porca travam o conjunto." },
  { title: "Cotas", text: "Desenho cotado, pronto para fabricação." },
];

const PART_LAYOUT: Array<{ id: keyof typeof PARTS; step: number }> = [
  { id: "base", step: 1 },
  { id: "boltsBack", step: 4 },
  { id: "housing", step: 2 },
  { id: "boltFront", step: 4 },
  { id: "gear", step: 3 },
  { id: "nut", step: 4 },
];

const BALLOONS: Array<[number, number, number, number, number]> = [
  [1, -160, -9, -210, -28],
  [4, -113, -62, -210, -92],
  [2, -62, -130, -210, -160],
  [3, -113, -243, -210, -248],
  [4, -24, -336, -150, -350],
];

const AUTOPLAY_START_MS = 450;
const AUTOPLAY_STEP_MS = 720;

/**
 * Isometric assembly the visitor builds step by step, with an exploded view.
 * It sits in the header of /projetos (RF-03), in landscape: the controls (the
 * numbered steps and the two actions) are a bar above the card, and the name
 * of the current step is the pill inside it. The autoplay runs once, when
 * half of the card enters the viewport, and any control cancels it. With
 * reduced motion it opens complete.
 */
export default function AssemblyScene() {
  const [step, setStep] = useState(() => (reducedMotion() ? STEPS.length : 0));
  const [exploded, setExploded] = useState(false);
  const timers = useRef<number[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false);

  const stopAutoplay = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  /** Schedules the step-by-step build (state changes happen in timers). */
  const schedule = () => {
    STEPS.forEach((_, index) => {
      timers.current.push(
        window.setTimeout(
          () => setStep(index + 1),
          AUTOPLAY_START_MS + index * AUTOPLAY_STEP_MS,
        ),
      );
    });
  };

  const play = () => {
    stopAutoplay();
    if (reducedMotion()) {
      setStep(STEPS.length);
      return;
    }
    setStep(0);
    schedule();
  };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || reducedMotion()) return;
    if (typeof IntersectionObserver === "undefined") {
      schedule();
      return stopAutoplay;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!mostlyVisible(entries)) return;
        observer.disconnect();
        if (!touched.current) schedule();
      },
      { threshold: VISIBLE_THRESHOLDS },
    );
    observer.observe(stage);
    return () => {
      observer.disconnect();
      stopAutoplay();
    };
  }, []);

  const goTo = (target: number) => {
    touched.current = true;
    stopAutoplay();
    setStep(target);
  };

  const current = STEPS[Math.max(step, 1) - 1];
  const complete = step >= STEPS.length;

  return (
    <figure className="asm" aria-labelledby="asm-caption">
      <div className="asm-bar">
        <ol className="asm-steps" aria-label="Etapas da montagem">
          {STEPS.map((item, index) => {
            const number = index + 1;
            return (
              <li key={item.title}>
                <button
                  type="button"
                  className="asm-step dot-btn press"
                  data-done={step >= number}
                  aria-current={step === number ? "step" : undefined}
                  aria-label={`Etapa ${number}: ${item.title}. ${item.text}`}
                  onClick={() => goTo(number)}
                >
                  <span className="asm-step__dot" aria-hidden="true">
                    <DotFace>{number}</DotFace>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="asm-actions">
          <button
            type="button"
            className="btn-outline asm-action"
            aria-pressed={exploded}
            onClick={() => {
              touched.current = true;
              stopAutoplay();
              setStep(STEPS.length);
              setExploded((value) => !value);
            }}
          >
            <ButtonFace>
              {exploded ? "Montar conjunto" : "Vista explodida"}
            </ButtonFace>
          </button>
          <button
            type="button"
            className="btn-outline asm-action"
            onClick={() => {
              touched.current = true;
              setExploded(false);
              play();
            }}
          >
            <ButtonFace>Montar de novo</ButtonFace>
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className="asm-stage"
        data-exploded={exploded}
        data-step={step}
      >
        <p className="asm-pill" aria-hidden="true">
          <span className="asm-pill__step">{Math.max(step, 1)}</span>
          <span>
            <strong>{current.title}.</strong> {current.text}
          </span>
        </p>

        <svg
          className="asm-svg"
          viewBox="-400 -250 800 500"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-labelledby="asm-title"
        >
          <title id="asm-title">
            Montagem ilustrativa de um conjunto mecânico em perspectiva
            isométrica: base, mancal, engrenagem e fixação, com cotas.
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
            <radialGradient id="asm-fade" cx="50%" cy="55%" r="55%">
              <stop offset="0" stopColor="var(--color-mask)" />
              <stop offset="1" stopColor="var(--color-mask)" stopOpacity="0" />
            </radialGradient>
            <mask id="asm-grid-mask">
              <rect
                x="-400"
                y="-250"
                width="800"
                height="500"
                fill="url(#asm-fade)"
              />
            </mask>
          </defs>

          <rect
            x="-400"
            y="-250"
            width="800"
            height="500"
            fill="url(#asm-grid)"
            mask="url(#asm-grid-mask)"
          />

          <g className="asm-world">
            <g className="asm-part" data-state="shown">
              {PARTS.slab.map(([cls, d], index) => (
                <path key={index} className={`iso iso-${cls}`} d={d} />
              ))}
            </g>

            {PART_LAYOUT.map(({ id, step: reveal }) => (
              <g
                key={id}
                className="asm-part"
                data-part={id}
                data-state={step >= reveal ? "shown" : "hidden"}
              >
                {PARTS[id].map(([cls, d], index) => (
                  <path key={index} className={`iso iso-${cls}`} d={d} />
                ))}
              </g>
            ))}

            <g className="asm-dims" data-on={complete && !exploded}>
              <path
                className="asm-dim"
                pathLength={1}
                d="M34 -144 H190 M118 -18 H190 M176 -144 V-18"
              />
              <path
                className="asm-dim"
                pathLength={1}
                d="M170 -134 L176 -144 L182 -134 M170 -28 L176 -18 L182 -28"
              />
              <g className="asm-label" transform="translate(176 -81)">
                <rect x="-26" y="-14" width="52" height="28" rx="14" />
                <text textAnchor="middle" dominantBaseline="central">
                  144
                </text>
              </g>
              <path
                className="asm-dim"
                pathLength={1}
                d="M-113 -103 L-150 -176 H-188"
              />
              <g className="asm-label" transform="translate(-188 -176)">
                <rect x="-36" y="-14" width="72" height="28" rx="14" />
                <text textAnchor="middle" dominantBaseline="central">
                  Ø184
                </text>
              </g>
            </g>

            <g className="asm-balloons" data-on={exploded && complete}>
              {BALLOONS.map(([item, x0, y0, x1, y1]) => (
                <g key={`${item}-${x1}-${y1}`}>
                  <path
                    className="asm-leader"
                    d={`M${x0} ${y0} L${x1 + 15} ${y1}`}
                  />
                  <circle className="asm-balloon" cx={x1} cy={y1} r="15" />
                  <text
                    className="asm-balloon-text"
                    x={x1}
                    y={y1}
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
      </div>

      <figcaption id="asm-caption" className="visually-hidden">
        Etapas de uma montagem mecânica, da base às cotas de fabricação.
      </figcaption>
    </figure>
  );
}
