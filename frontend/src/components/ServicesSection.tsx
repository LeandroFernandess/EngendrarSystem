import { useEffect, useState } from "react";
import { loadServices, type ServiceItem, SERVICES_FALLBACK } from "../lib/services";

/**
 * Services section of the home page (RF-02): the six official services
 * from GET /api/services/, with the static embedded fallback when the API
 * is unavailable (no visible error).
 */
export default function ServicesSection() {
  const [services, setServices] = useState<ServiceItem[]>(SERVICES_FALLBACK);

  useEffect(() => {
    let active = true;
    loadServices().then((items) => {
      if (active) setServices(items);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="servicos" className="border-y border-border bg-surface">
      <div className="mx-auto max-w-[var(--container-site)] px-4 py-16 sm:px-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-fg-soft">Atuação</p>
        <h2 className="mt-2 max-w-3xl text-3xl font-bold">
          Serviços que conectam engenharia, operação e fabricação
        </h2>
        <p className="mt-3 max-w-2xl text-fg-soft">
          Projetos pensados para a realidade da indústria, com clareza técnica,
          segurança operacional e foco em viabilidade de fabricação.
        </p>
        <ul className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => (
            <li
              key={service.code}
              className="rounded-[var(--radius-md)] border border-border bg-bg p-6"
            >
              <h3 className="font-semibold">{service.name}</h3>
              {service.description && <p className="mt-2 text-sm text-fg-soft">{service.description}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
