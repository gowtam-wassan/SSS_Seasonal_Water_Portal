/**
 * Cascading State (Andhra Pradesh), District (Sri Sathya Sai), Block, and Village filter
 * powered by SSS_Village_Boundary.geojson and SSS_Mandal_Boundary.geojson.
 */

const VILLAGE_BOUNDARY_URL = "assets/vectors/SSS_Village_Boundary.geojson";
const MANDAL_BOUNDARY_URL = "assets/vectors/SSS_Mandal_Boundary.geojson";
const MANDAL_LAYER_ID = "mandal_boundaries";
const VILLAGE_LAYER_ID = "village_boundaries";
const RECHARGE_LAYER_ID = "sss_recharge_map";

const DEFAULT_STATE = "Andhra Pradesh";
const DEFAULT_DISTRICT = "Sri Sathya Sai";

function getBlockName(props) {
  return String(props?.subdistric || props?.block || "").trim();
}

function getVillageName(props) {
  return String(props?.village || "").trim();
}

export class LocationFilter {
  constructor({ layerManager }) {
    this.layerManager = layerManager;
    this.villageFeatures = [];
    this.mandalFeatures = [];

    this.stateEl = document.getElementById("filter-state");
    this.districtEl = document.getElementById("filter-district");
    this.blockEl = document.getElementById("filter-block");
    this.villageEl = document.getElementById("filter-village");
    this.resetEl = document.getElementById("btn-reset-filters");
    this.summaryEl = document.getElementById("filter-summary");
    this.panelEl = document.getElementById("location-filter-panel");
    this.bodyEl = document.getElementById("location-filter-body");
    this.toggleEl = document.getElementById("btn-toggle-filter");

    this._bindEvents();
  }

  _bindEvents() {
    this.stateEl?.addEventListener("change", () => {
      this._populateDistricts();
      this._populateBlocks();
      this._populateVillages();
      this._apply();
    });

    this.districtEl?.addEventListener("change", () => {
      this._populateBlocks();
      this._populateVillages();
      this._apply();
    });

    this.blockEl?.addEventListener("change", () => {
      this._populateVillages();
      this._apply();
    });

    this.villageEl?.addEventListener("change", () => {
      this._apply();
      if (window.innerWidth <= 960 && this.villageEl?.value) {
        document.getElementById("left-sidebar")?.classList.add("sidebar--collapsed");
      }
    });

    this.resetEl?.addEventListener("click", () => {
      this.reset();
    });

    this.toggleEl?.addEventListener("click", () => {
      const isCollapsed = this.panelEl?.classList.toggle("location-filter-panel--collapsed");
      this.bodyEl?.classList.toggle("hidden", isCollapsed);
      this.toggleEl?.setAttribute("aria-expanded", String(!isCollapsed));
    });
  }

  setVillageBoundaries(geojson) {
    this.villageFeatures = (geojson?.features || []).filter((f) => f && f.properties);
  }

  setMandalBoundaries(geojson) {
    this.mandalFeatures = (geojson?.features || []).filter((f) => f && f.properties);
  }

  async init() {
    try {
      const [villageData, mandalData] = await Promise.all([
        this.villageFeatures.length
          ? Promise.resolve({ features: this.villageFeatures })
          : fetch(VILLAGE_BOUNDARY_URL).then((r) => {
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              return r.json();
            }),
        this.mandalFeatures.length
          ? Promise.resolve({ features: this.mandalFeatures })
          : fetch(MANDAL_BOUNDARY_URL).then((r) => (r.ok ? r.json() : { features: [] })),
      ]);

      this.setVillageBoundaries(villageData);
      this.setMandalBoundaries(mandalData);

      this._populateStates();
      this._populateDistricts();
      this._populateBlocks();
      this._populateVillages();
      this._updateSummary(this.villageFeatures.length);
    } catch (err) {
      if (this.summaryEl) {
        this.summaryEl.textContent = `Could not load location filter: ${err.message}`;
      }
    }
  }

  _setSelectOptions(selectEl, values, placeholder, defaultValue = "") {
    if (!selectEl) return;
    const prev = selectEl.value;
    selectEl.innerHTML = placeholder ? `<option value="">${placeholder}</option>` : "";
    for (const v of values) {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = v;
      selectEl.appendChild(opt);
    }
    if (prev && values.includes(prev)) {
      selectEl.value = prev;
    } else if (defaultValue && values.includes(defaultValue)) {
      selectEl.value = defaultValue;
    } else {
      selectEl.value = "";
    }
  }

  _getFilteredFeatures({ includeBlock = true, includeVillage = true } = {}) {
    const block = includeBlock ? this.blockEl?.value || "" : "";
    const village = includeVillage ? this.villageEl?.value || "" : "";

    return this.villageFeatures.filter((f) => {
      const p = f.properties;
      if (block && getBlockName(p) !== block) return false;
      if (village && getVillageName(p) !== village) return false;
      return true;
    });
  }

  _populateStates() {
    this._setSelectOptions(this.stateEl, [DEFAULT_STATE], "", DEFAULT_STATE);
  }

  _populateDistricts() {
    this._setSelectOptions(this.districtEl, [DEFAULT_DISTRICT], "", DEFAULT_DISTRICT);
  }

  _populateBlocks() {
    const blockSet = new Set();
    for (const f of this.villageFeatures) {
      const b = getBlockName(f.properties);
      if (b) blockSet.add(b);
    }
    const blocks = Array.from(blockSet).sort((a, b) => a.localeCompare(b));
    this._setSelectOptions(this.blockEl, blocks, "All Blocks");
  }

  _populateVillages() {
    const subset = this._getFilteredFeatures({ includeBlock: true, includeVillage: false });
    const villageSet = new Set();
    for (const f of subset) {
      const v = getVillageName(f.properties);
      if (v) villageSet.add(v);
    }
    const villages = Array.from(villageSet).sort((a, b) => a.localeCompare(b));
    this._setSelectOptions(this.villageEl, villages, "All Villages");
  }

  async _apply() {
    const block = this.blockEl?.value || "";
    const village = this.villageEl?.value || "";

    const conditions = [];
    if (block) {
      conditions.push(["==", ["coalesce", ["get", "subdistric"], ["get", "block"]], block]);
    }
    if (village) {
      conditions.push(["==", ["get", "village"], village]);
    }

    const villageFilterExpr = conditions.length > 0 ? ["all", ...conditions] : null;
    this.layerManager?.setFilterActive(conditions.length > 0);

    // Ensure Village Boundaries layer is visible when filtering by Block or Village
    if (conditions.length > 0 && !this.layerManager?.activeLayers?.has(VILLAGE_LAYER_ID)) {
      await window.portalCatalog?.setLayerVisible(VILLAGE_LAYER_ID, true);
    }

    this.layerManager?.applyFilter(VILLAGE_LAYER_ID, villageFilterExpr);
    this.layerManager?.applyFilter(RECHARGE_LAYER_ID, villageFilterExpr);

    const mandalFilterExpr = block ? ["==", ["get", "Sub_Distri"], block] : null;
    this.layerManager?.applyFilter(MANDAL_LAYER_ID, mandalFilterExpr);

    const matchingVillages = this._getFilteredFeatures();
    this._updateSummary(matchingVillages.length);

    if (village && matchingVillages.length > 0) {
      this.layerManager?.fitToFeatures(matchingVillages, { maxZoom: 14, padding: 48 });
      window.portalClimate?.setLocationFromFeatures(village, matchingVillages);
      return;
    }

    if (block) {
      const matchingMandals = this.mandalFeatures.filter(
        (f) => String(f.properties?.Sub_Distri || "").trim() === block
      );
      if (matchingMandals.length > 0) {
        this.layerManager?.fitToFeatures(matchingMandals, { maxZoom: 12, padding: 40 });
        window.portalClimate?.setLocationFromFeatures(block, matchingMandals);
        return;
      }
      if (matchingVillages.length > 0) {
        this.layerManager?.fitToFeatures(matchingVillages, { maxZoom: 12, padding: 40 });
        window.portalClimate?.setLocationFromFeatures(block, matchingVillages);
        return;
      }
    }

    // Reset to full district extent
    window.portalClimate?.resetLocation();
    if (this.villageFeatures.length > 0) {
      this.layerManager?.fitToFeatures(this.villageFeatures, { maxZoom: 10, padding: 30 });
    }
  }

  _updateSummary(count) {
    if (!this.summaryEl) return;
    const total = this.villageFeatures.length;
    this.summaryEl.textContent = `Showing ${count} of ${total} villages`;
  }

  async reset() {
    if (this.stateEl) this.stateEl.value = DEFAULT_STATE;
    if (this.districtEl) this.districtEl.value = DEFAULT_DISTRICT;
    if (this.blockEl) this.blockEl.value = "";
    if (this.villageEl) this.villageEl.value = "";
    this._populateBlocks();
    this._populateVillages();
    if (this.layerManager?.activeLayers?.has(VILLAGE_LAYER_ID)) {
      await window.portalCatalog?.setLayerVisible(VILLAGE_LAYER_ID, false);
    }
    await this._apply();
  }
}
