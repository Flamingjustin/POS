import { getSupabaseClient } from "./supabase-client.js?v=3";
import { LAYOUT_BREAKPOINTS, validateUiLayout } from "./ui-layout-model.js?v=1";

const featureCards = [
  ["⚡", "Lightning fast", "Get through every line in seconds."],
  ["↻", "Always in sync", "Sales and inventory stay current."],
  ["◫", "Made to flex", "Works for shops of every size."],
];

const steps = [
  ["01", "⌕", "Find anything fast", "Search products or switch categories in one tap."],
  ["02", "▦", "Build the order", "Add items, adjust quantities, and apply discounts."],
  ["03", "✓", "Checkout confidently", "Calculate tax automatically and print a clean receipt."],
];

function element(tagName, className, text) {
  const node = document.createElement(tagName);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeLink(label, className, href) {
  const link = element("a", className);
  link.href = href;
  link.append(document.createTextNode(label));
  const arrow = element("span", "", "→");
  link.append(arrow);
  return link;
}

function makeHero(props) {
  const section = element("section", "hero custom-hero");
  const copy = element("div", "hero-copy");
  copy.append(element("div", "announcement", props.eyebrow));
  const heading = element("h1", "", props.heading);
  heading.style.whiteSpace = "pre-line";
  copy.append(heading, element("p", "hero-text", props.body));
  const actions = element("div", "hero-actions");
  actions.append(
    makeLink(props.primaryLabel, "button button-primary", "pos.html?v=9"),
    makeLink("Explore features", "button button-secondary", "#features"),
  );
  copy.append(actions);

  const trust = element("div", "trust-row");
  const avatars = element("div", "avatar-stack");
  avatars.setAttribute("aria-hidden", "true");
  ["JM", "AR", "LK"].forEach((initials) => avatars.append(element("span", "", initials)));
  const trustText = element("p");
  trustText.append(element("strong", "", "Trusted by local teams"));
  trustText.append(document.createElement("br"), document.createTextNode("Simple from day one"));
  trust.append(avatars, trustText);
  copy.append(trust);

  const visual = element("div", "hero-visual");
  visual.setAttribute("aria-hidden", "true");
  const preview = element("div", "custom-preview-card");
  preview.append(element("div", "custom-preview-mark", "T"));
  preview.append(element("strong", "", "Corner Store"));
  preview.append(element("span", "", "Search · Products · Checkout"));
  visual.append(preview);
  const sales = element("div", "floating-card sales-card");
  sales.append(element("span", "floating-icon", "↗"));
  const salesText = element("div");
  salesText.append(element("small", "", "Today's sales"), element("strong", "", "$1,284"));
  sales.append(salesText);
  visual.append(sales);

  section.append(copy, visual);
  return section;
}

function makeFeatures(props) {
  const section = element("section", "feature-strip custom-features");
  const heading = element("div", "custom-section-heading");
  heading.append(element("h2", "", props.heading), element("p", "", props.body));
  section.append(heading);
  const cards = element("div", "custom-feature-cards");
  featureCards.forEach(([icon, title, body]) => {
    const card = element("article", "custom-feature-card");
    card.append(element("span", "feature-icon", icon));
    const copy = element("div");
    copy.append(element("strong", "", title), element("p", "", body));
    card.append(copy);
    cards.append(card);
  });
  section.append(cards);
  return section;
}

function makeSteps(props) {
  const section = element("section", "how-section custom-steps");
  const heading = element("div", "section-heading");
  const copy = element("div");
  copy.append(element("p", "", props.eyebrow), element("h2", "", props.heading));
  if (props.body) copy.append(element("p", "custom-steps-description", props.body));
  heading.append(copy);
  const grid = element("div", "how-grid");
  steps.forEach(([number, icon, title, body], index) => {
    const card = element(`article`, `how-card${index === 1 ? " featured" : ""}`);
    card.append(
      element("span", "step-number", number),
      element("div", "how-icon", icon),
      element("h3", "", title),
      element("p", "", body),
    );
    grid.append(card);
  });
  section.append(heading, grid);
  return section;
}

function makeCallToAction(props) {
  const section = element("section", "cta-section");
  const copy = element("div");
  copy.append(element("p", "", props.eyebrow), element("h2", "", props.heading));
  section.append(copy, makeLink(props.buttonLabel, "button button-dark", "pos.html?v=9"));
  return section;
}

function makeFooter(props) {
  const footer = element("footer");
  const brand = element("a", "brand");
  brand.href = "#";
  brand.setAttribute("aria-label", "Tillora home");
  brand.append(element("span", "brand-mark", "T"), element("span", "", "Tillora"));
  footer.append(brand, element("p", "", props.body));
  return footer;
}

function renderComponent(component) {
  switch (component.type) {
    case "hero":
      return makeHero(component.props);
    case "features":
      return makeFeatures(component.props);
    case "steps":
      return makeSteps(component.props);
    case "cta":
      return makeCallToAction(component.props);
    case "footer":
      return makeFooter(component.props);
    default:
      throw new Error("The saved landing page contains an unsupported section.");
  }
}

function currentDevice() {
  if (window.matchMedia("(max-width: 680px)").matches) return "mobile";
  if (window.matchMedia("(max-width: 900px)").matches) return "tablet";
  return "desktop";
}

export function renderLandingLayout(layout) {
  const safeLayout = validateUiLayout(layout);
  const page = safeLayout.landing;
  const device = currentDevice();
  const placements = new Map(page.layouts[device].map((placement) => [placement.id, placement]));
  const main = document.querySelector("#landingMain");
  const fragment = document.createDocumentFragment();
  const components = [...page.components].sort((left, right) => {
    const leftPlacement = placements.get(left.id);
    const rightPlacement = placements.get(right.id);
    return leftPlacement.y - rightPlacement.y || leftPlacement.x - rightPlacement.x;
  });
  const assignedAnchorIds = new Set();

  for (const component of components) {
    const section = renderComponent(component);
    const placement = placements.get(component.id);
    section.style.gridColumn = `${placement.x} / span ${placement.w}`;
    section.style.gridRow = `${placement.y} / span ${placement.h}`;
    if (component.type === "features" && !assignedAnchorIds.has("features")) {
      section.id = "features";
      assignedAnchorIds.add("features");
    } else if (component.type === "steps" && !assignedAnchorIds.has("how-it-works")) {
      section.id = "how-it-works";
      assignedAnchorIds.add("how-it-works");
    }
    fragment.append(section);
  }

  main.classList.add("landing-custom-layout");
  main.style.setProperty("--landing-columns", LAYOUT_BREAKPOINTS[device].columns);
  main.dataset.layoutDevice = device;
  main.replaceChildren(fragment);
  const originalFooter = document.querySelector("body > footer");
  if (originalFooter) originalFooter.hidden = true;
}

let activeLayout = null;
let activeDevice = "";

function applyCurrentDeviceLayout() {
  if (!activeLayout) return;
  const device = currentDevice();
  if (device === activeDevice) return;
  activeDevice = device;
  renderLandingLayout(activeLayout);
}

async function refreshPublishedLayout(supabase) {
  const { data, error } = await supabase
    .from("site_layouts")
    .select("layout")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return;
  activeLayout = validateUiLayout(data.layout);
  activeDevice = currentDevice();
  renderLandingLayout(activeLayout);
}

async function start() {
  const supabase = await getSupabaseClient();
  await refreshPublishedLayout(supabase);
  supabase
    .channel("public-site-layout")
    .on("postgres_changes", { event: "*", schema: "public", table: "site_layouts" }, () => {
      refreshPublishedLayout(supabase).catch((error) => {
        console.error("Could not refresh the published Tillora layout.", error);
      });
    })
    .subscribe();
  window.addEventListener("resize", applyCurrentDeviceLayout);
}

start().catch((error) => {
  console.error("Could not load the published Tillora layout; showing the default landing page.", error);
});
