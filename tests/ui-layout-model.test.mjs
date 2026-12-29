import assert from "node:assert/strict";
import test from "node:test";
import { createDefaultUiLayout, validateUiLayout } from "../ui-layout-model.js";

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
