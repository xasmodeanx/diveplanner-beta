// JB-183–186. Settings last for this document. One display preference,
// independent of the units on entered quantities and outgoing invitations.
const CoveSettings = (() => {
  'use strict';
  const metric = () => document.getElementById('display-units').value === 'SI';
  const length = (feet, digits = 2) =>
    (feet * (metric() ? 0.3048 : 1)).toFixed(digits) + (metric() ? ' m' : ' ft');

  // User actions call the owning controller. An explicit choice survives navigation.
  function mount($, onUnits, onPro) {
    const units = $('display-units');
    const theme = $('theme');
    const pro = $('pro');
    let chosen = false;
    let enabled = false;
    function display(system, explicit = true) {
      if (!explicit && chosen) return;
      chosen = explicit;
      units.value = system;
      units.setAttribute('aria-checked', system === 'SI');
      onUnits();
    }
    units.onclick = () => display(metric() ? 'US' : 'SI');
    theme.onclick = () => {
      const root = document.documentElement;
      const night = root.dataset.theme !== 'night';
      root.dataset.theme = night ? 'night' : 'day';
      theme.setAttribute('aria-checked', night);
    };
    pro.onclick = () => {
      enabled = !enabled;
      pro.textContent = enabled ? 'Disable Pro Mode' : 'Enable Pro Mode';
      pro.setAttribute('aria-pressed', enabled);
      onPro(enabled);
    };
    return { display, get pro() { return enabled; } };
  }

  // Only authored links. No outing or composer information belongs in About.
  function about(host, el) {
    function paragraph(...pieces) {
      const row = el('p', '', host, 'about-copy');
      for (const part of pieces) {
        if (typeof part === 'string') row.append(part);
        else Object.assign(el('a', part[0], row), {
          href: part[1], target: '_blank', rel: 'noopener noreferrer',
        });
      }
    }
    el('strong', 'Created by Jason Barnett · SSI Pro ' + Juniper.authorProId, host);
    paragraph('Jason designed this Lake Pueblo guide around his dives at Juniper Breaks. The original site credits Gemini 4 Argon as co-author. Jason used OpenAI Codex to develop the current guide and planner.');
    const warning = el('div', '', host, 'about-warning');
    el('strong', '⚠️ Educational & Simulation Disclaimer:', warning);
    warning.append(' This dive plan is for educational purposes and illustrates a typical profile that the Dive Leader will determine on site. Measurements are notional for simulation—divers must rely on their own dive computers, gauges, and compasses for actual dive planning and real-time data.');
    el('h3', 'How we mapped the cove', host);
    paragraph('We built the land and lakebed from 101,745 distinct elevation points in the Bureau of Reclamation’s ',
      ['2023 survey', 'https://data.usbr.gov/catalog/4596/item/133939'],
      '. The points are ', metric() ? '1.52 m apart near the cove and 6.1 m' : '5 feet apart near the cove and 20 feet', ' apart farther out.');
    paragraph('We traced Picnic Road and the parking bays from ',
      ['USGS aerial photos', 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer'],
      '. Local divers helped place the pickup and trailer.');
    paragraph('The starting shoreline follows the ',
      ['USGS lake level', 'https://waterdata.usgs.gov/monitoring-location/USGS-07099350/'],
      ' on November 11, 2026. The contours are ', metric() ? '3.05 m' : '10 feet', ' apart vertically.');
    el('h3', 'Lake Pueblo', host);
    paragraph('The parking stops, forked tree and rock shelves follow photos and video taken from land and water on December 20, 2026. The dark split reflects a diver’s view from the surface. Its alignment with the pickup is approximate. The submerged rock pattern is an illustration.');
    paragraph('Choose Dec 20 in View options to try the provisional USGS level from that afternoon. Reset level restores the November example. Changing the level moves the waterline and leaves your plan alone.');
    paragraph('Turn off Illustrated shelves in Map layers to see the slope and its contours underneath. Measure hides the shelves while you pick points. Water depth is the difference between the surface and the lakebed. The map shows the modeled divers’ depth and the seasonal water temperature at that depth.');
    el('h3', 'Dive physics', host);
    paragraph('The calculator combines local air pressure with the weight of freshwater above the diver. It follows the depth and time of each leg, then uses breathing rate and cylinder capacity to estimate how much gas remains.');
    paragraph('Bühlmann ZH-L16C tracks nitrogen in 16 tissue compartments. To estimate the no-decompression limit (NDL), the calculator tests how much longer a diver could stay at depth and still ascend directly.');
    paragraph('Pro checks a single dive starting at air equilibrium, with 0.85 bar surface pressure, an 85% high gradient factor and a direct ascent at ', metric() ? '10 m/min.' : 'about 33 ft/min.');
    el('h3', 'Checking the calculator', host);
    paragraph('Jason’s Shearwater archive held 141,140 samples from 191 dives. We replayed selected depth histories using the recorded gas and surface pressure, aligning readings by elapsed time. That gave us 7,589 comparison points across 31 dives.');
    paragraph('Juniper and ', ['DecoTengu', 'https://wrobell.dcmod.org/decotengu/'], ' agreed on the whole minutes of NDL at all 7,589 points under the same assumptions. Against the logged Shearwater readings, Juniper matched 362 points exactly and averaged 2.9 minutes higher.');
    paragraph('We also checked nine separate test cases with known inputs, including a zero-minute limit.');
    el('h3', 'Software and license', host);
    paragraph('The ', ['Juniper Breaks source code', 'https://github.com/xasmodeanx/diveplanner'], ' is available under the ', ['GNU General Public License v3', 'https://github.com/xasmodeanx/diveplanner/blob/main/LICENSE'], '.');
    paragraph('Three.js and OrbitControls draw and move through the cove. Lucide supplies icons. QR Code Generator creates the MySSI codes and jsQR reads photos on your device.');
  }
  return { mount, metric, length, about };
})();
