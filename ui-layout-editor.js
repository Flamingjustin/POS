import {
  COMPONENTS,
  LAYOUT_BREAKPOINTS,
  LAYOUT_PAGES,
  LAYOUT_ROWS,
  cloneUiLayout,
  createDefaultUiLayout,
  placementsOverlap,
  reorderPlacements,
  validateUiLayout,
} from "./ui-layout-model.js?v=2";

const MAX_HISTORY = 60;
const CANVAS_ROWS = LAYOUT_ROWS;
const CANVAS_ROW_HEIGHT = 36;

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function componentFor(page, id) {
  return page.components.find((component) => component.id === id);
}

function placementFor(page, device, id) {
  return page.layouts[device].find((placement) => placement.id === id);
}

function findOpenPlacement(page, device, id, width, height) {
  const columns = LAYOUT_BREAKPOINTS[device].columns;
  const existing = page.layouts[device];
  for (let y = 1; y <= CANVAS_ROWS - height + 1; y += 1) {
    for (let x = 1; x <= columns - width + 1; x += 1) {
      const candidate = { id, x, y, w: width, h: height };
      if (!existing.some((placement) => placementsOverlap(candidate, placement))) return candidate;
    }
  }
  throw new Error("There is no open space left in this layout.");
}

function nearestValidPlacement(page, device, sourceId, requested) {
  const columns = LAYOUT_BREAKPOINTS[device].columns;
  const bounded = {
    id: sourceId,
    x: Math.max(1, Math.min(columns - requested.w + 1, requested.x)),
    y: Math.max(1, Math.min(CANVAS_ROWS - requested.h + 1, requested.y)),
    w: Math.max(1, Math.min(columns, requested.w)),
    h: Math.max(1, Math.min(16, requested.h)),
  };
  if (bounded.x + bounded.w - 1 > columns) bounded.x = columns - bounded.w + 1;

  const collides = (candidate) => page.layouts[device].some((placement) =>
    placement.id !== sourceId && placementsOverlap(candidate, placement),
  );
  if (!collides(bounded)) return bounded;

  for (let distance = 1; distance <= CANVAS_ROWS; distance += 1) {
    for (let dy = -distance; dy <= distance; dy += 1) {
      const dxMagnitude = distance - Math.abs(dy);
      for (const dx of dxMagnitude === 0 ? [0] : [-dxMagnitude, dxMagnitude]) {
        const candidate = {
          ...bounded,
          x: bounded.x + dx,
          y: bounded.y + dy,
        };
        if (
          candidate.x >= 1 &&
          candidate.x + candidate.w - 1 <= columns &&
          candidate.y >= 1 &&
          candidate.y + candidate.h - 1 <= CANVAS_ROWS &&
          !collides(candidate)
        ) {
          return candidate;
        }
      }
    }
  }
  return null;
}

export class UiLayoutEditor {
  constructor(root, { onSave }) {
    this.root = root;
    this.onSave = onSave;
    this.state = createDefaultUiLayout();
    this.pageKey = "landing";
    this.deviceKey = "desktop";
    this.selectedId = null;
    this.history = [cloneUiLayout(this.state)];
    this.historyIndex = 0;
    this.pendingPropertyEdit = null;
    this.drag = null;
    this.canvas = root.querySelector("#layoutCanvas");
    this.properties = root.querySelector("#layoutProperties");
    this.message = root.querySelector("#layoutEditorMessage");
    this.deviceButtons = [...root.querySelectorAll("[data-layout-device]")];
    this.saveButton = root.querySelector("#layoutSaveButton");
    this.undoButton = root.querySelector("#layoutUndoButton");
    this.redoButton = root.querySelector("#layoutRedoButton");

    root.querySelector("#layoutPageSelect").addEventListener("change", (event) => {
      this.pageKey = event.currentTarget.value;
      this.selectedId = this.state[this.pageKey].components[0]?.id || null;
      this.render();
    });
    this.deviceButtons.forEach((button) => {
      button.addEventListener("click", () => {
        this.deviceKey = button.dataset.layoutDevice;
        this.render();
      });
    });
    root.querySelector("#layoutAddButton").addEventListener("click", () => this.addComponent());
    root.querySelector("#layoutResetButton").addEventListener("click", () => this.reset());
    root.querySelector("#layoutUndoButton").addEventListener("click", () => this.undo());
    root.querySelector("#layoutRedoButton").addEventListener("click", () => this.redo());
    root.querySelector("#layoutExportButton").addEventListener("click", () => this.exportJson());
    root.querySelector("#layoutImportButton").addEventListener("click", () => {
      root.querySelector("#layoutImportInput").click();
    });
    root.querySelector("#layoutImportInput").addEventListener("change", (event) => this.importJson(event));
    root.querySelector("#layoutCloseButton").addEventListener("click", () => {
      this.root.hidden = true;
    });
    root.addEventListener("click", (event) => {
      if (event.target === root) root.hidden = true;
    });
    this.saveButton.addEventListener("click", () => this.save());
    this.canvas.addEventListener("click", (event) => {
      const item = event.target.closest("[data-layout-item]");
      if (!item || this.drag) return;
      this.selectedId = item.dataset.layoutItem;
      this.renderCanvas();
      this.renderProperties();
    });
    this.canvas.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const item = event.target.closest("[data-layout-item]");
      if (!item) return;
      event.preventDefault();
      this.selectedId = item.dataset.layoutItem;
      this.renderCanvas();
      this.renderProperties();
    });
    this.canvas.addEventListener("pointerdown", (event) => this.beginDrag(event));
    this.canvas.addEventListener("pointermove", (event) => this.moveDrag(event));
    this.canvas.addEventListener("pointerup", (event) => this.endDrag(event));
    this.canvas.addEventListener("pointercancel", (event) => this.endDrag(event));
  }

  open(layout, notice = "") {
    this.state = validateUiLayout(layout);
    this.pageKey = "landing";
    this.deviceKey = "desktop";
    this.selectedId = this.state.landing.components[0]?.id || null;
    this.history = [cloneUiLayout(this.state)];
    this.historyIndex = 0;
    this.pendingPropertyEdit = null;
    this.root.hidden = false;
    this.root.querySelector("#layoutPageSelect").value = this.pageKey;
    this.setMessage(notice);
    this.render();
  }

  get page() {
    return this.state[this.pageKey];
  }

  get placement() {
    return this.selectedId
      ? placementFor(this.page, this.deviceKey, this.selectedId)
      : null;
  }

  render() {
    const columns = LAYOUT_BREAKPOINTS[this.deviceKey].columns;
    this.deviceButtons.forEach((button) => {
      const active = button.dataset.layoutDevice === this.deviceKey;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    this.canvas.style.setProperty("--layout-columns", columns);
    this.canvas.style.setProperty("--layout-row-height", `${CANVAS_ROW_HEIGHT}px`);
    this.canvas.style.minWidth = `max(100%, ${columns * 48}px)`;
    this.canvas.dataset.device = this.deviceKey;
    this.renderPalette();
    this.renderCanvas();
    this.renderProperties();
    this.undoButton.disabled = this.historyIndex === 0;
    this.redoButton.disabled = this.historyIndex >= this.history.length - 1;
  }

  renderPalette() {
    const select = this.root.querySelector("#layoutAddType");
    select.replaceChildren();
    const addable = LAYOUT_PAGES[this.pageKey].addable;
    for (const type of addable) {
      const option = createElement("option", "", COMPONENTS[type].label);
      option.value = type;
      select.append(option);
    }
    const available = addable.some((type) => type !== "storeNote" || this.page.components.length < 20);
    this.root.querySelector("#layoutAddButton").disabled = !available;
    select.disabled = !available;
  }

  renderCanvas() {
    const fragment = document.createDocumentFragment();
    const placements = [...this.page.layouts[this.deviceKey]].sort((left, right) =>
      left.y - right.y || left.x - right.x,
    );
    for (const placement of placements) {
      const component = componentFor(this.page, placement.id);
      const definition = COMPONENTS[component.type];
      const card = createElement(
        "div",
        `layout-canvas-item${placement.id === this.selectedId ? " selected" : ""}`,
      );
      card.dataset.layoutItem = placement.id;
      card.style.gridColumn = `${placement.x} / span ${placement.w}`;
      card.style.gridRow = `${placement.y} / span ${placement.h}`;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", `${definition.label}, column ${placement.x}, row ${placement.y}`);
      const title = createElement("strong", "", definition.label);
      const detail = createElement(
        "span",
        "",
        component.props.heading || component.props.body || (definition.required ? "Required" : "Drag to move"),
      );
      card.append(title, detail);
      const resize = createElement("span", "layout-resize-handle");
      resize.dataset.resize = "true";
      resize.setAttribute("aria-hidden", "true");
      card.append(resize);
      fragment.append(card);
    }
    this.canvas.replaceChildren(fragment);
  }

  renderProperties() {
    const fragment = document.createDocumentFragment();
    if (this.pageKey === "landing") this.renderSectionOrder(fragment);
    const component = this.selectedId ? componentFor(this.page, this.selectedId) : null;
    const placement = this.placement;
    if (!component || !placement) {
      fragment.append(createElement("p", "layout-editor-empty", "Select a component to edit its properties."));
      this.properties.replaceChildren(fragment);
      return;
    }

    const definition = COMPONENTS[component.type];
    fragment.append(createElement("p", "layout-property-title", definition.label));
    const fields = [
      { key: "x", label: "Column", min: 1, max: LAYOUT_BREAKPOINTS[this.deviceKey].columns },
      { key: "y", label: "Row", min: 1, max: CANVAS_ROWS },
      { key: "w", label: "Width (grid cells)", min: 1, max: LAYOUT_BREAKPOINTS[this.deviceKey].columns },
      { key: "h", label: "Height (grid cells)", min: 1, max: 16 },
    ];
    for (const field of fields) {
      const label = createElement("label", "layout-property-field", field.label);
      const input = createElement("input");
      input.type = "number";
      input.min = String(field.min);
      input.max = String(field.max);
      input.step = "1";
      input.value = String(placement[field.key]);
      input.addEventListener("change", () => this.updatePlacementField(field, input));
      label.append(input);
      fragment.append(label);
    }
    for (const field of definition.fields) {
      const label = createElement("label", "layout-property-field", field.label);
      const input = createElement(field.multiline ? "textarea" : "input");
      if (!field.multiline) input.type = "text";
      input.maxLength = field.maxLength;
      input.value = component.props[field.key];
      input.addEventListener("input", () => this.updateProperty(field.key, input.value));
      input.addEventListener("change", () => this.commitPendingPropertyEdit());
      label.append(input);
      fragment.append(label);
    }
    const removable = !definition.required;
    const removeButton = createElement(
      "button",
      "secondary-button layout-remove-button",
      removable ? "Remove component" : "Required component",
    );
    removeButton.type = "button";
    removeButton.disabled = !removable;
    if (removable) removeButton.addEventListener("click", () => this.removeComponent(component.id));
    fragment.append(removeButton);
    this.properties.replaceChildren(fragment);
  }

  renderSectionOrder(fragment) {
    fragment.append(
      createElement("h3", "layout-section-order-heading", "Sections"),
      createElement("p", "layout-section-order-hint", "Drag to reorder, or use Up and Down."),
    );
    const list = createElement("ol", "layout-section-order");
    const placements = [...this.page.layouts[this.deviceKey]].sort((left, right) =>
      left.y - right.y || left.x - right.x,
    );
    placements.forEach((placement, index) => {
      const component = componentFor(this.page, placement.id);
      const definition = COMPONENTS[component.type];
      const item = createElement("li", "layout-section-order-item");
      item.draggable = true;

      const handle = createElement("span", "layout-order-grip", "Drag");
      handle.setAttribute("aria-hidden", "true");
      const label = component.props.heading || component.props.body || definition.label;
      const select = createElement("button", "layout-order-select", `${definition.label}: ${label}`);
      select.type = "button";
      select.setAttribute("aria-pressed", String(component.id === this.selectedId));
      select.addEventListener("click", () => {
        this.selectedId = component.id;
        this.renderCanvas();
        this.renderProperties();
      });

      const controls = createElement("div", "layout-order-controls");
      const moveUp = createElement("button", "layout-order-button", "Up");
      moveUp.type = "button";
      moveUp.disabled = index === 0;
      moveUp.setAttribute("aria-label", `Move ${definition.label} up`);
      moveUp.addEventListener("click", () => {
        this.reorderLandingSection(component.id, placements[index - 1]?.id, false);
      });
      const moveDown = createElement("button", "layout-order-button", "Down");
      moveDown.type = "button";
      moveDown.disabled = index === placements.length - 1;
      moveDown.setAttribute("aria-label", `Move ${definition.label} down`);
      moveDown.addEventListener("click", () => {
        this.reorderLandingSection(component.id, placements[index + 1]?.id, true);
      });
      controls.append(moveUp, moveDown);
      item.append(handle, select, controls);

      item.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("text/plain", component.id);
        event.dataTransfer.effectAllowed = "move";
      });
      item.addEventListener("dragover", (event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        item.classList.add("drop-target");
      });
      item.addEventListener("dragleave", () => item.classList.remove("drop-target"));
      item.addEventListener("drop", (event) => {
        event.preventDefault();
        item.classList.remove("drop-target");
        const sourceId = event.dataTransfer.getData("text/plain");
        const bounds = item.getBoundingClientRect();
        this.reorderLandingSection(
          sourceId,
          component.id,
          event.clientY >= bounds.top + bounds.height / 2,
        );
      });
      list.append(item);
    });
    fragment.append(list);
  }

  reorderLandingSection(sourceId, targetId, after) {
    if (this.pageKey !== "landing" || !sourceId || !targetId || sourceId === targetId) return;
    const nextState = cloneUiLayout(this.state);
    const page = nextState.landing;
    try {
      page.layouts[this.deviceKey] = reorderPlacements(
        page.layouts[this.deviceKey],
        sourceId,
        targetId,
        after,
      );
    } catch (error) {
      this.setMessage(error.message, true);
      return;
    }
    this.setState(nextState, "Section order changed. Save to publish.");
  }

  setMessage(text, isError = false) {
    this.message.textContent = text;
    this.message.classList.toggle("error", isError);
  }

  setState(nextState, successMessage = "Unsaved changes.", refresh = true) {
    let validated;
    try {
      validated = validateUiLayout(nextState);
    } catch (error) {
      this.setMessage(error.message, true);
      return false;
    }
    this.state = validated;
    this.recordHistoryState();
    this.setMessage(successMessage);
    if (refresh) this.render();
    else {
      this.renderCanvas();
      this.updateHistoryControls();
    }
    return true;
  }

  recordHistoryState() {
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(cloneUiLayout(this.state));
    if (this.history.length > MAX_HISTORY) this.history.shift();
    this.historyIndex = this.history.length - 1;
  }

  commitPendingPropertyEdit() {
    if (!this.pendingPropertyEdit) return;
    const changed = JSON.stringify(this.pendingPropertyEdit) !== JSON.stringify(this.state);
    this.pendingPropertyEdit = null;
    if (!changed) return;
    this.recordHistoryState();
    this.setMessage("Unsaved changes.");
    this.updateHistoryControls();
  }

  updateHistoryControls() {
    this.undoButton.disabled = this.historyIndex === 0;
    this.redoButton.disabled = this.historyIndex >= this.history.length - 1;
  }

  updatePlacementField(field, input) {
    const value = Number(input.value);
    if (!Number.isInteger(value) || value < field.min || value > field.max) {
      input.value = String(this.placement[field.key]);
      this.setMessage(`${field.label} must be between ${field.min} and ${field.max}.`, true);
      return;
    }
    const nextState = cloneUiLayout(this.state);
    const page = nextState[this.pageKey];
    const current = placementFor(page, this.deviceKey, this.selectedId);
    const requested = { ...current, [field.key]: value };
    const placement = nearestValidPlacement(page, this.deviceKey, this.selectedId, requested);
    if (!placement) {
      input.value = String(current[field.key]);
      this.setMessage("There is no room for that size in the grid.", true);
      return;
    }
    Object.assign(current, placement);
    this.setState(nextState);
  }

  updateProperty(key, value) {
    if (!this.pendingPropertyEdit) this.pendingPropertyEdit = cloneUiLayout(this.state);
    const nextState = cloneUiLayout(this.state);
    const component = componentFor(nextState[this.pageKey], this.selectedId);
    if (!component) return;
    component.props[key] = value;
    try {
      this.state = validateUiLayout(nextState);
    } catch (error) {
      this.setMessage(error.message, true);
      return;
    }
    this.renderCanvas();
    this.setMessage("Unsaved changes.");
  }

  addComponent() {
    const type = this.root.querySelector("#layoutAddType").value;
    if (!LAYOUT_PAGES[this.pageKey].addable.includes(type)) {
      this.setMessage("Choose a component from the list.", true);
      return;
    }
    const nextState = cloneUiLayout(this.state);
    const page = nextState[this.pageKey];
    if (page.components.length >= 20) {
      this.setMessage("A page can contain at most 20 components.", true);
      return;
    }
    const id = `${this.pageKey}-${type.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;
    const component = { id, type, props: { ...COMPONENTS[type].defaults } };
    page.components.push(component);
    try {
      for (const device of Object.keys(LAYOUT_BREAKPOINTS)) {
        const columns = LAYOUT_BREAKPOINTS[device].columns;
        const placement = findOpenPlacement(
          page,
          device,
          id,
          columns,
          type === "storeNote" ? 2 : 3,
        );
        page.layouts[device].push(placement);
      }
    } catch (error) {
      this.setMessage(error.message, true);
      return;
    }
    this.selectedId = id;
    this.setState(nextState, `${COMPONENTS[type].label} added. Save to publish.`);
  }

  removeComponent(id) {
    const nextState = cloneUiLayout(this.state);
    const page = nextState[this.pageKey];
    const component = componentFor(page, id);
    if (!component || COMPONENTS[component.type].required) return;
    page.components = page.components.filter((item) => item.id !== id);
    for (const device of Object.keys(LAYOUT_BREAKPOINTS)) {
      page.layouts[device] = page.layouts[device].filter((placement) => placement.id !== id);
    }
    this.selectedId = page.components[0]?.id || null;
    this.setState(nextState, "Component removed. Save to publish.");
  }

  beginDrag(event) {
    const item = event.target.closest("[data-layout-item]");
    if (!item || event.button !== 0) return;
    const id = item.dataset.layoutItem;
    const placement = placementFor(this.page, this.deviceKey, id);
    if (!placement) return;
    this.selectedId = id;
    this.renderProperties();
    item.setPointerCapture(event.pointerId);
    this.drag = {
      id,
      item,
      pointerId: event.pointerId,
      mode: event.target.closest("[data-resize]") ? "resize" : "move",
      startX: event.clientX,
      startY: event.clientY,
      startPlacement: { ...placement },
      previewPlacement: { ...placement },
    };
    event.preventDefault();
  }

  moveDrag(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    const columns = LAYOUT_BREAKPOINTS[this.deviceKey].columns;
    const canvasWidth = this.canvas.clientWidth;
    const deltaColumns = Math.round((event.clientX - this.drag.startX) / (canvasWidth / columns));
    const deltaRows = Math.round((event.clientY - this.drag.startY) / CANVAS_ROW_HEIGHT);
    const start = this.drag.startPlacement;
    const requested = this.drag.mode === "resize"
      ? { ...start, w: start.w + deltaColumns, h: start.h + deltaRows }
      : { ...start, x: start.x + deltaColumns, y: start.y + deltaRows };
    const candidate = nearestValidPlacement(this.page, this.deviceKey, this.drag.id, requested);
    if (!candidate) return;
    this.drag.previewPlacement = candidate;
    this.drag.item.style.gridColumn = `${candidate.x} / span ${candidate.w}`;
    this.drag.item.style.gridRow = `${candidate.y} / span ${candidate.h}`;
  }

  endDrag(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    const drag = this.drag;
    this.drag = null;
    const nextState = cloneUiLayout(this.state);
    const placement = placementFor(nextState[this.pageKey], this.deviceKey, drag.id);
    Object.assign(placement, drag.previewPlacement);
    if (
      placement.x === drag.startPlacement.x &&
      placement.y === drag.startPlacement.y &&
      placement.w === drag.startPlacement.w &&
      placement.h === drag.startPlacement.h
    ) {
      this.renderCanvas();
      return;
    }
    this.setState(nextState, "Layout changed. Save to publish.");
    if (event.pointerId !== undefined && drag.item.hasPointerCapture(event.pointerId)) {
      drag.item.releasePointerCapture(event.pointerId);
    }
  }

  undo() {
    if (this.historyIndex <= 0) return;
    this.historyIndex -= 1;
    this.state = cloneUiLayout(this.history[this.historyIndex]);
    this.selectedId = componentFor(this.page, this.selectedId)
      ? this.selectedId
      : this.page.components[0]?.id || null;
    this.setMessage("Change undone.");
    this.render();
  }

  redo() {
    if (this.historyIndex >= this.history.length - 1) return;
    this.historyIndex += 1;
    this.state = cloneUiLayout(this.history[this.historyIndex]);
    this.selectedId = componentFor(this.page, this.selectedId)
      ? this.selectedId
      : this.page.components[0]?.id || null;
    this.setMessage("Change restored.");
    this.render();
  }

  reset() {
    this.selectedId = createDefaultUiLayout()[this.pageKey].components[0]?.id || null;
    this.setState(createDefaultUiLayout(), "Default layouts restored. Save to publish.");
  }

  exportJson() {
    const blob = new Blob([JSON.stringify(validateUiLayout(this.state), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = createElement("a");
    link.href = url;
    link.download = "tillora-ui-layout.json";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    this.setMessage("Layout JSON downloaded.");
  }

  async importJson(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (file.size > 50000) {
      this.setMessage("Choose a JSON layout smaller than 50 KB.", true);
      return;
    }
    try {
      const imported = validateUiLayout(JSON.parse(await file.text()));
      this.selectedId = imported.landing.components[0]?.id || null;
      this.pageKey = "landing";
      this.deviceKey = "desktop";
      this.root.querySelector("#layoutPageSelect").value = this.pageKey;
      this.setState(imported, "Layout JSON loaded. Save to publish.");
    } catch (error) {
      this.setMessage(`Could not load layout: ${error.message}`, true);
    }
  }

  async save() {
    this.saveButton.disabled = true;
    this.setMessage("Saving layout…");
    try {
      this.state = await this.onSave(validateUiLayout(this.state));
      this.history[this.historyIndex] = cloneUiLayout(this.state);
      this.setMessage("Layout saved and published.");
    } catch (error) {
      this.setMessage(`Could not save layout: ${error.message}`, true);
    } finally {
      this.saveButton.disabled = false;
    }
  }
}
