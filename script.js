// script.js - Core logic for language switching, mobile navigation, scroll reveal, and maps

// Combine separate language translations into a unified lookup object in memory
const translations = {
  sl: typeof translationsSl !== 'undefined' ? translationsSl : {},
  en: typeof translationsEn !== 'undefined' ? translationsEn : {},
  ka: typeof translationsKa !== 'undefined' ? translationsKa : {}
};

// Reconstruct phrasebookData in memory from parallel arrays in language files
const phrasebookData = (typeof phrasebookSl !== 'undefined') ? phrasebookSl.map((slVal, index) => ({
  sl: slVal,
  en: typeof phrasebookEn !== 'undefined' ? phrasebookEn[index] : '',
  ka: typeof phrasebookKa !== 'undefined' ? phrasebookKa[index] : '',
  pron: typeof phrasebookPron !== 'undefined' ? phrasebookPron[index] : ''
})) : [];

document.addEventListener('DOMContentLoaded', () => {
  // --- 1. Language Switcher Logic ---
  const DEFAULT_LANG = 'sl';
  let currentLang = localStorage.getItem('selectedLanguage') || DEFAULT_LANG;

  // Function to apply translation strings to the DOM
  function setLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('selectedLanguage', lang);

    // Update elements with data-t attribute
    document.querySelectorAll('[data-t]').forEach(el => {
      const key = el.getAttribute('data-t');
      if (translations[lang] && translations[lang][key] !== undefined) {
        if (el.hasAttribute('data-t-html')) {
          el.innerHTML = translations[lang][key];
        } else {
          el.textContent = translations[lang][key];
        }
      }
    });

    // Update elements with data-t-alt attribute (for image alt text)
    document.querySelectorAll('[data-t-alt]').forEach(el => {
      const key = el.getAttribute('data-t-alt');
      if (translations[lang] && translations[lang][key] !== undefined) {
        el.setAttribute('alt', translations[lang][key]);
      }
    });

    // Update document title if page key exists on body
    const pageKey = document.body.getAttribute('data-page');
    if (pageKey && translations[lang] && translations[lang][`title_${pageKey}`]) {
      document.title = translations[lang][`title_${pageKey}`];
    }

    // Set html lang attribute
    document.documentElement.lang = lang;

    // Toggle active state of language switcher buttons
    document.querySelectorAll('.lang-btn').forEach(btn => {
      if (btn.getAttribute('data-lang') === lang) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Render phrasebook if on the practical page
    if (document.getElementById('phrasebook-table-body')) {
      renderPhrasebookTable();
    }

    // Redraw map with updated language popups if map exists
    if (typeof leafletMap !== 'undefined' && leafletMap) {
      updateItineraryMap(activeItineraryRoute);
    }
  }

  // Bind event listeners to language selector buttons
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang');
      setLanguage(lang);
    });
  });

  // --- 2. Mobile Menu Navigation Toggler ---
  const menuToggle = document.querySelector('.menu-toggle');
  const navMenu = document.querySelector('nav');

  if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      navMenu.classList.toggle('open');
      menuToggle.textContent = navMenu.classList.contains('open') ? '✕' : '☰';
    });

    // Close menu when clicking outside of it
    document.addEventListener('click', (e) => {
      if (!navMenu.contains(e.target) && !menuToggle.contains(e.target)) {
        navMenu.classList.remove('open');
        menuToggle.textContent = '☰';
      }
    });

    // Close menu when clicking a link
    navMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('open');
        menuToggle.textContent = '☰';
      });
    });
  }

  // --- 3. Scroll Reveal Animation Logic ---
  const revealElements = document.querySelectorAll('.reveal');
  
  if ('IntersectionObserver' in window && revealElements.length > 0) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
          // Once animated, we don't need to observe it anymore
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -50px 0px' // Trigger slightly before element is fully in view
    });

    revealElements.forEach(el => revealObserver.observe(el));
  } else {
    // Fallback if IntersectionObserver is not supported: show all immediately
    revealElements.forEach(el => el.classList.add('active'));
  }

  // --- 4. Phrasebook Generator (for practical.html) ---
  function renderPhrasebookTable() {
    const tbody = document.getElementById('phrasebook-table-body');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    phrasebookData.forEach(row => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="phrase-sl">${row.sl}</td>
        <td>${row.en}</td>
        <td class="phrase-ka">${row.ka}</td>
        <td class="phrase-pron">${row.pron}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // --- 5. Real Map for Itineraries (Leaflet.js & OpenStreetMap) ---
  let activeItineraryRoute = '1';
  let leafletMap = null;
  let markersLayer = null;
  let polylineLayer = null;

  const landmarkCoords = {
    lm_preseren: { coords: [46.0514, 14.5060], key: "lm_preseren_name" },
    lm_triple: { coords: [46.0511, 14.5062], key: "lm_triple_name" },
    lm_franciscan: { coords: [46.0517, 14.5061], key: "lm_franciscan_name" },
    lm_dragon: { coords: [46.0520, 14.5102], key: "lm_dragon_name" },
    lm_castle: { coords: [46.0493, 14.5083], key: "lm_castle_name" },
    lm_old_town: { coords: [46.0503, 14.5073], key: "lm_old_town_name" },
    lm_market: { coords: [46.0510, 14.5085], key: "lm_market_name_sub" },
    lm_cathedral: { coords: [46.0508, 14.5079], key: "lm_cathedral_name" },
    lm_tivoli: { coords: [46.0537, 14.4980], key: "lm_tivoli_name" },
    lm_metelkova: { coords: [46.0567, 14.5173], key: "lm_metelkova_name" },
    lm_congress: { coords: [46.0502, 14.5041], key: "lm_congress_name" },
    lm_republic: { coords: [46.0507, 14.5015], key: "lm_republic_name" },
    lm_national_gallery: { coords: [46.0531, 14.5005], key: "lm_national_gallery_name" },
    lm_city_museum: { coords: [46.0475, 14.5042], key: "lm_city_museum_name" },
    lm_skyscraper: { coords: [46.0528, 14.5039], key: "lm_skyscraper_name" },
    lm_river: { coords: [46.0487, 14.5056], key: "lm_river_name" },
    lm_upper_square: { coords: [46.0478, 14.5077], key: "lm_upper_square_name" },
    lm_emona: { coords: [46.0449, 14.4988], key: "lm_emona_name" }
  };

  const routes = {
    '1': ['lm_preseren', 'lm_triple', 'lm_old_town', 'lm_cathedral', 'lm_market', 'lm_dragon'],
    '2': ['lm_preseren', 'lm_triple', 'lm_old_town', 'lm_cathedral', 'lm_market', 'lm_dragon', 'lm_castle', 'lm_upper_square', 'lm_river', 'lm_congress', 'lm_skyscraper'],
    '3': ['lm_preseren', 'lm_triple', 'lm_old_town', 'lm_cathedral', 'lm_market', 'lm_dragon', 'lm_castle', 'lm_metelkova', 'lm_congress', 'lm_national_gallery', 'lm_tivoli', 'lm_emona']
  };

  function initItineraryMap() {
    const mapDiv = document.getElementById('map');
    if (!mapDiv) return;

    if (typeof L === 'undefined') {
      console.warn('Leaflet.js is not loaded.');
      return;
    }

    leafletMap = L.map('map', {
      center: [46.0514, 14.5060],
      zoom: 15,
      zoomControl: true,
      scrollWheelZoom: false
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(leafletMap);

    markersLayer = L.layerGroup().addTo(leafletMap);
    polylineLayer = L.layerGroup().addTo(leafletMap);
  }

  function updateItineraryMap(routeId) {
    if (!leafletMap) return;

    markersLayer.clearLayers();
    polylineLayer.clearLayers();

    const stopKeys = routes[routeId];
    if (!stopKeys) return;

    const pathCoords = [];
    const customIcon = L.divIcon({
      className: 'custom-map-marker',
      html: '<div class="marker-pin"></div>',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
      popupAnchor: [0, -12]
    });

    stopKeys.forEach((key, index) => {
      const item = landmarkCoords[key];
      if (!item) return;

      pathCoords.push(item.coords);

      const stopName = translations[currentLang] && translations[currentLang][item.key]
        ? translations[currentLang][item.key]
        : key;

      const displayLabel = `${index + 1}. ${stopName}`;

      L.marker(item.coords, { icon: customIcon })
        .bindPopup(`<strong>${displayLabel}</strong>`, { closeButton: false })
        .addTo(markersLayer);
    });

    const routeLine = L.polyline(pathCoords, {
      color: '#d07052',
      weight: 4,
      opacity: 0.85,
      dashArray: '8, 6'
    }).addTo(polylineLayer);

    if (pathCoords.length > 0) {
      leafletMap.fitBounds(routeLine.getBounds(), { padding: [40, 40] });
    }
  }

  const itBtns = document.querySelectorAll('.it-select-btn');
  const itDetails = document.querySelectorAll('.itinerary-details-card');

  if (itBtns.length > 0) {
    function showItinerary(routeId) {
      activeItineraryRoute = routeId;

      itBtns.forEach(btn => {
        if (btn.getAttribute('data-route') === routeId) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      itDetails.forEach(card => {
        if (card.getAttribute('id') === `details-route-${routeId}`) {
          card.style.display = 'block';
          setTimeout(() => card.classList.add('active'), 10);
        } else {
          card.style.display = 'none';
          card.classList.remove('active');
        }
      });

      updateItineraryMap(routeId);
    }

    itBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const routeId = btn.getAttribute('data-route');
        showItinerary(routeId);
      });
    });

    initItineraryMap();
    showItinerary('1');
  }

  // --- 6. Initialize App Language ---
  setLanguage(currentLang);
});
