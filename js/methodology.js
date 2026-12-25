/**
 * Splash screen controller and Seasonal Water Mapping Methodology modal.
 */

export function initSplashScreen(map) {
  const splash = document.getElementById("portal-splash");
  if (!splash) return;

  const minShowMs = 600;
  const maxShowMs = 1800;
  const start = Date.now();
  let dismissed = false;

  const hideSplash = (immediate = false) => {
    if (dismissed) return;
    dismissed = true;
    const elapsed = Date.now() - start;
    const wait = immediate ? 0 : Math.max(0, minShowMs - elapsed);
    setTimeout(() => {
      splash.classList.add("portal-splash--hidden");
      setTimeout(() => splash.remove(), 450);
    }, wait);
  };

  splash.addEventListener("click", () => hideSplash(true));

  if (map) {
    if (map.loaded()) {
      hideSplash();
    } else {
      map.once("load", () => hideSplash());
    }
  }
  setTimeout(() => hideSplash(true), maxShowMs);
}

export function initMethodologyModal() {
  const btn = document.getElementById("btn-methodology");
  if (!btn) return;

  btn.addEventListener("click", () => {
    document.getElementById("methodology-modal")?.remove();

    const modal = document.createElement("div");
    modal.id = "methodology-modal";
    modal.className = "meth-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "meth-modal-title");

    modal.innerHTML = `
      <div class="meth-dialog">
        <div class="meth-hero">
          <div>
            <span class="meth-hero__badge">10 m Resolution &bull; Multi-Season Remote Sensing</span>
            <h2 id="meth-modal-title">Seasonal Water Mapping Methodology</h2>
            <p>Sri Sathya Sai District, Andhra Pradesh &mdash; Kharif, Rabi &amp; Zaid Surface Water Persistence (2025&ndash;26)</p>
          </div>
          <button id="meth-close-btn" class="meth-close-btn" type="button" aria-label="Close methodology">&times;</button>
        </div>

        <div class="meth-body">
          <div>
            <h3 class="meth-section-title">Processing Workflow</h3>
            <div class="meth-steps">
              <div class="meth-step-card">
                <div class="meth-step-card__head">
                  <span class="meth-step-num">01</span>
                  <h4>Multi-Season Imagery Acquisition</h4>
                </div>
                <p>Cloud-screened 10 m multispectral satellite composites are collected across the three agricultural seasons: <strong>Kharif</strong> (Jun&ndash;Oct), <strong>Rabi</strong> (Nov&ndash;Feb), and <strong>Zaid</strong> (Mar&ndash;May).</p>
              </div>

              <div class="meth-step-card">
                <div class="meth-step-card__head">
                  <span class="meth-step-num">02</span>
                  <h4>Water &amp; LULC Classification</h4>
                </div>
                <p>Spectral water indices (NDWI / MNDWI) and land-cover classification separate open surface water from cropland, built-up areas, scrubland, and terrain shadows.</p>
              </div>

              <div class="meth-step-card">
                <div class="meth-step-card__head">
                  <span class="meth-step-num">03</span>
                  <h4>Seasonal Persistence Stacking</h4>
                </div>
                <p>Per-season water masks are stacked at pixel level to classify how long surface water persists across the year into three distinct hydrological regimes.</p>
              </div>

              <div class="meth-step-card">
                <div class="meth-step-card__head">
                  <span class="meth-step-num">04</span>
                  <h4>Village-Wise Area Accounting</h4>
                </div>
                <p>Each 10 m &times; 10 m pixel (100 m&sup2;) is aggregated within all <strong>476 village boundaries</strong> and converted to <strong>acres</strong> for block, village, and Excel/CSV reporting.</p>
              </div>
            </div>
          </div>

          <div>
            <h3 class="meth-section-title">Seasonal Water Classes</h3>
            <div class="meth-classes">
              <div class="meth-class-card" style="border-top-color:#74ccf4;">
                <div class="meth-class-card__title">
                  <span class="meth-swatch" style="background:#74ccf4;"></span>
                  <span>Kharif Water</span>
                </div>
                <p>Seasonal monsoon-fed water bodies and check-dams holding water primarily during the Kharif season.</p>
              </div>

              <div class="meth-class-card" style="border-top-color:#1ca3ec;">
                <div class="meth-class-card__title">
                  <span class="meth-swatch" style="background:#1ca3ec;"></span>
                  <span>Kharif &amp; Rabi Water</span>
                </div>
                <p>Medium-persistence tanks and irrigation ponds retaining water through both Kharif and Rabi seasons.</p>
              </div>

              <div class="meth-class-card" style="border-top-color:#00008B;">
                <div class="meth-class-card__title">
                  <span class="meth-swatch" style="background:#00008B;"></span>
                  <span>Kharif, Rabi &amp; Zaid Water</span>
                </div>
                <p>Perennial reservoirs, major tanks, and riverine pools holding water year-round across all three seasons.</p>
              </div>
            </div>
          </div>

          <div>
            <h3 class="meth-section-title">Technical Specifications</h3>
            <div class="meth-specs">
              <div class="meth-spec">
                <span>Spatial Resolution</span>
                <strong>10 m &times; 10 m</strong>
              </div>
              <div class="meth-spec">
                <span>Coverage</span>
                <strong>32 Blocks &bull; 476 Villages</strong>
              </div>
              <div class="meth-spec">
                <span>Projection</span>
                <strong>WGS 84 (EPSG:4326)</strong>
              </div>
              <div class="meth-spec">
                <span>Reporting Unit</span>
                <strong>Acres (ac)</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.remove();
    });
    document.getElementById("meth-close-btn")?.addEventListener("click", () => modal.remove());
  });
}

