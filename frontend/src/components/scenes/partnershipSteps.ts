/** One step of the partnership scene: the title and what the scene shows. */
export interface PartnershipStep {
  title: string;
  text: string;
}

/** Shown before the autoplay starts. */
export const PARTNERSHIP_INTRO: PartnershipStep = {
  title: "Como funciona a parceria",
  text: "Do problema no seu processo à solução pronta para fabricar, em quatro etapas.",
};

/** The four steps of the partnership (RF-15), in the voice of PRD 8.1. */
export const PARTNERSHIP_STEPS: readonly PartnershipStep[] = [
  {
    title: "Um processo travado",
    text: "Uma máquina parada, uma peça que falha ou um processo que não rende: o problema trava a produção.",
  },
  {
    title: "Você conhece a Engendrar",
    text: "Você encontra a Engendrar: projeto mecânico, modelagem 3D e documentação para fabricação, sob demanda.",
  },
  {
    title: "Uma conversa sobre o problema",
    text: "Pelo formulário ou pelo WhatsApp, você conta a demanda. Em até 1 dia útil a Engendrar responde para alinhar escopo e prazo.",
  },
  {
    title: "Problema resolvido",
    text: "O projeto vira peça, máquina ou estrutura pronta para fabricar, e o processo volta a rodar.",
  },
];
