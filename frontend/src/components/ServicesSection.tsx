import { useEffect, useState } from "react";
import FeaturedProjects from "./FeaturedProjects";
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
    <section id="servicos" className="border-b border-border bg-surface">
      <div className="shell section">
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-end lg:gap-20">
          <h2 className="scroll-text section-title">
            Serviços que conectam engenharia, operação e fabricação
          </h2>
          <p className="scroll-text max-w-xl text-lg leading-relaxed text-fg-soft">
            Projetos pensados para a realidade da indústria, com clareza técnica,
            segurança operacional e foco em viabilidade de fabricação.
          </p>
        </div>
        {/* Lista tipográfica com régua (sem cards idênticos — PRD 8.1). */}
        <ul className="mt-14 grid border-t border-fg/80 md:grid-cols-2 md:gap-x-12">
          {services.map((service) => (
            <li key={service.code} className="scroll-text border-b border-border py-6">
              <h3 className="max-w-md font-display text-xl font-bold leading-snug sm:text-[1.375rem]">
                {service.name}
              </h3>
              {service.description && (
                <p className="mt-2 max-w-md leading-relaxed text-fg-soft">{service.description}</p>
              )}
            </li>
          ))}
        </ul>
        <FeaturedProjects />
      </div>
    </section>
  );
}
