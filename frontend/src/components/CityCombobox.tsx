import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { filterCities, loadCities } from "../lib/localities";

interface Props {
  /** Selected UF code; the list loads when it changes. */
  uf: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  invalid: boolean;
}

/**
 * City field of the lead form: an ARIA 1.2 combobox (input + listbox) whose
 * options are the municipalities of the selected UF (IBGE via the same-origin
 * proxy), filtered as the visitor types, ignoring accents and case. Without
 * a UF, or when the list is unavailable, it stays a plain text field — the
 * server validates the city as free text either way.
 */
export default function CityCombobox({ uf, value, onChange, maxLength, invalid }: Props) {
  const listId = useId();
  const [cities, setCities] = useState<string[]>([]);
  const [loadedUf, setLoadedUf] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let current = true;
    loadCities(uf).then((names) => {
      if (!current) return;
      setCities(names);
      setLoadedUf(uf);
    });
    return () => {
      current = false;
    };
  }, [uf]);

  const ready = uf !== "" && loadedUf === uf && cities.length > 0;
  const options = useMemo(() => (ready ? filterCities(cities, value) : []), [ready, cities, value]);
  const expanded = open && options.length > 0;

  // Keep the active option in view while navigating with the keyboard.
  useEffect(() => {
    if (active < 0) return;
    listRef.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  const choose = (city: string) => {
    onChange(city);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!ready) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((index) => Math.min(index + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && expanded && active >= 0) {
      event.preventDefault();
      choose(options[active]);
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  };

  let hint = "Selecione a UF para ver a lista de cidades.";
  if (uf && loadedUf !== uf) hint = "Carregando cidades…";
  else if (uf && cities.length === 0) hint = "Lista indisponível: digite o nome da cidade.";
  else if (uf) hint = "Digite para filtrar as cidades da UF.";

  return (
    <>
      <div className="relative">
        <input
          type="text"
          id="lead-city"
          name="city"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby="lead-city-hint lead-city-error"
          aria-invalid={invalid ? true : undefined}
          autoComplete="off"
          maxLength={maxLength}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Sugestões de cidade"
          hidden={!expanded}
          className="combobox-list"
        >
          {options.map((city, index) => (
            <li
              key={city}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // mousedown (not click) so the input keeps focus until we choose.
              onMouseDown={(event) => {
                event.preventDefault();
                choose(city);
              }}
            >
              {city}
            </li>
          ))}
        </ul>
      </div>
      <span id="lead-city-hint" className="field-hint">
        {hint}
      </span>
    </>
  );
}
