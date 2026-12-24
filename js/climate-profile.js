/**
 * Sri Sathya Sai District Climate Profile powered by Open-Meteo API.
 */

import { computeGeoJsonBounds } from "./layer-manager.js?v=19";

const DEFAULT_LOCATION = {
  name: "Sri Sathya Sai District (HQ: Puttaparthi)",
  lat: 14.165,
  lon: 77.81,
};

export class ClimateProfilePanel {
  constructor({ layerManager }) {
    this.layerManager = layerManager;
    this.container = document.getElementById("acasa-panel-container");
    this.currentLocation = { ...DEFAULT_LOCATION };
    this.lastData = null;
    this.loading = false;
    this.error = null;
  }

  async init() {
    this.render();
    await this.fetchClimateData();
  }

  setLocationFromFeatures(name, features) {
    if (!features || features.length === 0) {
      this.currentLocation = { ...DEFAULT_LOCATION };
    } else {
      const bounds = computeGeoJsonBounds({ type: "FeatureCollection", features });
      if (bounds) {
        const lon = (bounds[0][0] + bounds[1][0]) / 2;
        const lat = (bounds[0][1] + bounds[1][1]) / 2;
        this.currentLocation = {
          name: `${name} (Sri Sathya Sai)`,
          lat: Number(lat.toFixed(4)),
          lon: Number(lon.toFixed(4)),
        };
      }
    }
    this.fetchClimateData();
  }

  resetLocation() {
    this.currentLocation = { ...DEFAULT_LOCATION };
    this.fetchClimateData();
  }

  async fetchClimateData() {
    if (!this.container) return;
    this.loading = true;
    this.error = null;
    this.render();

    const { lat, lon } = this.currentLocation;
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration` +
      `&timezone=Asia%2FKolkata&forecast_days=7`;

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.lastData = await res.json();
    } catch (err) {
      this.error = err.message || "Unable to reach Open-Meteo API";
    } finally {
      this.loading = false;
      this.render();
    }
  }

  render() {
    if (!this.container) return;

    const { name, lat, lon } = this.currentLocation;
    const current = this.lastData?.current;
    const daily = this.lastData?.daily;

    let liveHtml = "";
    if (this.loading) {
      liveHtml = `<p class="muted-text">Fetching live weather &amp; evapotranspiration data...</p>`;
    } else if (this.error) {
      liveHtml = `<p class="muted-text" style="color:#c62828;">API Error: ${this.error}</p>`;
    } else if (current && daily) {
      const totalRain7d = (daily.precipitation_sum || []).reduce((a, b) => a + (Number(b) || 0), 0);
      const totalEt07d = (daily.et0_fao_evapotranspiration || []).reduce((a, b) => a + (Number(b) || 0), 0);

      const forecastRows = (daily.time || [])
        .map((dateStr, idx) => {
          const tMin = daily.temperature_2m_min?.[idx]?.toFixed(0) ?? "--";
          const tMax = daily.temperature_2m_max?.[idx]?.toFixed(0) ?? "--";
          const rain = daily.precipitation_sum?.[idx]?.toFixed(1) ?? "0.0";
          const et0 = daily.et0_fao_evapotranspiration?.[idx]?.toFixed(1) ?? "--";
          const shortDate = dateStr.slice(5);
          return `
            <tr>
              <td style="padding:4px 0;">${shortDate}</td>
              <td style="padding:4px 0;text-align:right;">${tMin}° / ${tMax}°C</td>
              <td style="padding:4px 0;text-align:right;color:#0284c7;font-weight:600;">${rain} mm</td>
              <td style="padding:4px 0;text-align:right;color:#5c6575;">${et0} mm</td>
            </tr>`;
        })
        .join("");

      liveHtml = `
        <div class="acasa-trend-grid" style="margin-bottom:10px;">
          <div class="acasa-trend-item">
            <span>Temp</span>
            <strong>${current.temperature_2m?.toFixed(1) ?? "--"}°C</strong>
          </div>
          <div class="acasa-trend-item">
            <span>Humidity</span>
            <strong>${current.relative_humidity_2m ?? "--"}%</strong>
          </div>
          <div class="acasa-trend-item">
            <span>Wind</span>
            <strong>${current.wind_speed_10m?.toFixed(1) ?? "--"} km/h</strong>
          </div>
        </div>
        <div class="acasa-trend-grid" style="grid-template-columns:repeat(2,1fr);margin-bottom:10px;">
          <div class="acasa-trend-item">
            <span>7-Day Rainfall</span>
            <strong style="color:#0284c7;">${totalRain7d.toFixed(1)} mm</strong>
          </div>
          <div class="acasa-trend-item">
            <span>7-Day ET₀</span>
            <strong style="color:#d97706;">${totalEt07d.toFixed(1)} mm</strong>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:0.75rem;">
          <thead>
            <tr style="border-bottom:1px solid #e2e8f0;color:#5c6575;">
              <th style="text-align:left;padding-bottom:4px;">Date</th>
              <th style="text-align:right;padding-bottom:4px;">Min/Max</th>
              <th style="text-align:right;padding-bottom:4px;">Rain</th>
              <th style="text-align:right;padding-bottom:4px;">ET₀</th>
            </tr>
          </thead>
          <tbody>${forecastRows}</tbody>
        </table>
      `;
    }

    this.container.innerHTML = `
      <div class="acasa-card">
        <div class="acasa-card__title">
          <span>${name}</span>
          <button id="btn-refresh-climate" class="filter-reset-btn" type="button" title="Refresh live data">Refresh</button>
        </div>
        <div class="acasa-source-note" style="margin-bottom:8px;">
          Coords: ${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E &nbsp;|&nbsp; Source: Open-Meteo Live API
        </div>
        ${liveHtml}
      </div>

      <div class="acasa-card">
        <div class="acasa-card__title">
          <span>Sri Sathya Sai Climate Profile</span>
          <span class="acasa-badge acasa-badge--med">Semi-Arid</span>
        </div>
        <ul class="acasa-adapt-list">
          <li class="acasa-adapt-item">
            <strong>Climate Zone:</strong> Semi-arid rain-shadow region in Rayalaseema, Andhra Pradesh; hot summers (35–40°C+) and mild winters.
          </li>
          <li class="acasa-adapt-item">
            <strong>Annual Rainfall:</strong> Low &amp; variable (~550–750 mm/yr); primary South-West Monsoon (Jun–Sep) and secondary North-East Monsoon (Oct–Dec).
          </li>
          <li class="acasa-adapt-item">
            <strong>Water &amp; Hydrology:</strong> Penner &amp; Chitravati basins; high dependence on groundwater recharge, minor irrigation tanks, and HNSS canal network.
          </li>
          <li class="acasa-adapt-item">
            <strong>Agriculture:</strong> Predominantly dryland red-soil farming (groundnut, pulses, millets) with micro-irrigation &amp; watershed conservation.
          </li>
        </ul>
      </div>
    `;

    document.getElementById("btn-refresh-climate")?.addEventListener("click", () => {
      this.fetchClimateData();
    });
  }
}

