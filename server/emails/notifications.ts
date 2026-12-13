/**
 * Builds the contact and lead messages from the validated form data.
 */
import type { Config } from "../config.js";
import {
  formatPhoneForDisplay,
  notificationRecipients,
  sanitizeSubject,
  sentAtDisplay,
} from "../mail.js";
import type { MailMessage } from "../mail.js";
import {
  DEMAND_TYPE,
  DESIRED_DEADLINE,
  labelOf,
  REFERRAL_SOURCE,
  SEGMENT,
  serviceNames,
} from "../validation/choices.js";
import type { ContactData } from "../validation/contact.js";
import type { LeadData } from "../validation/lead.js";
import { contactHtml, contactText, leadHtml, leadText } from "./templates.js";
import type { LeadContext } from "./templates.js";

/** Builds the contact e-mail, addressed to the team, replying to the sender. */
export function buildContactEmail(
  data: ContactData,
  receivedAt: Date,
  config: Config,
): MailMessage {
  const context = {
    company: data.company,
    email: data.email,
    message: data.message,
    phoneDisplay: formatPhoneForDisplay(data.phone),
    sentAt: sentAtDisplay(receivedAt, config.timeZone),
  };
  return {
    subject: sanitizeSubject(`Novo contato — ${data.company}`),
    from: config.email.defaultFrom,
    to: notificationRecipients(config),
    replyTo: [data.email],
    text: contactText(context),
    html: contactHtml(context),
  };
}

/** Formats a normalized CNPJ as `XX.XXX.XXX/XXXX-XX`. */
export function cnpjDisplay(cnpj: string): string {
  return `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`;
}

/** Turns the validated lead into the labels shown in the e-mail. */
export function leadContext(data: LeadData, receivedAt: Date, config: Config): LeadContext {
  return {
    cnpjDisplay: cnpjDisplay(data.cnpj),
    legalName: data.legal_name,
    tradeName: data.trade_name,
    contactName: data.contact_name,
    jobTitle: data.job_title,
    email: data.email,
    phoneDisplay: formatPhoneForDisplay(data.phone),
    city: data.city,
    state: data.state,
    segment: labelOf(SEGMENT, data.segment),
    segmentOther: data.segment_other,
    services: serviceNames(data.services),
    demandType: labelOf(DEMAND_TYPE, data.demand_type),
    desiredDeadline: labelOf(DESIRED_DEADLINE, data.desired_deadline),
    referralSource: data.referral_source ? labelOf(REFERRAL_SOURCE, data.referral_source) : "",
    description: data.description,
    sentAt: sentAtDisplay(receivedAt, config.timeZone),
    policyVersion: config.privacyPolicyVersion,
  };
}

/** Builds the lead e-mail, addressed to the team, replying to the client. */
export function buildLeadEmail(data: LeadData, receivedAt: Date, config: Config): MailMessage {
  const context = leadContext(data, receivedAt, config);
  return {
    subject: sanitizeSubject(`Novo lead — ${data.legal_name}`),
    from: config.email.defaultFrom,
    to: notificationRecipients(config),
    replyTo: [data.email],
    text: leadText(context),
    html: leadHtml(context),
  };
}
