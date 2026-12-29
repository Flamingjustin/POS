import { LAYOUT_BREAKPOINTS, validateUiLayout } from "./ui-layout-model.js?v=1";

function makeStoreNote(component) {
  const note = document.createElement("section");
  note.className = "layout-store-note";
  note.dataset.layoutComponent = component.id;
  const heading = document.createElement("h2");
  heading.textContent = component.props.heading;
  const body = document.createElement("p");
  body.textContent = component.props.body;
  note.append(heading, body);
  return note;
}

function currentDevice() {
  if (window.matchMedia("(max-width: 680px)").matches) return "mobile";
  if (window.matchMedia("(max-width: 900px)").matches) return "tablet";
  return "desktop";
}

let activeLayout = null;
let activeDevice = "";

export function applyPosUiLayout(layout) {
  const safeLayout = validateUiLayout(layout);
  const page = safeLayout.pos;
  const device = currentDevice();
  activeLayout = safeLayout;
  activeDevice = device;
  const shell = document.querySelector("#app-shell");
  const placements = new Map(page.layouts[device].map((placement) => [placement.id, placement]));
  const coreComponents = new Map([
    ["catalog", document.querySelector(".catalog-panel")],
    ["cart", document.querySelector(".cart-panel")],
  ]);

  shell.classList.add("custom-pos-layout");
  for (const component of page.components) {
    if (component.type === "storeNote") continue;
    const element = coreComponents.get(component.type);
    const placement = placements.get(component.id);
    element.style.gridColumn = `${placement.x} / span ${placement.w}`;
    element.style.gridRow = `${placement.y} / span ${placement.h}`;
  }

  shell.querySelectorAll(".layout-store-note").forEach((note) => note.remove());
  const fragment = document.createDocumentFragment();
  for (const component of page.components.filter((item) => item.type === "storeNote")) {
    const note = makeStoreNote(component);
    const placement = placements.get(component.id);
    note.style.gridColumn = `${placement.x} / span ${placement.w}`;
    note.style.gridRow = `${placement.y} / span ${placement.h}`;
    fragment.append(note);
  }
  shell.append(fragment);
  shell.dataset.layoutDevice = device;
  shell.style.setProperty("--pos-layout-columns", LAYOUT_BREAKPOINTS[device].columns);
}

window.addEventListener("resize", () => {
  if (activeLayout && currentDevice() !== activeDevice) applyPosUiLayout(activeLayout);
});
