/** One step of the partnership scene: the title and what the scene shows. */
export interface PartnershipStep {
  title: string;
  text: string;
}

/** Shown before the autoplay starts. */
export const PARTNERSHIP_INTRO: PartnershipStep = {
  title: "Como funciona a parceria",
  text: "Do primeiro contato à solução documentada, pronta para fabricar, em quatro etapas.",
};

/**
 * The four steps of the partnership (RF-15), in the order of the cycle drawn
 * in the scene: contact, demand, development and delivery.
 */
export const PARTNERSHIP_STEPS: readonly PartnershipStep[] = [
  {
    title: "Você entra em contato",
    text: "Pelo formulário ou pelo WhatsApp, você fala com a Engendrar.",
  },
  {
    title: "Você repassa a demanda técnica",
    text: "Requisitos, especificações, desenhos (quando houver) e as condições de fabricação e uso: tudo o que define o problema ou a melhoria.",
  },
  {
    title: "A Engendrar desenvolve a solução",
    text: "A equipe analisa a demanda e trabalha na solução: projeto mecânico, modelagem 3D e detalhamento técnico para fabricação.",
  },
  {
    title: "Você recebe a solução documentada",
    text: "A solução chega em um documento técnico, com desenhos, modelo 3D e lista de materiais, pronto para fabricar.",
  },
];
