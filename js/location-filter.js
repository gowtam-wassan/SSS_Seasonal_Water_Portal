/**
 * Cascading State (Andhra Pradesh), District (Sri Sathya Sai), Block, and Village filter
 * powered by SSS_Village_Boundary.geojson and SSS_Mandal_Boundary.geojson.
 */

const VILLAGE_BOUNDARY_URL = "assets/vectors/SSS_Village_Boundary.geojson";
const MANDAL_BOUNDARY_URL = "assets/vectors/SSS_Mandal_Boundary.geojson";
const VILLAGE_WATER_URL = "assets/data/village_seasonal_water.json";
const MANDAL_LAYER_ID = "mandal_boundaries";
const VILLAGE_LAYER_ID = "village_boundaries";
const RECHARGE_LAYER_ID = "sss_recharge_map";

const DEFAULT_STATE = "Andhra Pradesh";
const DEFAULT_DISTRICT = "Sri Sathya Sai";
const HA_TO_ACRES = 2.47105381;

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
    this.waterById = new Map();
    this.waterByKey = new Map();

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
      const [villageData, mandalData, waterData] = await Promise.all([
        this.villageFeatures.length
          ? Promise.resolve({ features: this.villageFeatures })
          : fetch(VILLAGE_BOUNDARY_URL).then((r) => {
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              return r.json();
            }),
        this.mandalFeatures.length
          ? Promise.resolve({ features: this.mandalFeatures })
          : fetch(MANDAL_BOUNDARY_URL).then((r) => (r.ok ? r.json() : { features: [] })),
        fetch(VILLAGE_WATER_URL)
          .then((r) => (r.ok ? r.json() : { records: [] }))
          .catch(() => ({ records: [] })),
      ]);

      this.setVillageBoundaries(villageData);
      this.setMandalBoundaries(mandalData);
      for (const rec of waterData?.records || []) {
        if (rec.id !== null && rec.id !== undefined) {
          this.waterById.set(rec.id, rec);
        }
        const key = `${rec.block || ""}|${rec.village || ""}`.toLowerCase();
        this.waterByKey.set(key, rec);
      }

      this._populateStates();
      this._populateDistricts();
      this._populateBlocks();
      this._populateVillages();
      this._updateSummary(this.villageFeatures.length, this.villageFeatures);
    } catch (err) {
      if (this.summaryEl) {
        this.summaryEl.textContent = `Could not load location filter: ${err.message}`;
      }
    }
  }

  getVillageWaterStats(props) {
    if (!props) return null;
    if (props.id !== null && props.id !== undefined && this.waterById.has(props.id)) {
      return this.waterById.get(props.id);
    }
    const key = `${getBlockName(props)}|${getVillageName(props)}`.toLowerCase();
    return this.waterByKey.get(key) || null;
  }

  findVillageAtPoint(lng, lat) {
    const pointInRing = (x, y, ring) => {
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const xi = ring[i][0], yi = ring[i][1];
        const xj = ring[j][0], yj = ring[j][1];
        const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-15) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    };
    const pointInPoly = (x, y, coords) => {
      if (!coords || !coords.length || !pointInRing(x, y, coords[0])) return false;
      for (let i = 1; i < coords.length; i++) {
        if (pointInRing(x, y, coords[i])) return false;
      }
      return true;
    };

    for (const f of this.villageFeatures) {
      const g = f?.geometry;
      if (!g) continue;
      if (g.type === "Polygon" && pointInPoly(lng, lat, g.coordinates)) {
        return f;
      }
      if (g.type === "MultiPolygon") {
        for (const poly of g.coordinates) {
          if (pointInPoly(lng, lat, poly)) return f;
        }
      }
    }
    return null;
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
    this._updateSummary(matchingVillages.length, matchingVillages);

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

  _updateSummary(count, matchingFeatures = []) {
    if (!this.summaryEl) return;
    const total = this.villageFeatures.length;
    let kharif = 0;
    let kharifRabi = 0;
    let zaid = 0;
    let totalWater = 0;
    for (const f of matchingFeatures) {
      const st = this.getVillageWaterStats(f.properties);
      if (!st) continue;
      kharif += st.kharif_ha || 0;
      kharifRabi += st.kharif_rabi_ha || 0;
      zaid += st.zaid_ha || 0;
      totalWater += st.total_ha || 0;
    }

    const waterBox =
      this.waterById.size > 0
        ? `<div style="margin-top:6px;padding:6px 8px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:4px;font-size:0.73rem;color:#0c4a6e;">
            <div style="font-weight:700;margin-bottom:3px;">Seasonal Water Area (acres)</div>
            <div style="display:flex;justify-content:space-between;"><span>Kharif:</span><strong>${(kharif * HA_TO_ACRES).toFixed(2)} ac</strong></div>
            <div style="display:flex;justify-content:space-between;"><span>Kharif &amp; Rabi:</span><strong>${(kharifRabi * HA_TO_ACRES).toFixed(2)} ac</strong></div>
            <div style="display:flex;justify-content:space-between;"><span>Kharif, Rabi &amp; Zaid:</span><strong>${(zaid * HA_TO_ACRES).toFixed(2)} ac</strong></div>
            <div style="display:flex;justify-content:space-between;border-top:1px solid #bae6fd;margin-top:3px;padding-top:3px;"><span>Total Water:</span><strong>${(totalWater * HA_TO_ACRES).toFixed(2)} ac</strong></div>
            <div style="display:flex;gap:6px;margin-top:6px;">
              <button id="btn-view-water-table" class="filter-reset-btn" type="button" style="flex:1;">View Table</button>
              <button id="btn-download-water-csv" class="filter-reset-btn" type="button" style="flex:1;">Excel (.csv)</button>
            </div>
          </div>`
        : "";

    this.summaryEl.innerHTML = `Showing ${count} of ${total} villages${waterBox}`;

    document.getElementById("btn-view-water-table")?.addEventListener("click", () => {
      this.openWaterTableModal();
    });
    document.getElementById("btn-download-water-csv")?.addEventListener("click", () => {
      this.downloadWaterCsv();
    });
  }

  getFilteredWaterRecords() {
    const matching = this._getFilteredFeatures();
    const list = [];
    for (const f of matching) {
      const st = this.getVillageWaterStats(f.properties);
      if (st) list.push(st);
    }
    return list.sort((a, b) => b.total_ha - a.total_ha);
  }

  downloadWaterCsv() {
    const records = this.getFilteredWaterRecords();
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "State",
      "District",
      "Block / Mandal",
      "Village",
      "Kharif Water (acres)",
      "Kharif & Rabi Water (acres)",
      "Kharif, Rabi & Zaid Water (acres)",
      "Total Seasonal Water (acres)",
    ];
    const rows = [headers.map(esc).join(",")];
    for (const r of records) {
      rows.push(
        [
          DEFAULT_STATE,
          DEFAULT_DISTRICT,
          r.block,
          r.village,
          (r.kharif_ha * HA_TO_ACRES).toFixed(2),
          (r.kharif_rabi_ha * HA_TO_ACRES).toFixed(2),
          (r.zaid_ha * HA_TO_ACRES).toFixed(2),
          (r.total_ha * HA_TO_ACRES).toFixed(2),
        ]
          .map(esc)
          .join(",")
      );
    }
    const blob = new Blob(["\uFEFF" + rows.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const block = this.blockEl?.value || "";
    a.href = url;
    a.download = block
      ? `SSS_${block.replace(/[^a-z0-9]+/gi, "_")}_Seasonal_Water.csv`
      : "SSS_Village_Seasonal_Water.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  openWaterTableModal() {
    document.getElementById("water-table-modal")?.remove();
    const records = this.getFilteredWaterRecords();
    const block = this.blockEl?.value || "All Blocks";

    const modal = document.createElement("div");
    modal.id = "water-table-modal";
    modal.className = "water-modal";

    const renderRows = (query = "") => {
      const q = query.trim().toLowerCase();
      const filtered = q
        ? records.filter(
            (r) =>
              r.village.toLowerCase().includes(q) ||
              r.block.toLowerCase().includes(q)
          )
        : records;
      return filtered
        .map(
          (r) => `<tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:6px 8px;">${r.block}</td>
            <td style="padding:6px 8px;font-weight:600;">${r.village}</td>
            <td style="padding:6px 8px;text-align:right;">${(r.kharif_ha * HA_TO_ACRES).toFixed(2)}</td>
            <td style="padding:6px 8px;text-align:right;">${(r.kharif_rabi_ha * HA_TO_ACRES).toFixed(2)}</td>
            <td style="padding:6px 8px;text-align:right;">${(r.zaid_ha * HA_TO_ACRES).toFixed(2)}</td>
            <td style="padding:6px 8px;text-align:right;font-weight:700;color:#0369a1;">${(r.total_ha * HA_TO_ACRES).toFixed(2)}</td>
          </tr>`
        )
        .join("");
    };

    modal.innerHTML = `
      <div class="water-modal__dialog">
        <div class="water-modal__head">
          <div>
            <div style="font-weight:700;font-size:0.95rem;">Village-wise Seasonal Water Area (acres)</div>
            <div style="font-size:0.75rem;opacity:0.85;">Sri Sathya Sai District &bull; ${block} (${records.length} villages)</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button id="modal-download-water-csv" type="button" style="padding:6px 10px;border:none;border-radius:4px;background:#e7bc91;color:#18244c;font-weight:700;font-size:0.78rem;cursor:pointer;">Download Excel (.csv)</button>
            <button id="modal-close-water-table" type="button" style="width:32px;height:32px;border:1px solid rgba(255,255,255,0.35);border-radius:4px;background:transparent;color:#fff;font-size:1rem;cursor:pointer;" aria-label="Close">&times;</button>
          </div>
        </div>
        <div style="padding:8px 12px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
          <input id="water-table-search" type="search" placeholder="Search village or block..." style="width:100%;height:34px;padding:0 10px;border:1px solid #cbd5e1;border-radius:4px;font-size:0.84rem;" />
        </div>
        <div class="water-modal__scroll">
          <table style="width:100%;min-width:520px;border-collapse:collapse;font-size:0.8rem;">
            <thead style="position:sticky;top:0;background:#f1f5f9;color:#18244c;z-index:1;">
              <tr style="border-bottom:2px solid #cbd5e1;">
                <th style="padding:8px;text-align:left;">Block / Mandal</th>
                <th style="padding:8px;text-align:left;">Village</th>
                <th style="padding:8px;text-align:right;">Kharif (ac)</th>
                <th style="padding:8px;text-align:right;">Kharif &amp; Rabi (ac)</th>
                <th style="padding:8px;text-align:right;">Zaid (ac)</th>
                <th style="padding:8px;text-align:right;">Total (ac)</th>
              </tr>
            </thead>
            <tbody id="water-table-tbody">${renderRows()}</tbody>
          </table>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.remove();
    });
    document.getElementById("modal-close-water-table")?.addEventListener("click", () => modal.remove());
    document.getElementById("modal-download-water-csv")?.addEventListener("click", () => this.downloadWaterCsv());
    document.getElementById("water-table-search")?.addEventListener("input", (e) => {
      const tbody = document.getElementById("water-table-tbody");
      if (tbody) tbody.innerHTML = renderRows(e.target.value);
    });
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
