import { describe, expect, it } from "vitest";
import {
  BALLOONS,
  extrude,
  frame,
  ITEMS,
  LAYERS,
  partState,
  project,
  SHANK_END,
  shankFaces,
  shankFrom,
} from "./assemblyModel";

describe("assembly model (RF-03)", () => {
  it("projects in isometric, with (1, 1, 1) as the view direction", () => {
    expect(project([0, 0, 0])).toEqual([0, 0]);
    const [x, y] = project([10, 10, 10]);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(0);
    expect(project([0, 0, 10])).toEqual([0, -10]);
  });

  it("keeps only the three faces of a box turned to the viewer", () => {
    const faces = extrude(
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ],
      2,
      0,
      10,
    );
    expect(faces.map(([cls]) => cls).sort()).toEqual(["l", "r", "t"]);
  });

  it("merges the side of a round part into one band, and adds the holes", () => {
    const circle = Array.from({ length: 24 }, (_, k) => {
      const a = (k / 24) * Math.PI * 2;
      return [Math.cos(a) * 10, Math.sin(a) * 10] as const;
    });
    const faces = extrude(circle, 0, 0, 5, {
      smooth: true,
      holes: [circle.map(([u, v]) => [u / 2, v / 2] as const)],
    });
    expect(faces.map(([cls]) => cls)).toEqual(["l", "r", "h"]);
  });

  it("lists the six items of the reference drawing, with the DIN parts", () => {
    expect(ITEMS.map(({ item, name, qty }) => [item, name, qty])).toEqual([
      [1, "Chapa de apoio", 1],
      [2, "Suporte para fixação", 1],
      [3, "Nervura", 1],
      [4, "DIN 933 - M20 - 2,5 - 55", 2],
      [5, "DIN 934 - M20 - 2,5", 2],
      [6, "DIN 125 - A21", 2],
    ]);
    expect(BALLOONS.map(({ item }) => item)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("paints the nuts behind the plate and the flange over the first bolt", () => {
    const keys = LAYERS.map(({ key }) => key);
    expect(keys.indexOf("nut-a")).toBeLessThan(keys.indexOf("plate"));
    expect(keys.indexOf("plate")).toBeLessThan(keys.indexOf("leg"));
    expect(keys.indexOf("bolt-a")).toBeLessThan(keys.indexOf("rib"));
    expect(keys.indexOf("rib")).toBeLessThan(keys.indexOf("flange"));
  });

  it("waits off the seat, mounts, and pulls apart in the exploded view", () => {
    expect(partState("bracket", 1)).toMatchObject({ alpha: 0 });
    expect(partState("bracket", 1).x).toBeGreaterThan(0);
    expect(partState("bracket", 2)).toEqual({ x: 0, y: 0, z: 0, alpha: 1 });
    expect(partState("nuts", 5).x).toBeLessThan(0);
    expect(partState("bolts", 5).x).toBeGreaterThan(partState("bracket", 5).x);
    expect(partState("plate", 5)).toEqual({ x: 0, y: 0, z: 0, alpha: 1 });
  });

  it("hides the shank inside the steel and shows it once the bolt is out", () => {
    expect(shankFaces(35, shankFrom(0, 0))).toEqual([]);
    expect(shankFaces(35, shankFrom(30, 0))).toHaveLength(1);
    expect(shankFaces(35, SHANK_END)).toHaveLength(1);
  });

  it("frames the exploded view wider than the assembled one", () => {
    const assembled = frame([4], 0);
    const exploded = frame([5], 0);
    expect(exploded[2]).toBeGreaterThan(assembled[2]);
    expect(exploded[0]).toBeLessThanOrEqual(assembled[0]);
  });
});
