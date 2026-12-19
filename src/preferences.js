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
    function tools(open) {
      $('toolbox').setAttribute('aria-expanded', open);
      $('dive-tools').hidden = !open;
    }
    $('toolbox').onclick = () => tools($('dive-tools').hidden);
    return { display, tools, get pro() { return enabled; } };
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
    paragraph('Juniper Breaks is a dive simulation for exploring Lake Pueblo and reviewing a dive plan. Use your training, dive computer and conditions at the lake to guide your actual dive.');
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
    paragraph('Explore the ', ['history of Pueblo Reservoir', 'https://www.usbr.gov/gp/ecao/pueblo/pueblo.html'],
      ', follow the ', ['project timeline (PDF)', 'https://www.usbr.gov/gp/aop/fa/fa24.pdf#page=7'],
      ' or see the ', ['railroad tracks near Swallows', 'https://dp.la/item/e9ff44ce1b6ec03df0860fba7ed8b939'], ' before the lake filled.');
    paragraph('Before you go, check ', ['park access and passes', 'https://cpw.state.co.us/state-parks/lake-pueblo-state-park'],
      ' and ', ['Colorado diving rules', 'https://cpw.state.co.us/activities/water-activities'],
      '. For gear and fills, visit ', ['Diventures in Colorado Springs', 'https://www.diventures.com/locations/colorado-springs/'], '.');
    paragraph('Find ', ['DAN emergency resources', 'https://dan.org/health-medicine/medical-services/emergency-assistance/'],
      ' and review the local emergency contacts in Plan.');
  }
  return { mount, metric, length, about };
})();
