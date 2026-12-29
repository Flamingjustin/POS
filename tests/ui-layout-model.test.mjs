import assert from "node:assert/strict";
import test from "node:test";
import { createDefaultUiLayout, reorderPlacements, validateUiLayout } from "../ui-layout-model.js";

test("default landing and POS layouts validate for all responsive breakpoints", () => {
  const layout = createDefaultUiLayout();
  assert.deepEqual(validateUiLayout(layout), layout);
});

test("layout validation rejects overlapping and out-of-bounds placements", () => {
  const overlapping = createDefaultUiLayout();
  overlapping.landing.layouts.desktop[1].y = 5;
  assert.throws(() => validateUiLayout(overlapping), /cannot overlap/);

  const outOfBounds = createDefaultUiLayout();
  outOfBounds.landing.layouts.mobile[0].w = 5;
  assert.throws(() => validateUiLayout(outOfBounds), /invalid grid placement/);
});

test("layout validation rejects injected or unsupported component properties", () => {
  const layout = createDefaultUiLayout();
  layout.landing.components[0].props.html = "<img src=x onerror=alert(1)>";
  assert.throws(() => validateUiLayout(layout), /unsupported fields/);
});

test("layout validation keeps the POS catalog and checkout components required", () => {
  const layout = createDefaultUiLayout();
  layout.pos.components = layout.pos.components.filter((component) => component.type !== "cart");
  for (const device of Object.keys(layout.pos.layouts)) {
    layout.pos.layouts[device] = layout.pos.layouts[device].filter((placement) => placement.id !== "pos-cart");
  }
  assert.throws(() => validateUiLayout(layout), /catalog and checkout panels must remain/);
});

test("landing section reordering updates order without overlapping", () => {
  const layout = createDefaultUiLayout();
  const reordered = reorderPlacements(
    layout.landing.layouts.desktop,
    "landing-cta",
    "landing-features",
  );
  assert.deepEqual(
    reordered.map((placement) => placement.id),
    ["landing-hero", "landing-cta", "landing-features", "landing-steps", "landing-footer"],
  );
  assert.deepEqual(reordered.map((placement) => placement.y), [1, 6, 10, 13, 18]);
  layout.landing.layouts.desktop = reordered;
  assert.deepEqual(validateUiLayout(layout).landing.layouts.desktop, reordered);

  const movedAfter = reorderPlacements(
    createDefaultUiLayout().landing.layouts.desktop,
    "landing-hero",
    "landing-features",
    true,
  );
  assert.deepEqual(
    movedAfter.map((placement) => placement.id),
    ["landing-features", "landing-hero", "landing-steps", "landing-cta", "landing-footer"],
  );

  assert.throws(
    () => reorderPlacements([
      { id: "first", x: 1, y: 1, w: 4, h: 16 },
      { id: "second", x: 1, y: 17, w: 4, h: 16 },
      { id: "third", x: 1, y: 33, w: 4, h: 1 },
    ], "first", "third"),
    /not enough grid space/,
  );
});
