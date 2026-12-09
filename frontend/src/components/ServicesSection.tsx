import { useEffect, useState } from "react";
import FeaturedProjects from "./FeaturedProjects";
import {
  loadServices,
  type ServiceItem,
  SERVICES_FALLBACK,
} from "../lib/services";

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
    <section id="servicos" className="services">
      <div className="shell section">
        <div className="services__intro">
          <h2 className="scroll-text section-title">
            Serviços que conectam engenharia, operação e fabricação
          </h2>
          <p className="scroll-text services__lede">
            Projetos pensados para a realidade da indústria, com clareza
            técnica, segurança operacional e foco em viabilidade de fabricação.
          </p>
        </div>
        <ul className="services__list">
          {services.map((service) => (
            <li key={service.code} className="scroll-text services__item">
              <h3 className="services__name">{service.name}</h3>
              {service.description && (
                <p className="services__description">{service.description}</p>
              )}
            </li>
          ))}
        </ul>
        <FeaturedProjects />
      </div>
    </section>
  );
}
