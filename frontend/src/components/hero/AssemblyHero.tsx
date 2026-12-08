import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { prefersReducedMotion } from "../../lib/motion";
import { PARTS } from "./assemblyGeometry";

/**
 * Hero illustration (2026-12-08): an isometric (2.5D) mechanical assembly
 * that builds itself step by step — base, housing, gear, fasteners — and
 * ends as a dimensioned drawing, the work Engendrar delivers ("do conceito
 * à documentação de fabricação"). Inspired by step-driven isometric scenes
 * (designed-to-scale): the visitor drives it with the step buttons, replays
 * it and toggles an exploded view with BOM-style balloons.
 *
 * Inline SVG generated from a 3D model (scratchpad iso_gen.py → assembly
 * Geometry.ts): no image request, no library. Motion: one autoplay on load
 * (the page's orchestrated moment), then only in response to the visitor;
 * CSS transitions on transform/opacity, interruptible. With reduced motion
 * the assembly is shown complete and changes are instant.
 */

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

/** Part -> step that reveals it, exploded lift (user units) and draw order. */
const PART_LAYOUT: Array<{ id: keyof typeof PARTS; step: number; lift: number }> = [
  { id: "base", step: 1, lift: 0 },
  { id: "boltsBack", step: 4, lift: -38 },
  { id: "housing", step: 2, lift: -75 },
  { id: "boltFront", step: 4, lift: -38 },
  { id: "gear", step: 3, lift: -140 },
  { id: "nut", step: 4, lift: -200 },
];

/**
 * Balloons for the exploded view, numbered like the steps (1 Base, 2 Mancal,
 * 3 Engrenagem, 4 Fixação) so the two numberings never disagree:
 * [step, leader start x,y, balloon x,y].
 */
const BALLOONS: Array<[number, number, number, number, number]> = [
  [1, -160, -9, -210, -28],
  [4, -113, -62, -210, -92],
  [2, -62, -130, -210, -160],
  [3, -113, -243, -210, -248],
  [4, -24, -336, -150, -350],
];

const AUTOPLAY_START_MS = 450;
const AUTOPLAY_STEP_MS = 720;

export default function AssemblyHero() {
  const [step, setStep] = useState(() => (prefersReducedMotion() ? STEPS.length : 0));
  const [exploded, setExploded] = useState(false);
  const timers = useRef<number[]>([]);

  const stopAutoplay = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  /** Schedules the step-by-step build (state changes happen in timers). */
  const schedule = () => {
    STEPS.forEach((_, index) => {
      timers.current.push(
        window.setTimeout(() => setStep(index + 1), AUTOPLAY_START_MS + index * AUTOPLAY_STEP_MS),
      );
    });
  };

  const play = () => {
    stopAutoplay();
    if (prefersReducedMotion()) {
      setStep(STEPS.length);
      return;
    }
    setStep(0);
    schedule();
  };

  // One autoplay on load; the initial step is already 0 (or complete with
  // reduced motion), so the effect only schedules timers.
  useEffect(() => {
    if (!prefersReducedMotion()) schedule();
    return stopAutoplay;
  }, []);

  const goTo = (target: number) => {
    stopAutoplay();
    setStep(target);
  };

  const current = STEPS[Math.max(step, 1) - 1];
  const complete = step >= STEPS.length;

  return (
    <figure className="asm" aria-labelledby="asm-caption">
      <div className="asm-stage" data-exploded={exploded} data-step={step}>
        {/* Caption pill: what the current step adds. */}
        <p className="asm-pill" aria-hidden="true">
          <span className="asm-pill__step">{Math.max(step, 1)}</span>
          <span>
            <strong>{current.title}.</strong> {current.text}
          </span>
        </p>

        <svg
          className="asm-svg"
          viewBox="-250 -470 500 645"
          role="img"
          aria-labelledby="asm-title"
        >
          <title id="asm-title">
            Montagem ilustrativa de um conjunto mecânico em perspectiva isométrica: base,
            mancal, engrenagem e fixação, com cotas.
          </title>
          <defs>
            <pattern id="asm-grid" width="34.64" height="20" patternUnits="userSpaceOnUse">
              <path d="M0 10 L17.32 0 L34.64 10 L17.32 20 Z" className="asm-grid-line" />
            </pattern>
            <radialGradient id="asm-fade" cx="50%" cy="60%" r="55%">
              <stop offset="0" stopColor="white" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id="asm-grid-mask">
              <rect x="-250" y="-470" width="500" height="645" fill="url(#asm-fade)" />
            </mask>
          </defs>

          {/* Isometric floor grid. */}
          <rect
            x="-250"
            y="-470"
            width="500"
            height="645"
            fill="url(#asm-grid)"
            mask="url(#asm-grid-mask)"
          />

          <g className="asm-part" data-state="shown">
            {PARTS.slab.map(([cls, d], index) => (
              <path key={index} className={`iso iso-${cls}`} d={d} />
            ))}
          </g>

          {PART_LAYOUT.map(({ id, step: reveal, lift }) => (
            <g
              key={id}
              className="asm-part"
              data-state={step >= reveal ? "shown" : "hidden"}
              style={{ "--lift": `${lift}px` } as CSSProperties}
            >
              {PARTS[id].map(([cls, d], index) => (
                <path key={index} className={`iso iso-${cls}`} d={d} />
              ))}
            </g>
          ))}

          {/* Centerline (dash-dot), drawn over the parts in the dimension step,
              as in a technical drawing. */}
          <path
            className="asm-dim asm-centerline"
            d="M0 24 V-196"
            pathLength={1}
            data-on={complete && !exploded}
          />

          {/* Dimensions: overall height and gear diameter. */}
          <g className="asm-dims" data-on={complete && !exploded}>
            <path className="asm-dim" pathLength={1} d="M34 -144 H190 M118 -18 H190 M176 -144 V-18" />
            <path className="asm-dim asm-arrow" pathLength={1} d="M170 -134 L176 -144 L182 -134 M170 -28 L176 -18 L182 -28" />
            <g className="asm-label" transform="translate(176 -81)">
              <rect x="-26" y="-14" width="52" height="28" rx="14" />
              <text textAnchor="middle" dominantBaseline="central">144</text>
            </g>
            <path className="asm-dim" pathLength={1} d="M-113 -103 L-150 -176 H-188" />
            <g className="asm-label" transform="translate(-188 -176)">
              <rect x="-36" y="-14" width="72" height="28" rx="14" />
              <text textAnchor="middle" dominantBaseline="central">Ø184</text>
            </g>
          </g>

          {/* BOM balloons, exploded view only. */}
          <g className="asm-balloons" data-on={exploded && complete}>
            {BALLOONS.map(([item, x0, y0, x1, y1]) => (
              <g key={`${item}-${x1}-${y1}`}>
                <path className="asm-leader" d={`M${x0} ${y0} L${x1 + 15} ${y1}`} />
                <circle className="asm-balloon" cx={x1} cy={y1} r="15" />
                <text className="asm-balloon-text" x={x1} y={y1} textAnchor="middle" dominantBaseline="central">
                  {item}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>

      <figcaption id="asm-caption" className="sr-only">
        Etapas de uma montagem mecânica, da base às cotas de fabricação.
      </figcaption>

      {/* Controls: the visitor drives the assembly. */}
      <div className="asm-controls">
        <ol className="asm-steps" aria-label="Etapas da montagem">
          {STEPS.map((item, index) => {
            const number = index + 1;
            return (
              <li key={item.title}>
                <button
                  type="button"
                  className="asm-step press"
                  data-done={step >= number}
                  aria-current={step === number ? "step" : undefined}
                  aria-label={`Etapa ${number}: ${item.title}. ${item.text}`}
                  onClick={() => goTo(number)}
                >
                  <span className="asm-step__dot" aria-hidden="true">
                    {number}
                  </span>
                  <span className="asm-step__label" aria-hidden="true">
                    {item.title}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="asm-action press"
            aria-pressed={exploded}
            onClick={() => {
              stopAutoplay();
              setStep(STEPS.length);
              setExploded((value) => !value);
            }}
          >
            {exploded ? "Montar conjunto" : "Vista explodida"}
          </button>
          <button
            type="button"
            className="asm-action press"
            onClick={() => {
              setExploded(false);
              play();
            }}
          >
            Montar de novo
          </button>
        </div>
      </div>
    </figure>
  );
}
