export const LAYOUT_ROWS = 32;

export const LAYOUT_BREAKPOINTS = {
  desktop: { label: "Desktop", columns: 12 },
  tablet: { label: "Tablet", columns: 8 },
  mobile: { label: "Mobile", columns: 4 },
};

export const LAYOUT_PAGES = {
  landing: { label: "Landing page", addable: ["hero", "features", "steps", "cta", "footer"] },
  pos: { label: "POS workspace", addable: ["storeNote"] },
};

export const COMPONENTS = {
  hero: {
    label: "Hero",
    fields: [
      { key: "eyebrow", label: "Eyebrow", maxLength: 80 },
      { key: "heading", label: "Heading", maxLength: 120 },
      { key: "body", label: "Description", maxLength: 240, multiline: true },
      { key: "primaryLabel", label: "Primary button", maxLength: 40 },
    ],
    defaults: {
      eyebrow: "New · Faster checkout is here",
      heading: "Run your store. Simply.",
      body: "A modern point-of-sale made for busy teams. Sell faster, keep orders organized, and understand your business at a glance.",
      primaryLabel: "Start selling",
    },
  },
  features: {
    label: "Features",
    fields: [
      { key: "heading", label: "Heading", maxLength: 120 },
      { key: "body", label: "Description", maxLength: 240, multiline: true },
    ],
    defaults: {
      heading: "Everything you need",
      body: "Simple tools that keep your store moving.",
    },
  },
  steps: {
    label: "How it works",
    fields: [
      { key: "eyebrow", label: "Eyebrow", maxLength: 80 },
      { key: "heading", label: "Heading", maxLength: 120 },
      { key: "body", label: "Description", maxLength: 240, multiline: true },
    ],
    defaults: {
      eyebrow: "Everything you need",
      heading: "From open to close, without the friction.",
      body: "A simple flow for every sale.",
    },
  },
  cta: {
    label: "Call to action",
    fields: [
      { key: "eyebrow", label: "Eyebrow", maxLength: 80 },
      { key: "heading", label: "Heading", maxLength: 120 },
      { key: "buttonLabel", label: "Button", maxLength: 40 },
    ],
    defaults: {
      eyebrow: "Ready when you are",
      heading: "Make every sale feel simple.",
      buttonLabel: "Open your POS",
    },
  },
  footer: {
    label: "Footer",
    fields: [{ key: "body", label: "Footer text", maxLength: 160 }],
    defaults: { body: "© 2026 Tillora. Built for better checkout." },
  },
  catalog: { label: "Product catalog", fields: [], defaults: {}, required: true },
  cart: { label: "Order and checkout", fields: [], defaults: {}, required: true },
  storeNote: {
    label: "Store note",
    fields: [
      { key: "heading", label: "Heading", maxLength: 80 },
      { key: "body", label: "Note", maxLength: 240, multiline: true },
    ],
    defaults: { heading: "Store note", body: "Add a helpful note for your team." },
  },
};

const DEFAULT_COMPONENTS = {
  landing: [
    { id: "landing-hero", type: "hero", props: { ...COMPONENTS.hero.defaults } },
    { id: "landing-features", type: "features", props: { ...COMPONENTS.features.defaults } },
    { id: "landing-steps", type: "steps", props: { ...COMPONENTS.steps.defaults } },
    { id: "landing-cta", type: "cta", props: { ...COMPONENTS.cta.defaults } },
    { id: "landing-footer", type: "footer", props: { ...COMPONENTS.footer.defaults } },
  ],
  pos: [
    { id: "pos-catalog", type: "catalog", props: {} },
    { id: "pos-cart", type: "cart", props: {} },
  ],
};

const DEFAULT_PLACEMENTS = {
  landing: {
    desktop: [
      { id: "landing-hero", x: 1, y: 1, w: 12, h: 5 },
      { id: "landing-features", x: 1, y: 6, w: 12, h: 3 },
      { id: "landing-steps", x: 1, y: 9, w: 12, h: 5 },
      { id: "landing-cta", x: 1, y: 14, w: 12, h: 4 },
      { id: "landing-footer", x: 1, y: 18, w: 12, h: 3 },
    ],
    tablet: [
      { id: "landing-hero", x: 1, y: 1, w: 8, h: 6 },
      { id: "landing-features", x: 1, y: 7, w: 8, h: 4 },
      { id: "landing-steps", x: 1, y: 11, w: 8, h: 5 },
      { id: "landing-cta", x: 1, y: 16, w: 8, h: 4 },
      { id: "landing-footer", x: 1, y: 20, w: 8, h: 3 },
    ],
    mobile: [
      { id: "landing-hero", x: 1, y: 1, w: 4, h: 7 },
      { id: "landing-features", x: 1, y: 8, w: 4, h: 5 },
      { id: "landing-steps", x: 1, y: 13, w: 4, h: 7 },
      { id: "landing-cta", x: 1, y: 20, w: 4, h: 5 },
      { id: "landing-footer", x: 1, y: 25, w: 4, h: 3 },
    ],
  },
  pos: {
    desktop: [
      { id: "pos-catalog", x: 1, y: 1, w: 8, h: 12 },
      { id: "pos-cart", x: 9, y: 1, w: 4, h: 12 },
    ],
    tablet: [
      { id: "pos-catalog", x: 1, y: 1, w: 5, h: 10 },
      { id: "pos-cart", x: 6, y: 1, w: 3, h: 10 },
    ],
    mobile: [
      { id: "pos-catalog", x: 1, y: 1, w: 4, h: 8 },
      { id: "pos-cart", x: 1, y: 9, w: 4, h: 8 },
    ],
  },
};

export function createDefaultUiLayout() {
  return {
    version: 1,
    landing: {
      components: DEFAULT_COMPONENTS.landing.map((component) => ({
        ...component,
        props: { ...component.props },
      })),
      layouts: Object.fromEntries(
        Object.entries(DEFAULT_PLACEMENTS.landing).map(([device, placements]) => [
          device,
          placements.map((placement) => ({ ...placement })),
        ]),
      ),
    },
    pos: {
      components: DEFAULT_COMPONENTS.pos.map((component) => ({
        ...component,
        props: { ...component.props },
      })),
      layouts: Object.fromEntries(
        Object.entries(DEFAULT_PLACEMENTS.pos).map(([device, placements]) => [
          device,
          placements.map((placement) => ({ ...placement })),
        ]),
      ),
    },
  };
}

function assertObject(value, description) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${description} must be an object.`);
  }
}

function assertExactKeys(value, keys, description) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw new Error(`${description} contains unsupported fields.`);
  }
}

function validatePage(page, pageKey) {
  assertObject(page, `${LAYOUT_PAGES[pageKey].label} layout`);
  assertExactKeys(page, ["components", "layouts"], `${LAYOUT_PAGES[pageKey].label} layout`);
  if (!Array.isArray(page.components) || page.components.length > 20) {
    throw new Error(`${LAYOUT_PAGES[pageKey].label} can contain at most 20 components.`);
  }

  const components = new Map();
  for (const component of page.components) {
    assertObject(component, "Component");
    assertExactKeys(component, ["id", "type", "props"], "Component");
    if (typeof component.id !== "string" || !/^[a-z0-9-]{1,48}$/.test(component.id)) {
      throw new Error("Component IDs may only use lowercase letters, numbers, and hyphens.");
    }
    const definition = COMPONENTS[component.type];
    const allowedTypes = pageKey === "landing"
      ? ["hero", "features", "steps", "cta", "footer"]
      : ["catalog", "cart", "storeNote"];
    if (!definition || !allowedTypes.includes(component.type)) {
      throw new Error(`Unsupported ${LAYOUT_PAGES[pageKey].label.toLowerCase()} component.`);
    }
    if (components.has(component.id)) throw new Error("Component IDs must be unique.");
    assertObject(component.props, "Component properties");
    const fieldKeys = definition.fields.map((field) => field.key);
    assertExactKeys(component.props, fieldKeys, `${definition.label} properties`);
    for (const field of definition.fields) {
      const value = component.props[field.key];
      if (typeof value !== "string" || value.length > field.maxLength) {
        throw new Error(`${field.label} must be text no longer than ${field.maxLength} characters.`);
      }
    }
    components.set(component.id, component);
  }

  if (pageKey === "pos") {
    for (const requiredType of ["catalog", "cart"]) {
      if ([...components.values()].filter((component) => component.type === requiredType).length !== 1) {
        throw new Error("The catalog and checkout panels must remain in the POS layout.");
      }
    }
  }

  assertObject(page.layouts, "Responsive layouts");
  assertExactKeys(page.layouts, Object.keys(LAYOUT_BREAKPOINTS), "Responsive layouts");
  const expectedIds = [...components.keys()].sort();
  for (const [device, breakpoint] of Object.entries(LAYOUT_BREAKPOINTS)) {
    const placements = page.layouts[device];
    if (!Array.isArray(placements) || placements.length !== components.size) {
      throw new Error(`Every component needs a ${breakpoint.label.toLowerCase()} placement.`);
    }
    const placedIds = [];
    for (const placement of placements) {
      assertObject(placement, "Component placement");
      assertExactKeys(placement, ["id", "x", "y", "w", "h"], "Component placement");
      if (
        typeof placement.id !== "string" ||
        !components.has(placement.id) ||
        !Number.isInteger(placement.x) ||
        !Number.isInteger(placement.y) ||
        !Number.isInteger(placement.w) ||
        !Number.isInteger(placement.h) ||
        placement.x < 1 ||
        placement.y < 1 ||
        placement.w < 1 ||
        placement.h < 1 ||
        placement.x + placement.w - 1 > breakpoint.columns ||
        placement.y + placement.h - 1 > LAYOUT_ROWS ||
        placement.h > 16
      ) {
        throw new Error(`A ${breakpoint.label.toLowerCase()} component has invalid grid placement.`);
      }
      placedIds.push(placement.id);
    }
    if (new Set(placedIds).size !== placedIds.length || placedIds.sort().some((id, index) => id !== expectedIds[index])) {
      throw new Error(`The ${breakpoint.label.toLowerCase()} layout must place every component exactly once.`);
    }
    for (let left = 0; left < placements.length; left += 1) {
      for (let right = left + 1; right < placements.length; right += 1) {
        if (placementsOverlap(placements[left], placements[right])) {
          throw new Error(`Components cannot overlap in the ${breakpoint.label.toLowerCase()} layout.`);
        }
      }
    }
  }

  return {
    components: [...components.values()].map((component) => ({
      id: component.id,
      type: component.type,
      props: { ...component.props },
    })),
    layouts: Object.fromEntries(
      Object.entries(page.layouts).map(([device, placements]) => [
        device,
        placements.map((placement) => ({ ...placement })),
      ]),
    ),
  };
}

export function placementsOverlap(left, right) {
  return left.x < right.x + right.w &&
    left.x + left.w > right.x &&
    left.y < right.y + right.h &&
    left.y + left.h > right.y;
}

export function reorderPlacements(placements, sourceId, targetId, after = false) {
  if (!Array.isArray(placements) || typeof after !== "boolean") {
    throw new Error("Section order is invalid.");
  }
  const ordered = placements
    .map((placement) => ({ ...placement }))
    .sort((left, right) => left.y - right.y || left.x - right.x);
  const sourceIndex = ordered.findIndex((placement) => placement.id === sourceId);
  if (sourceIndex < 0 || !ordered.some((placement) => placement.id === targetId)) {
    throw new Error("The selected sections are unavailable.");
  }
  if (sourceId === targetId) return ordered;

  const [source] = ordered.splice(sourceIndex, 1);
  const targetIndex = ordered.findIndex((placement) => placement.id === targetId);
  ordered.splice(targetIndex + Number(after), 0, source);

  let row = 1;
  for (const placement of ordered) {
    if (row + placement.h - 1 > LAYOUT_ROWS) {
      throw new Error("There is not enough grid space to reorder these sections.");
    }
    placement.y = row;
    row += placement.h;
  }
  return ordered;
}

export function validateUiLayout(value) {
  assertObject(value, "UI layout");
  assertExactKeys(value, ["version", "landing", "pos"], "UI layout");
  if (value.version !== 1) throw new Error("This UI layout version is not supported.");
  if (new TextEncoder().encode(JSON.stringify(value)).length > 50000) {
    throw new Error("The UI layout file must be smaller than 50 KB.");
  }
  return {
    version: 1,
    landing: validatePage(value.landing, "landing"),
    pos: validatePage(value.pos, "pos"),
  };
}

export function cloneUiLayout(value) {
  return JSON.parse(JSON.stringify(value));
}
