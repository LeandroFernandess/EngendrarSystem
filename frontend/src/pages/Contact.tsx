import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { postJson } from "../lib/api";
import {
  COMPANY_MAX,
  MESSAGE_MAX,
  maskPhone,
  onlyDigits,
  validateContact,
  type ContactErrors,
  type ContactValues,
} from "../lib/contactValidation";

/**
 * /contato (RF-08, RF-09): e-mail form + WhatsApp button, mirroring the
 * portfolio behaviour. Per-field errors linked via aria-describedby, visible
 * `n / 500` counter with aria-live, disabled submit while sending, success
 * status and form reset. The honeypot field `website` is a visually hidden
 * input; bots filling it get the identical success (server-side).
 */

const EMPTY: ContactValues = { company: "", phone: "", email: "", message: "" };

export default function Contact() {
  const [values, setValues] = useState<ContactValues>(EMPTY);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<{ kind: "success" | "error" | "sending" | null; text: string }>({
    kind: null,
    text: "",
  });
  const formRef = useRef<HTMLFormElement>(null);

  const setField = (name: keyof ContactValues, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    // Clear the field error as the visitor edits it.
    setErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateContact(values);
    setErrors(found);
    const firstInvalid = (Object.keys(found) as Array<keyof ContactValues>)[0];
    if (firstInvalid) {
      // RF-08/RNF-04: focus the first invalid field, announce the status.
      setStatus({ kind: "error", text: "Verifique os campos destacados." });
      formRef.current?.querySelector<HTMLElement>(`#contact-${firstInvalid}`)?.focus();
      return;
    }
    setStatus({ kind: "sending", text: "Enviando…" });
    const result = await postJson("/api/contact/", {
      company: values.company.trim(),
      phone: onlyDigits(values.phone),
      email: values.email.trim().toLowerCase(),
      message: values.message.trim(),
      website: "",
    });
    if (result.ok) {
      setStatus({ kind: "success", text: result.data.message });
      setValues(EMPTY);
      return;
    }
    if (result.error.fields) {
      setErrors(result.error.fields as ContactErrors);
    }
    setStatus({ kind: "error", text: result.error.message });
  };

  const messageCount = values.message.length;
  const sending = status.kind === "sending";

  return (
    <section className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Contato</h1>
      <p className="mt-3 max-w-xl text-lg text-fg-soft">
        Conte sobre sua necessidade. Respondemos por e-mail em até 1 dia útil.
      </p>

      <div className="mt-6">
        <a
          href="/api/whatsapp/?origem=contato"
          className="btn-outline"
        >
          Conversar pelo WhatsApp
        </a>
      </div>

      <form
        ref={formRef}
        className="contact-form mt-10 max-w-xl"
        onSubmit={handleSubmit}
        noValidate
      >
        {/* Honeypot (RF-08): hidden from real users; empty on legitimate sends. */}
        <div aria-hidden="true" className="hp-field">
          <label htmlFor="contact-website">Website</label>
          <input
            type="text"
            id="contact-website"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value=""
            onChange={() => undefined}
            readOnly
          />
        </div>

        <div className="field">
          <label htmlFor="contact-company">
            Empresa / Pessoa física <span className="req">*</span>
          </label>
          <input
            type="text"
            id="contact-company"
            name="company"
            value={values.company}
            onChange={(event) => setField("company", event.target.value)}
            maxLength={COMPANY_MAX}
            autoComplete="organization"
            aria-describedby="contact-company-error"
            aria-invalid={errors.company ? true : undefined}
          />
          <span className="field-error" id="contact-company-error" role="alert">
            {errors.company ?? ""}
          </span>
        </div>

        <div className="field">
          <label htmlFor="contact-phone">
            Telefone <span className="req">*</span>
          </label>
          <input
            type="tel"
            id="contact-phone"
            name="phone"
            value={values.phone}
            onChange={(event) => setField("phone", maskPhone(event.target.value))}
            inputMode="numeric"
            placeholder="(31) 9 1234-1234"
            autoComplete="tel"
            aria-describedby="contact-phone-error"
            aria-invalid={errors.phone ? true : undefined}
          />
          <span className="field-error" id="contact-phone-error" role="alert">
            {errors.phone ?? ""}
          </span>
        </div>

        <div className="field">
          <label htmlFor="contact-email">
            E-mail <span className="req">*</span>
          </label>
          <input
            type="email"
            id="contact-email"
            name="email"
            value={values.email}
            onChange={(event) => setField("email", event.target.value)}
            maxLength={254}
            autoComplete="email"
            aria-describedby="contact-email-error"
            aria-invalid={errors.email ? true : undefined}
          />
          <span className="field-error" id="contact-email-error" role="alert">
            {errors.email ?? ""}
          </span>
        </div>

        <div className="field">
          <label htmlFor="contact-message">
            Sua necessidade <span className="req">*</span>
          </label>
          <textarea
            id="contact-message"
            name="message"
            value={values.message}
            onChange={(event) => setField("message", event.target.value)}
            maxLength={MESSAGE_MAX}
            rows={5}
            aria-describedby="contact-counter contact-message-error"
            aria-invalid={errors.message ? true : undefined}
          />
          <span className="field-counter" id="contact-counter" aria-live="polite">
            {messageCount} / {MESSAGE_MAX}
          </span>
          <span className="field-error" id="contact-message-error" role="alert">
            {errors.message ?? ""}
          </span>
        </div>

        <button type="submit" className="btn-primary" disabled={sending}>
          {sending ? "Enviando…" : "Enviar mensagem"}
        </button>
        <p
          className="form-status"
          id="contact-status"
          role="status"
          aria-live="polite"
          data-kind={status.kind ?? undefined}
        >
          {status.text}
        </p>
      </form>
    </section>
  );
}
