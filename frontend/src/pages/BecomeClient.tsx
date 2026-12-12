import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import { Link } from "react-router";
import CityCombobox from "../components/CityCombobox";
import ContactAside from "../components/ContactAside";
import PageHeader from "../components/PageHeader";
import PartnershipPlaceholder from "../components/scenes/PartnershipPlaceholder";
import { maskPhone } from "../lib/contactValidation";
import { maskCnpj } from "../lib/cnpj";
import { postJson } from "../lib/api";
import { SERVICE_OPTIONS } from "../lib/services";
import {
  loadStates,
  STATES_FALLBACK,
  type StateOption,
} from "../lib/localities";
import {
  CITY_MAX,
  CONTACT_NAME_MAX,
  DESCRIPTION_MAX,
  JOB_TITLE_MAX,
  LEGAL_NAME_MAX,
  SEGMENT_OTHER_MAX,
  TRADE_NAME_MAX,
  validateLead,
  type LeadErrors,
  type LeadValues,
} from "../lib/leadValidation";
import ButtonFace from "../components/ButtonFace";

/** The partnership scene is its own chunk: loaded here, not with the app. */
const PartnershipScene = lazy(
  () => import("../components/scenes/PartnershipScene"),
);

const EMPTY: LeadValues = {
  cnpj: "",
  legal_name: "",
  trade_name: "",
  contact_name: "",
  job_title: "",
  email: "",
  phone: "",
  city: "",
  state: "",
  segment: "",
  segment_other: "",
  services: [],
  demand_type: "",
  desired_deadline: "",
  description: "",
  referral_source: "",
  privacy_consent: false,
};

const SEGMENTS: Array<[string, string]> = [
  ["boilermaking", "Caldeiraria"],
  ["metalworking", "Metalúrgica"],
  ["machining", "Usinagem"],
  ["equipment_manufacturer", "Fabricante de equipamentos"],
  ["industrial_maintenance", "Manutenção industrial"],
  ["industry_other", "Indústria — outro ramo"],
  ["other", "Outro"],
];

const DEADLINES: Array<[string, string]> = [
  ["urgent", "Até 15 dias"],
  ["days_30", "Até 30 dias"],
  ["days_60", "Até 60 dias"],
  ["days_90_plus", "90 dias ou mais"],
  ["undefined", "A definir"],
];

const REFERRALS: Array<[string, string]> = [
  ["google", "Google"],
  ["linkedin", "LinkedIn"],
  ["instagram", "Instagram"],
  ["referral", "Indicação"],
  ["event", "Evento/feira"],
  ["portfolio", "Portfólio anterior"],
  ["other", "Outro"],
];

const DRAFT_KEY = "lead-draft";

/**
 * "Seja um cliente" page (RF-10): lead form with mirrored validation, IBGE
 * localities, a sessionStorage draft preserved when the visitor opens the
 * privacy policy, focus on the first invalid field and the WhatsApp CTA with
 * `origem=seja-cliente` (RF-09). The honeypot field `website` is hidden; bots
 * that fill it get the identical success without anything being sent.
 */
export default function BecomeClient() {
  const [values, setValues] = useState<LeadValues>(() => {
    try {
      const draft = sessionStorage.getItem(DRAFT_KEY);
      if (draft) return { ...EMPTY, ...(JSON.parse(draft) as LeadValues) };
    } catch {
      return EMPTY;
    }
    return EMPTY;
  });
  const [errors, setErrors] = useState<LeadErrors>({});
  const [status, setStatus] = useState<{
    kind: "success" | "error" | "sending" | null;
    text: string;
  }>({
    kind: null,
    text: "",
  });
  const formRef = useRef<HTMLFormElement>(null);
  const inFlight = useRef(false);
  const [panelSlot, setPanelSlot] = useState<HTMLElement | null>(null);
  const [states, setStates] = useState<StateOption[]>(STATES_FALLBACK);

  useEffect(() => {
    let current = true;
    loadStates().then((list) => {
      if (current) setStates(list);
    });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    const isBlank =
      !values.cnpj &&
      !values.contact_name &&
      !values.email &&
      !values.description;
    try {
      if (isBlank) sessionStorage.removeItem(DRAFT_KEY);
      else sessionStorage.setItem(DRAFT_KEY, JSON.stringify(values));
    } catch {
      return;
    }
  }, [values]);

  const setField = <K extends keyof LeadValues>(
    name: K,
    value: LeadValues[K],
  ) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found = validateLead(values);
    setErrors(found);
    const firstInvalid = (Object.keys(found) as Array<keyof LeadValues>)[0];
    if (firstInvalid) {
      setStatus({ kind: "error", text: "Verifique os campos destacados." });
      formRef.current
        ?.querySelector<HTMLElement>(`#lead-${firstInvalid}`)
        ?.focus();
      return;
    }
    setStatus({ kind: "sending", text: "Enviando…" });
    inFlight.current = true;
    const result = await postJson("/api/leads/", {
      cnpj: values.cnpj,
      legal_name: values.legal_name.trim(),
      trade_name: values.trade_name.trim(),
      contact_name: values.contact_name.trim(),
      job_title: values.job_title.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone.replace(/\D+/g, ""),
      city: values.city.trim(),
      state: values.state,
      segment: values.segment,
      segment_other: values.segment_other.trim(),
      services: values.services,
      demand_type: values.demand_type,
      desired_deadline: values.desired_deadline,
      description: values.description.trim(),
      referral_source: values.referral_source,
      privacy_consent: values.privacy_consent,
      website: "",
    }).finally(() => {
      inFlight.current = false;
    });
    if (result.ok) {
      setStatus({ kind: "success", text: result.data.message });
      setValues(EMPTY);
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        return;
      }
      return;
    }
    if (result.error.fields) {
      setErrors(result.error.fields as LeadErrors);
    }
    setStatus({ kind: "error", text: result.error.message });
  };

  const descriptionCount = values.description.length;
  const sending = status.kind === "sending";

  const textField = <K extends keyof LeadValues>(
    name: K,
    label: string,
    options: {
      type?: string;
      maxLength?: number;
      autoComplete?: string;
      placeholder?: string;
      onBeforeChange?: (value: string) => string;
      /** Id of a note that describes the field, read before its error. */
      describedBy?: string;
    } = {},
  ) => (
    <div className="field">
      <label htmlFor={`lead-${name}`}>
        {label}{" "}
        <span className="req">
          {options.type === "email" || name === "cnpj" || name === "phone"
            ? "*"
            : name === "trade_name" ||
                name === "job_title" ||
                name === "referral_source"
              ? ""
              : "*"}
        </span>
      </label>
      <input
        type={options.type ?? "text"}
        id={`lead-${name}`}
        name={name}
        value={String(values[name] ?? "")}
        onChange={(event: ChangeEvent<HTMLInputElement>) =>
          setField(
            name,
            (options.onBeforeChange?.(event.target.value) ??
              event.target.value) as LeadValues[K],
          )
        }
        maxLength={options.maxLength}
        autoComplete={options.autoComplete}
        placeholder={options.placeholder}
        aria-describedby={[options.describedBy, `lead-${name}-error`]
          .filter(Boolean)
          .join(" ")}
        aria-invalid={errors[name] ? true : undefined}
      />
      <span className="field-error" id={`lead-${name}-error`} role="alert">
        {errors[name] ?? ""}
      </span>
    </div>
  );

  const selectField = <K extends keyof LeadValues>(
    name: K,
    label: string,
    choices: Array<[string, string]>,
  ) => (
    <div className="field">
      <label htmlFor={`lead-${name}`}>
        {label} <span className="req">*</span>
      </label>
      <select
        id={`lead-${name}`}
        name={name}
        value={String(values[name] ?? "")}
        onChange={(event) =>
          setField(name, event.target.value as LeadValues[K])
        }
        aria-describedby={`lead-${name}-error`}
        aria-invalid={errors[name] ? true : undefined}
      >
        <option value="">Selecione…</option>
        {choices.map(([code, label]) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
      <span className="field-error" id={`lead-${name}-error`} role="alert">
        {errors[name] ?? ""}
      </span>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Seja um cliente"
        scene={
          <Suspense fallback={<PartnershipPlaceholder />}>
            <PartnershipScene panelSlot={panelSlot} />
          </Suspense>
        }
        extra={
          <>
            <div ref={setPanelSlot} className="ps-panel-slot" />
            <a
              href="#lead-cnpj"
              className="text-link ps-form-link"
              onClick={(event) => {
                event.preventDefault();
                const field = document.getElementById("lead-cnpj");
                field?.scrollIntoView({ block: "center" });
                field?.focus();
              }}
            >
              Ir para o formulário
            </a>
          </>
        }
      >
        Formulário para indústrias, fabricantes, equipes de engenharia e
        manutenção e parceiros de fabricação. Respondemos em até 1 dia útil.
      </PageHeader>
      <section className="shell lead-page">
        <form
          ref={formRef}
          className="form lead-form"
          onSubmit={handleSubmit}
          aria-busy={sending || undefined}
          noValidate
        >
          <div aria-hidden="true" className="hp-field">
            <label htmlFor="lead-website">Website</label>
            <input
              type="text"
              id="lead-website"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value=""
              onChange={() => undefined}
              readOnly
            />
          </div>

          <fieldset className="form-group">
            <legend>Empresa</legend>
            <div className="form__row">
              {textField("cnpj", "CNPJ", {
                maxLength: 18,
                autoComplete: "off",
                placeholder: "00.000.000/0000-00",
                onBeforeChange: maskCnpj,
                describedBy: "lead-data-safety",
              })}
              {textField("legal_name", "Razão social", {
                maxLength: LEGAL_NAME_MAX,
                autoComplete: "organization",
              })}
            </div>
            {textField("trade_name", "Nome fantasia", {
              maxLength: TRADE_NAME_MAX,
            })}
            <p className="data-safety" id="lead-data-safety">
              <svg
                className="data-safety__icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
                <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
              </svg>
              <span>
                <strong>Seus dados estão seguros.</strong> O CNPJ e as demais
                informações deste formulário não ficam guardados em nenhum
                servidor ou banco de dados do site: seguem por conexão
                criptografada direto para a equipe da Engendrar e servem só para
                responder à sua solicitação.
              </span>
            </p>
          </fieldset>

          <fieldset className="form-group">
            <legend>Contato</legend>
            <div className="form__row">
              {textField("contact_name", "Nome do responsável", {
                maxLength: CONTACT_NAME_MAX,
                autoComplete: "name",
              })}
              {textField("job_title", "Cargo", { maxLength: JOB_TITLE_MAX })}
            </div>
            <div className="form__row">
              {textField("email", "E-mail corporativo", {
                type: "email",
                maxLength: 254,
                autoComplete: "email",
              })}
              {textField("phone", "Telefone / WhatsApp", {
                type: "tel",
                maxLength: 16,
                autoComplete: "tel",
                placeholder: "(31) 9 1234-1234",
                onBeforeChange: maskPhone,
              })}
            </div>
            <div className="form__row form__row--location">
              <div className="field">
                <label htmlFor="lead-state">
                  UF <span className="req">*</span>
                </label>
                <select
                  id="lead-state"
                  name="state"
                  value={values.state}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (next !== values.state) setField("city", "");
                    setField("state", next);
                  }}
                  aria-describedby="lead-state-error"
                  aria-invalid={errors.state ? true : undefined}
                >
                  <option value="">Selecione…</option>
                  {states.map((state) => (
                    <option key={state.sigla} value={state.sigla}>
                      {state.nome} ({state.sigla})
                    </option>
                  ))}
                </select>
                <span
                  className="field-error"
                  id="lead-state-error"
                  role="alert"
                >
                  {errors.state ?? ""}
                </span>
              </div>
              <div className="field">
                <label htmlFor="lead-city">
                  Cidade <span className="req">*</span>
                </label>
                <CityCombobox
                  uf={values.state}
                  value={values.city}
                  onChange={(city) => setField("city", city)}
                  maxLength={CITY_MAX}
                  invalid={Boolean(errors.city)}
                />
                <span className="field-error" id="lead-city-error" role="alert">
                  {errors.city ?? ""}
                </span>
              </div>
            </div>
          </fieldset>

          <fieldset className="form-group">
            <legend>Demanda</legend>
            {selectField("segment", "Segmento de atuação", SEGMENTS)}
            {values.segment === "other" && (
              <div className="field">
                <label htmlFor="lead-segment_other">
                  Qual segmento? <span className="req">*</span>
                </label>
                <input
                  type="text"
                  id="lead-segment_other"
                  name="segment_other"
                  value={values.segment_other}
                  onChange={(event) =>
                    setField("segment_other", event.target.value)
                  }
                  maxLength={SEGMENT_OTHER_MAX}
                  aria-describedby="lead-segment_other-error"
                  aria-invalid={errors.segment_other ? true : undefined}
                />
                <span
                  className="field-error"
                  id="lead-segment_other-error"
                  role="alert"
                >
                  {errors.segment_other ?? ""}
                </span>
              </div>
            )}
            <fieldset className="field">
              <legend>
                Serviços de interesse <span className="req">*</span>
              </legend>
              <div className="form__choices">
                {SERVICE_OPTIONS.map(([code, label]) => (
                  <label key={code} className="choice">
                    <input
                      type="checkbox"
                      name="services"
                      value={code}
                      checked={values.services.includes(code)}
                      onChange={(event) =>
                        setField(
                          "services",
                          event.target.checked
                            ? [...values.services, code]
                            : values.services.filter((code_) => code_ !== code),
                        )
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <span
                className="field-error"
                id="lead-services-error"
                role="alert"
              >
                {errors.services ?? ""}
              </span>
            </fieldset>

            <fieldset className="field">
              <legend>
                Tipo de demanda <span className="req">*</span>
              </legend>
              <span className="field-hint" id="lead-demand_type-hint">
                Toque de novo na opção marcada para desmarcá-la.
              </span>
              <div className="form__choices form__choices--compact">
                {[
                  ["one_off", "Pontual"],
                  ["recurring", "Recorrente"],
                ].map(([code, label]) => (
                  <label key={code} className="choice choice--center">
                    <input
                      type="radio"
                      name="demand_type"
                      value={code}
                      checked={values.demand_type === code}
                      aria-describedby="lead-demand_type-hint"
                      onChange={() => setField("demand_type", code)}
                      onClick={() => {
                        if (values.demand_type === code)
                          setField("demand_type", "");
                      }}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <span
                className="field-error"
                id="lead-demand_type-error"
                role="alert"
              >
                {errors.demand_type ?? ""}
              </span>
            </fieldset>

            {selectField("desired_deadline", "Prazo desejado", DEADLINES)}

            <div className="field">
              <label htmlFor="lead-description">
                Descrição da necessidade <span className="req">*</span>
              </label>
              <textarea
                id="lead-description"
                name="description"
                value={values.description}
                onChange={(event) =>
                  setField("description", event.target.value)
                }
                maxLength={DESCRIPTION_MAX}
                rows={6}
                aria-describedby="lead-description-counter lead-description-error"
                aria-invalid={errors.description ? true : undefined}
              />
              <span
                className="field-counter"
                id="lead-description-counter"
                aria-live="polite"
              >
                {descriptionCount} / {DESCRIPTION_MAX}
              </span>
              <span
                className="field-error"
                id="lead-description-error"
                role="alert"
              >
                {errors.description ?? ""}
              </span>
            </div>
          </fieldset>

          <fieldset className="form-group">
            <legend>Confirmação</legend>
            <div className="field">
              <label htmlFor="lead-referral_source">
                Como conheceu a Engendrar
              </label>
              <select
                id="lead-referral_source"
                name="referral_source"
                value={values.referral_source}
                onChange={(event) =>
                  setField("referral_source", event.target.value)
                }
                aria-describedby="lead-referral_source-error"
              >
                <option value="">Selecione…</option>
                {REFERRALS.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="choice" htmlFor="lead-privacy_consent">
                <input
                  type="checkbox"
                  id="lead-privacy_consent"
                  name="privacy_consent"
                  checked={values.privacy_consent}
                  onChange={(event) =>
                    setField("privacy_consent", event.target.checked)
                  }
                  aria-describedby="lead-privacy_consent-error"
                  aria-invalid={errors.privacy_consent ? true : undefined}
                />
                <span>
                  Li e concordo com a{" "}
                  <Link to="/politica-de-privacidade" className="form__link">
                    Política de Privacidade
                  </Link>{" "}
                  e autorizo o contato da Engendrar sobre esta solicitação.
                </span>
              </label>
              <span
                className="field-error"
                id="lead-privacy_consent-error"
                role="alert"
              >
                {errors.privacy_consent ?? ""}
              </span>
            </div>
          </fieldset>

          <button
            type="submit"
            className="btn-primary form__submit"
            disabled={sending}
            aria-busy={sending || undefined}
          >
            <ButtonFace
              icon={
                sending ? (
                  <span className="btn-spinner" aria-hidden="true" />
                ) : undefined
              }
            >
              {sending ? "Enviando…" : "Enviar solicitação"}
            </ButtonFace>
          </button>
          <p
            className="form-status"
            id="lead-status"
            role="status"
            aria-live="polite"
            data-kind={status.kind ?? undefined}
          >
            {status.kind === "sending" ? (
              <span className="visually-hidden">{status.text}</span>
            ) : (
              status.text
            )}
          </p>
        </form>
        <ContactAside origin="seja-cliente" />
      </section>
    </>
  );
}
