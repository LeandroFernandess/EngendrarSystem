import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

/**
 * jsdom has no `matchMedia`. The default answer is the common desktop: a
 * precise hover and no reduced-motion request. Tests that need another
 * preference stub it again with `vi.stubGlobal`.
 */
if (typeof window.matchMedia !== "function") {
  window.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: !query.includes("reduce)") || query.includes("no-preference"),
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

afterEach(cleanup);
