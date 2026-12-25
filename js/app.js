/**
 * Main application bootstrap for the Geospatial Web GIS Portal.
 */

import { checkHealth } from "./api.js?v=24";
import { AreaSelectionManager } from "./area-selection.js?v=12";
import { initBasemapSwitcher } from "./basemaps.js";
import { ClimateProfilePanel } from "./climate-profile.js?v=19";
import { DrawingManager } from "./drawing.js?v=12";
import { initExportPanel } from "./export.js?v=29";
import { LayerCatalog } from "./layer-catalog.js?v=19";
import { LayerManager } from "./layer-manager.js?v=21";
import { LocationFilter } from "./location-filter.js?v=33";
import { initMap } from "./map.js?v=19";
import { initMethodologyModal, initSplashScreen } from "./methodology.js?v=32";
import { showToast } from "./notifications.js";
import { initCoordinateJump } from "./search.js";
import { TaskManager } from "./task-manager.js";

function initIcons() {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

function initUiToggles() {
  const leftSidebar = document.getElementById("left-sidebar");
  const rightPanel = document.getElementById("right-panel");
  const taskDrawer = document.getElementById("task-drawer");
  const backdrop = document.getElementById("mobile-backdrop");

  const syncBackdrop = () => {
    if (!backdrop) return;
    const isMobile = window.innerWidth <= 960;
    const leftOpen = leftSidebar && !leftSidebar.classList.contains("sidebar--collapsed");
    const rightOpen = rightPanel && !rightPanel.classList.contains("sidebar--collapsed");
    backdrop.classList.toggle("hidden", !(isMobile && (leftOpen || rightOpen)));
  };

  // Start with sidebars collapsed on mobile so the map is immediately visible
  if (window.innerWidth <= 960) {
    leftSidebar?.classList.add("sidebar--collapsed");
    rightPanel?.classList.add("sidebar--collapsed");
  }

  document.getElementById("btn-toggle-sidebar")?.addEventListener("click", () => {
    if (window.innerWidth <= 960) {
      rightPanel?.classList.add("sidebar--collapsed");
    }
    leftSidebar?.classList.toggle("sidebar--collapsed");
    syncBackdrop();
  });

  document.getElementById("btn-toggle-right-panel")?.addEventListener("click", () => {
    if (window.innerWidth <= 960) {
      leftSidebar?.classList.add("sidebar--collapsed");
    }
    rightPanel?.classList.toggle("sidebar--collapsed");
    syncBackdrop();
  });

  document.getElementById("btn-close-left-sidebar")?.addEventListener("click", () => {
    leftSidebar?.classList.add("sidebar--collapsed");
    syncBackdrop();
  });

  document.getElementById("btn-close-right-panel")?.addEventListener("click", () => {
    rightPanel?.classList.add("sidebar--collapsed");
    syncBackdrop();
  });

  backdrop?.addEventListener("click", () => {
    leftSidebar?.classList.add("sidebar--collapsed");
    rightPanel?.classList.add("sidebar--collapsed");
    syncBackdrop();
  });

  window.addEventListener("resize", syncBackdrop);

  document.getElementById("btn-toggle-tasks")?.addEventListener("click", () => {
    taskDrawer?.classList.toggle("hidden");
  });

  document.getElementById("btn-close-tasks")?.addEventListener("click", () => {
    taskDrawer?.classList.add("hidden");
  });

  document.getElementById("btn-help")?.addEventListener("click", () => {
    showToast("Use the left catalogue to toggle layers and the right panel to inspect or export.", "info", 5000);
  });

  // Right panel tabs
  const tabs = document.querySelectorAll(".panel-tab");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.tab;
      tabs.forEach((t) => {
        t.classList.remove("panel-tab--active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("panel-tab--active");
      tab.setAttribute("aria-selected", "true");

      document.querySelectorAll(".tab-content").forEach((panel) => {
        panel.classList.remove("tab-content--active");
      });
      document.getElementById(`tab-${target}`)?.classList.add("tab-content--active");
    });
  });
}

async function updateConnectionStatus() {
  const pill = document.getElementById("connection-status");
  const textEl = document.getElementById("connection-status-text");
  if (!pill || !textEl) return;

  try {
    await checkHealth();
    pill.classList.remove("status-pill--checking", "status-pill--error", "status-pill--warning");
    pill.classList.add("status-pill--connected");
    textEl.textContent = "Local GeoJSON Ready";
  } catch (err) {
    pill.classList.remove("status-pill--checking", "status-pill--connected", "status-pill--warning");
    pill.classList.add("status-pill--error");
    textEl.textContent = "Data Error";
    showToast(`Data initialization failed: ${err.message}`, "error");
  }
}

function formatFeaturePopup(layerId, props) {
  const rows = [];
  const add = (label, key) => {
    const val = props?.[key];
    if (val !== null && val !== undefined && String(val).trim() !== "") {
      rows.push(`<tr><td style="padding:2px 8px 2px 0;color:#5c6575;">${label}</td><td style="padding:2px 0;font-weight:600;">${val}</td></tr>`);
    }
  };

  const addAcres = (label, key) => {
    const val = props?.[key];
    if (val !== null && val !== undefined && !isNaN(Number(val))) {
      const ac = (Number(val) * 2.47105381).toFixed(2);
      rows.push(`<tr><td style="padding:2px 8px 2px 0;color:#5c6575;">${label}</td><td style="padding:2px 0;font-weight:600;">${ac} ac</td></tr>`);
    }
  };

  if (layerId.includes("mandal_boundaries")) {
    add("Block / Mandal", "Sub_Distri");
    add("Population", "Total_Popu");
    add("Households", "Total_Numb");
    addAcres("Geog. Area", "Total_Geog");
    addAcres("Net Sown Area", "Net_Area_S");
    addAcres("Irrigated Area", "Area_Irrig");
  } else if (layerId.includes("village_boundaries")) {
    add("Village", "village");
    add("Block / Mandal", "subdistric");
    add("Gram Panchayat", "gram_panch");
    add("Population", "total_popu");
    add("Households", "total_hous");
    addAcres("Geog. Area", "total_geog");
    const ws = window.portalFilter?.getVillageWaterStats(props);
    if (ws) {
      const toAc = (ha) => (ha * 2.47105381).toFixed(2);
      rows.push(`<tr><td colspan="2" style="padding:6px 0 2px;font-weight:700;color:#0369a1;border-top:1px solid #e5e7eb;">Seasonal Water Area (2026)</td></tr>`);
      rows.push(`<tr><td style="padding:2px 8px 2px 0;color:#5c6575;">Kharif Water</td><td style="padding:2px 0;font-weight:600;">${toAc(ws.kharif_ha)} ac</td></tr>`);
      rows.push(`<tr><td style="padding:2px 8px 2px 0;color:#5c6575;">Kharif &amp; Rabi</td><td style="padding:2px 0;font-weight:600;">${toAc(ws.kharif_rabi_ha)} ac</td></tr>`);
      rows.push(`<tr><td style="padding:2px 8px 2px 0;color:#5c6575;">Kharif, Rabi &amp; Zaid</td><td style="padding:2px 0;font-weight:600;">${toAc(ws.zaid_ha)} ac</td></tr>`);
      rows.push(`<tr><td style="padding:2px 8px 2px 0;color:#18244c;font-weight:600;">Total Water</td><td style="padding:2px 0;font-weight:700;color:#0369a1;">${toAc(ws.total_ha)} ac</td></tr>`);
    }
  } else if (layerId.includes("sss_recharge_map")) {
    add("Recharge Potential", "Recharge_L");
    add("Village", "village");
    add("Block / Mandal", "subdistric");
    add("Total Pop.", "total_popu");
  } else if (layerId.includes("watershed")) {
    add("Watershed Code", "wsconc");
    add("Sub-basin", "sbcode");
    add("Basin Code", "bacode");
    add("Area (sq. km)", "area_sqkm");
  } else if (layerId.includes("rivers")) {
    add("River Name", "rivname");
    add("Riparian Code", "ripcode");
  } else if (layerId.includes("reservoirs")) {
    add("Reservoir", "setname");
    add("Agency", "agency_nam");
    addAcres("Area", "area_ha");
  } else if (layerId.includes("dams")) {
    add("Dam Name", "Name_of_Da");
    add("River", "River");
    add("Basin", "Basin");
    add("Max Height (m)", "Max_Height");
    add("Year", "Year_of_Co");
    add("Purpose", "Purpose");
  } else if (layerId.includes("lift_system")) {
    add("Lift Name", "Name_of_Li");
    add("Lift Code", "Lift_Code");
    add("Off-take", "Off-take_P");
    add("Basin", "Basin");
  } else if (layerId.includes("canals")) {
    add("Canal Name", "CANNAME");
    add("Project", "PRJNAME");
    add("Canal Code", "CANCODE");
    add("Canal Type", "CAN_Type");
  } else if (layerId.includes("hnss")) {
    add("Canal Name", "canname");
    add("Project", "prjname");
    add("Code", "cancode");
  } else if (layerId.includes("command_area")) {
    add("Command Area", "Name_of_Co");
    add("Type", "Type");
    add("Status", "Status");
    addAcres("Area", "Area__ha_");
  } else if (layerId.includes("drainage_lines")) {
    add("Stream Order", "ORDER");
    add("Type", "stream_typ");
    add("Network ID", "network");
  } else if (layerId.includes("contour")) {
    add("Elevation (m)", "ELEV");
  }

  if (rows.length === 0) {
    Object.entries(props || {})
      .slice(0, 6)
      .forEach(([k, v]) => {
        if (v !== null && v !== undefined && String(v).trim() !== "") {
          rows.push(`<tr><td style="padding:2px 8px 2px 0;color:#5c6575;">${k}</td><td style="padding:2px 0;font-weight:600;">${v}</td></tr>`);
        }
      });
  }

  return `<table style="border-collapse:collapse;font-size:12px;margin-top:4px;">${rows.join("")}</table>`;
}

document.addEventListener("DOMContentLoaded", () => {
  initIcons();
  initUiToggles();

  let map = null;
  try {
    map = initMap("map");
    window.portalMap = map;
  } catch (err) {
    showToast(err.message, "error", 6000);
    const mapEl = document.getElementById("map");
    if (mapEl) {
      mapEl.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;padding:24px;text-align:center;color:#18244c;"><div><h3>Map library failed to load</h3><p>${err.message} Check your internet connection or CDN access (cdn.jsdelivr.net).</p></div></div>`;
    }
  }

  initSplashScreen(map);
  initMethodologyModal();

  updateConnectionStatus();

  const areaSelection = new AreaSelectionManager();
  const taskManager = new TaskManager();
  let locationFilter = null;
  const layerManager = map
    ? new LayerManager(map, {
        onLayerDataLoaded: (layerId, geojson) => {
          if (layerId === "village_boundaries" && locationFilter) {
            locationFilter.setVillageBoundaries(geojson);
          } else if (layerId === "mandal_boundaries" && locationFilter) {
            locationFilter.setMandalBoundaries(geojson);
          }
        },
      })
    : null;

  locationFilter = new LocationFilter({ layerManager });
  locationFilter.init();
  const climatePanel = new ClimateProfilePanel({ layerManager });
  climatePanel.init();
  window.portalClimate = climatePanel;
  window.portalFilter = locationFilter;
  window.portalArea = areaSelection;
  window.portalTasks = taskManager;
  window.portalLayers = layerManager;

  const catalog = new LayerCatalog({
    onLayerToggle: (layer, visible) => {
      if (layerManager) {
        return layerManager.toggleLayer(layer, visible);
      }
    },
    onLayerSelect: (layer) => {
      if (layerManager) {
        layerManager.selectLayer(layer);
      }
    },
  });
  window.portalCatalog = catalog;

  if (map) {
    initBasemapSwitcher(map);
    initCoordinateJump(map);

    const drawing = new DrawingManager(map, areaSelection);
    window.portalDrawing = drawing;

    initExportPanel({ map, layerManager, areaSelection, taskManager });

    // Feature & raster pixel info popup when clicking map outside drawing mode
    map.on("click", async (e) => {
      if (drawing.isDrawing()) return;
      const interactiveIds = layerManager.getInteractiveLayerIds();
      const bbox = [
        [e.point.x - 5, e.point.y - 5],
        [e.point.x + 5, e.point.y + 5],
      ];
      const features =
        interactiveIds.length > 0
          ? map.queryRenderedFeatures(bbox, { layers: interactiveIds })
          : [];
      const rasterHits = await layerManager.queryActiveRastersAt(e.lngLat.lng, e.lngLat.lat);

      // Check if Seasonal Water (2026) or LULC raster tile layers are active
      const hasSeasonalWater = layerManager.activeLayers.has("seasonal_water_2026");
      const clickedVillageFeat = hasSeasonalWater
        ? window.portalFilter?.findVillageAtPoint(e.lngLat.lng, e.lngLat.lat)
        : null;
      const clickedWaterStats = clickedVillageFeat
        ? window.portalFilter?.getVillageWaterStats(clickedVillageFeat.properties)
        : null;

      if (
        (!features || features.length === 0) &&
        rasterHits.length === 0 &&
        !clickedWaterStats
      ) {
        return;
      }

      // Group first hit per active layer, prioritizing clicked thematic layers over block boundary
      const seenLayers = new Set();
      const allHits = [];
      for (const feat of features || []) {
        const lid = feat.layer.id;
        if (seenLayers.has(lid)) continue;
        seenLayers.add(lid);
        allHits.push(feat);
      }

      const nonBlockHits = allHits.filter((f) => !f.layer.id.includes("mandal_boundaries"));
      const hasThematicData =
        nonBlockHits.length > 0 || rasterHits.length > 0 || Boolean(clickedWaterStats);
      const orderedHits = hasThematicData ? nonBlockHits : allHits;

      orderedHits.sort((a, b) => {
        const aIsVillage = a.layer.id.includes("village_boundaries") ? 1 : 0;
        const bIsVillage = b.layer.id.includes("village_boundaries") ? 1 : 0;
        return aIsVillage - bIsVillage;
      });

      const sections = [];
      const activeNames = layerManager.getActiveAssets().map((a) => a.name);
      if (activeNames.length > 0) {
        sections.push(
          `<div style="margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #e5e7eb;font-size:11px;color:#5c6575;">
            <strong style="color:#18244c;">Active Layers:</strong> ${activeNames.join(", ")}
          </div>`
        );
      }

      // Only update Active Layer inspector to a clicked thematic/village layer (never revert to block boundary when other layers are active)
      if (nonBlockHits.length > 0) {
        const topBaseId = nonBlockHits[0].layer.id
          .replace(/^local-layer-/, "")
          .replace(/-(fill|line|circle)$/, "");
        const topAsset = layerManager.activeLayers.get(topBaseId)?.asset;
        if (topAsset) {
          layerManager.selectLayer(topAsset);
        }
      } else if (allHits.length > 0 && layerManager.activeLayers.size <= 1) {
        const topAsset = layerManager.activeLayers.get("mandal_boundaries")?.asset;
        if (topAsset) layerManager.selectLayer(topAsset);
      }

      if (hasSeasonalWater && clickedWaterStats) {
        const toAc = (ha) => (ha * 2.47105381).toFixed(2);
        const vp = clickedVillageFeat.properties || {};
        sections.push(`<div style="margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #e5e7eb;">
          <strong>Seasonal Water (2026)</strong>
          <div style="font-size:11px;color:#5c6575;">${vp.village || ""} (${vp.subdistric || vp.block || ""})</div>
          <table style="border-collapse:collapse;font-size:12px;margin-top:4px;width:100%;">
            <tr><td style="padding:2px 8px 2px 0;color:#5c6575;">Kharif Water</td><td style="padding:2px 0;font-weight:600;text-align:right;">${toAc(clickedWaterStats.kharif_ha)} ac</td></tr>
            <tr><td style="padding:2px 8px 2px 0;color:#5c6575;">Kharif &amp; Rabi</td><td style="padding:2px 0;font-weight:600;text-align:right;">${toAc(clickedWaterStats.kharif_rabi_ha)} ac</td></tr>
            <tr><td style="padding:2px 8px 2px 0;color:#5c6575;">Kharif, Rabi &amp; Zaid</td><td style="padding:2px 0;font-weight:600;text-align:right;">${toAc(clickedWaterStats.zaid_ha)} ac</td></tr>
            <tr><td style="padding:2px 8px 2px 0;color:#18244c;font-weight:600;">Total Water</td><td style="padding:2px 0;font-weight:700;color:#0369a1;text-align:right;">${toAc(clickedWaterStats.total_ha)} ac</td></tr>
          </table>
        </div>`);
      }

      for (const rh of rasterHits) {
        const valText =
          rh.rawValue !== null && rh.rawValue !== undefined
            ? `<div style="font-size:12px;color:#18244c;margin-top:3px;">Pixel Value: <strong>${rh.rawValue}</strong>${rh.unit ? ` <span style="color:#5c6575;">(${rh.unit})</span>` : ""}</div>`
            : "";
        sections.push(`<div style="margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #e5e7eb;">
          <strong>${rh.asset.name}</strong>
          <div style="font-size:11px;color:#5c6575;">Raster Pixel</div>
          <div style="display:flex;align-items:center;gap:6px;margin-top:4px;font-size:12px;font-weight:600;">
            <span style="display:inline-block;width:12px;height:12px;border-radius:3px;border:1px solid rgba(0,0,0,0.2);background:${rh.color};flex-shrink:0;"></span>
            <span>${rh.label}</span>
          </div>
          ${valText}
        </div>`);
      }

      orderedHits.slice(0, 4).forEach((feat) => {
        const baseId = feat.layer.id.replace(/^local-layer-/, "").replace(/-(fill|line|circle)$/, "");
        const asset = layerManager.activeLayers.get(baseId)?.asset;
        const title =
          feat.properties?.village ||
          feat.properties?.Sub_Distri ||
          feat.properties?.Name_of_Da ||
          feat.properties?.Name_of_Li ||
          feat.properties?.rivname ||
          feat.properties?.setname ||
          feat.properties?.CANNAME ||
          feat.properties?.canname ||
          asset?.name ||
          baseId;
        const subtitle =
          asset?.name && title !== asset.name
            ? `<div style="font-size:11px;color:#5c6575;">${asset.name}</div>`
            : "";
        sections.push(`<div style="margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #e5e7eb;">
          <strong>${title}</strong>${subtitle}
          ${formatFeaturePopup(feat.layer.id, feat.properties)}
        </div>`);
      });

      new maplibregl.Popup({ maxWidth: "320px" })
        .setLngLat(e.lngLat)
        .setHTML(`<div style="max-height:260px;overflow-y:auto;">${sections.join("")}</div>`)
        .addTo(map);
    });

    map.on("mousemove", (e) => {
      if (drawing.isDrawing()) {
        map.getCanvas().style.cursor = "crosshair";
        return;
      }
      const interactiveIds = layerManager.getInteractiveLayerIds();
      if (interactiveIds.length === 0) {
        map.getCanvas().style.cursor = "";
        return;
      }
      const features = map.queryRenderedFeatures(e.point, { layers: interactiveIds });
      map.getCanvas().style.cursor = features.length > 0 ? "pointer" : "";
    });

    catalog.load().catch((err) => {
      showToast(`Failed to load layer catalog: ${err.message}`, "error", 6000);
    });
  } else {
    catalog.load().catch(() => {});
  }

  taskManager.refresh();
});
