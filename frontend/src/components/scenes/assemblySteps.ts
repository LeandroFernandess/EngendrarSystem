/**
 * One step of the assembly scene: the title (step buttons) and what the
 * scene shows (the drawing's accessible description).
 */
export interface AssemblyStep {
  title: string;
  text: string;
}

/** Describes the drawing before the autoplay starts. */
export const ASSEMBLY_INTRO: AssemblyStep = {
  title: "Do modelo ao documento",
  text: "Acompanhe um suporte de fixação ganhar forma: a montagem peça por peça, a vista explodida e a documentação para fabricar.",
};

/**
 * The six steps of the assembly scene , in the order the bracket is
 * built, exploded and documented.
 */
export const ASSEMBLY_STEPS: readonly AssemblyStep[] = [
  {
    title: "Chapa de apoio",
    text: "A base do conjunto: a chapa que recebe o suporte e leva os esforços até a estrutura.",
  },
  {
    title: "Suporte para fixação",
    text: "Cantoneira com dois furos para os parafusos e dois rasgos oblongos, que deixam ajustar a posição da peça fixada.",
  },
  {
    title: "Nervura",
    text: "Reforço triangular entre as abas do suporte: aumenta a rigidez e reduz a deformação sob carga.",
  },
  {
    title: "Fixação",
    text: "Parafusos M20 (DIN 933), arruelas (DIN 125) e porcas (DIN 934) prendem o suporte à chapa de apoio.",
  },
  {
    title: "Vista explodida",
    text: "As peças se separam na ordem de montagem, cada uma numerada, para mostrar o que compõe o conjunto.",
  },
  {
    title: "Documentação técnica",
    text: "A folha reúne as vistas, a lista de materiais e os itens numerados: o conjunto pronto para fabricar.",
  },
];
