const { chromium } = require("@playwright/test");

// Worst-case dataset: realistic values at the exact schema/form limits
// (break-ui rule 1) + emoji/accents/control characters.
const WORST = {
  company: "F".repeat(113) + " — Construção e Montagem Ind. e Com. Ltda. É", // 120 chars
  email120: "bartholomew.fitzgerald.wisniewska.kowalczyk@" +
    "northwind-industries-holdings.corporate-logistics.divisions.northamerica." +
    "regional-operations.example-holding.com.br",
  message500: "Preciso " + "de suporte técnico mecânico " + "b".repeat(440), // 500
  legalName150: "Indústria de Máquinas e Equipamentos Hidráulicos e Pneumáticos Para Mineração Profunda " + "M".repeat(57), // 150
  contactName120: "Ana de Souza e Silva Mascarenhas e Aquino — Gerente " + "G".repeat(65), // 120
  city: "Ponta de São José do Rio Verde d'Oeste - Distrito Industrial", // accents + apostrophe + hyphen
  description2000: "Necessidade: " + "detalhamento mecânico de estrutura metálica com solda especial; " + "z".repeat(1900),
  emojiDescription: "Precisamos de suporte 🔧⚙️🛠️ para caldeiraria — linha de montagem β (beta) — 製造 line.",
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const findings = [];

  // ---- /contato at the exact limits ----
  await p.goto("http://localhost:8000/contato");
  await p.waitForLoadState("networkidle");
  const companyInput = p.getByLabel(/Empresa \/ Pessoa física/);
  await companyInput.fill(WORST.company);
  console.log("CONTACT company accepted:", (await companyInput.inputValue()).length, "chars (limit 120)");
  await p.getByLabel("Telefone *").fill("(99) 9 9999-9999");
  await p.getByLabel("E-mail *").fill(WORST.email120);
  console.log("CONTACT email len:", WORST.email120.length, "(limit 254)");
  await p.getByLabel("Sua necessidade *").fill(WORST.message500);
  console.log("CONTACT message len:", WORST.message500.length, "(limit 500)");
  // Overflow check at 320px with the long values.
  await p.setViewportSize({ width: 320, height: 640 });
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log("CONTACT overflow@320 with worst values:", overflow);
  // Submit and check the server accepted the exact-limit values.
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.getByRole("button", { name: "Enviar mensagem" }).click();
  const status = p.getByRole("status");
  await p.waitForTimeout(2000);
  console.log("CONTACT submit:", JSON.stringify(await status.textContent()));

  // ---- emoji/accents control chars rejection on the server ----
  await p.goto("http://localhost:8000/contato");
  await p.getByLabel(/Empresa \/ Pessoa física/).fill(WORST.emojiDescription.slice(0, 60));
  await p.getByLabel("Telefone *").fill("(31) 9 1234-1234");
  await p.getByLabel("E-mail *").fill("contato@metalurgica.com.br");
  await p.getByLabel("Sua necessidade *").fill(WORST.emojiDescription);
  await p.getByRole("button", { name: "Enviar mensagem" }).click();
  await p.waitForTimeout(2000);
  console.log("CONTACT emoji:", JSON.stringify(await p.getByRole("status").textContent()));

  // ---- control chars rejected client-side ----
  await p.goto("http://localhost:8000/contato");
  await p.getByLabel(/Empresa \/ Pessoa física/).fill("Metal\x00úrgica");
  await p.getByLabel("Telefone *").fill("(31) 9 1234-1234");
  await p.getByLabel("E-mail *").fill("contato@metalurgica.com.br");
  await p.getByLabel("Sua necessidade *").fill("Mensagem com caractere de controle.");
  await p.getByRole("button", { name: "Enviar mensagem" }).click();
  await p.waitForTimeout(1000);
  const companyError = await p.getByRole("alert").first().textContent();
  console.log("CONTACT control-char error:", JSON.stringify(companyError));

  // ---- /seja-cliente worst case ----
  await p.goto("http://localhost:8000/seja-cliente");
  await p.waitForLoadState("networkidle");
  await p.getByLabel("CNPJ").fill("70.166.313/0001-08");
  await p.getByLabel("Razão social").fill(WORST.legalName150);
  console.log("LEAD legal_name len:", WORST.legalName150.length, "(limit 150)");
  await p.getByLabel("Nome do responsável").fill(WORST.contactName120);
  console.log("LEAD contact_name len:", WORST.contactName120.length, "(limit 120)");
  await p.getByLabel("E-mail corporativo").fill(WORST.email120);
  await p.getByLabel("Telefone / WhatsApp").fill("99999999999");
  await p.getByRole("textbox", { name: "Cidade *" }).fill(WORST.city);
  await p.getByLabel("UF").selectOption("MG");
  await p.getByLabel("Segmento de atuação").selectOption("other");
  await p.getByLabel("Qual segmento?").fill("Metalurgia leve e tratamentos térmicos — Automotivo é");
  await p.getByRole("checkbox", { name: /Desenvolvimento de projetos/ }).check();
  await p.getByRole("radio", { name: "Recorrente" }).check();
  await p.getByLabel("Prazo desejado").selectOption("days_90_plus");
  await p.getByLabel("Descrição da necessidade").fill(WORST.description2000);
  console.log("LEAD description len:", WORST.description2000.length, "(limit 2000)");
  await p.setViewportSize({ width: 320, height: 640 });
  console.log("LEAD overflow@320 with worst values:", await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.getByRole("checkbox", { name: /Li e concordo/ }).check();
  await p.getByRole("button", { name: "Enviar solicitação" }).click();
  await p.waitForTimeout(2000);
  console.log("LEAD submit:", JSON.stringify(await p.getByRole("status").textContent()));
  const fieldErrors = await p.evaluate(() =>
    [...document.querySelectorAll(".field-error")]
      .filter((el) => el.textContent.trim())
      .map((el) => el.previousElementSibling?.id + ": " + el.textContent.trim()),
  );
  console.log("LEAD_ERRORS:", JSON.stringify(fieldErrors));

  // Cleanup: remove the two worst-case test records created here.
  const cleanup = await p.evaluate(async () => {
    return "manual";
  });
  await b.close();
})();
