/**
 * Team notification e-mail: the e-mail is the only record (D-08, D-20).
 *
 * Transport by `EMAIL_BACKEND`:
 * - `smtp` (production): the Resend's SMTP (`smtp.resend.com:587`, user
 *   `resend`, STARTTLS) when `RESEND_API_KEY` is set, otherwise the
 *   `EMAIL_*` variables (Gmail or another SMTP);
 * - `console`, `dummy` and `memory` accept a message without delivering it.
 *   Outside development they make the API fail closed with 503, so a visitor
 *   never sees a false success for a lead that exists nowhere.
 *
 * Logs never carry personal data: only the error class of a failure.
 */
import nodemailer from "nodemailer";
import type { Config } from "./config.js";

export interface MailMessage {
  subject: string;
  from: string;
  to: string[];
  replyTo: string[];
  text: string;
  html: string;
}

export interface Transport {
  readonly delivers: boolean;
  send(message: MailMessage): Promise<void>;
}

export interface Logger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export const consoleLogger: Logger = {
  info: (message) => console.info(message),
  warn: (message) => console.warn(message),
  error: (message) => console.error(message),
};

const SUBJECT_MAX_LENGTH = 120;
const SUBJECT_STRIP_RE = /[\x00-\x1f\x7f\r\n\t]+/g;

/** Strips control characters and line breaks (header injection) and truncates. */
export function sanitizeSubject(subject: string): string {
  const cleaned = subject.replace(SUBJECT_STRIP_RE, " ").trim();
  return [...cleaned].slice(0, SUBJECT_MAX_LENGTH).join("");
}

/** Formats a moment as `dd/mm/yyyy às HH:MM` in the site's time zone. */
export function sentAtDisplay(date: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.day}/${parts.month}/${parts.year} às ${parts.hour}:${parts.minute}`;
}

/** Formats a 10/11-digit phone for the e-mail body. */
export function formatPhoneForDisplay(digits: string): string {
  const d = [...(digits || "").replace(/\P{Nd}/gu, "")].slice(0, 11).join("");
  if (d.length === 11)
    return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7, 11)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6, 10)}`;
  return d;
}

/**
 * Returns the team recipients, without duplicates: the SMTP user first, only
 * when it is an address (with the Resend it is `resend`), then
 * `NOTIFICATION_RECIPIENTS`.
 */
export function notificationRecipients(config: Config): string[] {
  const hostUser = config.email.user.trim();
  const candidates = [
    hostUser.includes("@") ? hostUser : "",
    ...config.email.notificationRecipients,
  ];
  return [...new Set(candidates.map((item) => item.trim()).filter(Boolean))];
}

/** Escapes HTML the way Django's autoescape does. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}

/** In-memory transport for tests: keeps every accepted message. */
export class MemoryTransport implements Transport {
  readonly delivers = false;
  readonly outbox: MailMessage[] = [];
  failWith: Error | null = null;

  /** Stores the message, or throws the configured failure. */
  async send(message: MailMessage): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.outbox.push(message);
  }
}

/** Creates the transport of the configured backend. */
export function createTransport(config: Config, logger: Logger = consoleLogger): Transport {
  const { email } = config;
  if (email.backend === "memory") return new MemoryTransport();
  if (email.backend === "dummy") return { delivers: false, send: async () => {} };
  if (email.backend === "console") {
    return {
      delivers: false,
      send: async (message) => {
        logger.info(`[console e-mail] Subject: ${message.subject}\n\n${message.text}`);
      },
    };
  }
  const smtp = nodemailer.createTransport({
    host: email.host,
    port: email.port,
    secure: email.port === 465,
    requireTLS: email.useTls && email.port !== 465,
    auth: email.user || email.password ? { user: email.user, pass: email.password } : undefined,
    connectionTimeout: email.timeoutSeconds * 1000,
    greetingTimeout: email.timeoutSeconds * 1000,
    socketTimeout: email.timeoutSeconds * 1000,
  });
  return {
    delivers: true,
    send: async (message) => {
      await smtp.sendMail({
        from: message.from,
        to: message.to,
        replyTo: message.replyTo,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    },
  };
}

/**
 * Builds and sends a team notification, failing closed outside development.
 *
 * @returns True only when the message had recipients and a transport that
 *   delivers (or one allowed in development) accepted it. False when there are
 *   no recipients, when sending throws, or when a non-delivering backend is
 *   configured without `ALLOW_NON_DELIVERING_BACKEND`.
 */
export async function sendNotification(
  build: () => MailMessage,
  transport: Transport,
  config: Config,
  logger: Logger,
): Promise<boolean> {
  if (!transport.delivers) {
    if (!config.email.allowNonDelivering) {
      logger.error(
        `Notification e-mail not sent: backend ${config.email.backend} does not deliver`,
      );
      return false;
    }
    logger.warn(
      `Notification e-mail backend ${config.email.backend} does not deliver; using it for development or tests`,
    );
  }
  const message = build();
  if (message.to.length === 0) {
    logger.error("Notification e-mail not sent: no recipients configured");
    return false;
  }
  try {
    await transport.send(message);
  } catch (error) {
    const name = error instanceof Error ? error.constructor.name : typeof error;
    logger.error(`Notification e-mail failed: ${name}`);
    return false;
  }
  return true;
}
