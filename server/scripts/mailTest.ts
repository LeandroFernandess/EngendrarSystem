/**
 * Sends one test e-mail through the configured backend (D-20).
 *
 *     npm run mail:test -- contato.engendrar@gmail.com
 *
 * Uses the real contact template, so a delivery validates SMTP, sender and
 * template. Prints the backend, the host and the result; on failure prints
 * the provider's error and exits with 1. The Resend key and the SMTP password
 * never reach the output (they are masked even if an error repeats them).
 */
import { existsSync } from "node:fs";
import { ConfigError, loadConfig } from "../config.js";
import type { Config } from "../config.js";
import { buildContactEmail } from "../emails/notifications.js";
import { createTransport } from "../mail.js";
import type { Transport } from "../mail.js";
import { PATHS } from "../paths.js";

const MASK = "***";
const RECIPIENT_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/** Masks the Resend key and the SMTP password in a text. */
export function scrub(text: string, config: Config): string {
  let result = text;
  for (const secret of [config.email.password]) {
    if (secret.trim()) result = result.replaceAll(secret, MASK);
  }
  return result;
}

/**
 * Runs the probe and returns the exit code.
 *
 * @param write - Receives every output line (stdout or stderr).
 */
export async function runMailTest(
  args: string[],
  config: Config,
  transport: Transport,
  write: (line: string, error?: boolean) => void,
): Promise<number> {
  const recipient = (args[0] ?? "").trim();
  if (!recipient) {
    write("Uso: npm run mail:test -- destinatario@exemplo.com", true);
    return 2;
  }
  if (!RECIPIENT_RE.test(recipient)) {
    write(`Destinatário inválido: '${recipient}'.`, true);
    return 2;
  }
  const message = buildContactEmail(
    {
      company: "Teste de entrega — EngendrarSystem",
      phone: "11999990000",
      email: config.email.defaultFrom,
      message:
        "Mensagem de teste da entrega de e-mail. Se você recebeu este " +
        "e-mail, o provedor, o remetente e os modelos estão funcionando.",
    },
    new Date(),
    config,
  );
  message.to = [recipient];
  write(
    `Backend: ${config.email.backend} · host: ${config.email.host || "—"} · remetente: ${message.from}`,
  );
  try {
    await transport.send(message);
  } catch (error) {
    write(`Falha ao enviar: ${scrub(String((error as Error)?.message ?? error), config)}`, true);
    return 1;
  }
  write(`E-mail de teste entregue ao backend para ${recipient}.`);
  return 0;
}

const invokedDirectly = process.argv[1]?.includes("mailTest");
if (invokedDirectly) {
  if (process.env.NODE_ENV !== "production" && existsSync(PATHS.envFile)) {
    process.loadEnvFile(PATHS.envFile);
  }
  try {
    const config = loadConfig();
    const code = await runMailTest(
      process.argv.slice(2),
      config,
      createTransport(config),
      (line, error) => (error ? console.error : console.log)(line),
    );
    process.exit(code);
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}
