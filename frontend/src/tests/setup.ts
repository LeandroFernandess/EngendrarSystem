import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// vitest runs with globals: false, so Testing Library's automatic cleanup
// never registers — do it explicitly so each test starts with a clean DOM.
afterEach(cleanup);
