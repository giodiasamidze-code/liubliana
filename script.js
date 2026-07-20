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
  // --- 0. Day/Night Theme Setup & State ---
  const themeToggle = document.getElementById('theme-toggle');
  const savedTheme = localStorage.getItem('theme') || 'day';
  if (savedTheme === 'night') {
    document.body.classList.add('night-mode');
  } else {
    document.body.classList.remove('night-mode');
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      document.body.classList.toggle('night-mode');
      const isNight = document.body.classList.contains('night-mode');
      localStorage.setItem('theme', isNight ? 'night' : 'day');
      // Redraw map route so colour updates immediately
      if (typeof leafletMap !== 'undefined' && leafletMap) {
        updateItineraryMap(activeItineraryRoute);
      }
    });
  }

  // --- 1. Language Switcher Setup & State ---
  const DEFAULT_LANG = 'sl';
  let currentLang = localStorage.getItem('selectedLanguage') || DEFAULT_LANG;

  // --- 2. Ambient Background Injection (Option B) ---
  const ambientBg = document.createElement('div');
  ambientBg.className = 'ambient-bg';
  ambientBg.innerHTML = `
    <div class="blob blob-1"></div>
    <div class="blob blob-2"></div>
    <div class="blob blob-3"></div>
  `;
  document.body.prepend(ambientBg);

  // --- 3. Dynamic Bus Icon Conversion (Option B) ---
  document.querySelectorAll('svg').forEach(svg => {
    const path = svg.querySelector('path');
    if (path && path.getAttribute('d') && path.getAttribute('d').startsWith('M12 2c-4.42 0-8 .5-8 4v10')) {
      svg.classList.add('bus-svg');
      svg.innerHTML = `
        <path d="M12 2c-4.42 0-8 .5-8 4v10c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4zM19 11H5V6h14v5z" />
        <circle cx="8" cy="15.5" r="1.5" class="bus-wheel" stroke-dasharray="2 1.5" stroke="currentColor" stroke-width="0.7" fill="none" />
        <circle cx="16" cy="15.5" r="1.5" class="bus-wheel-right" stroke-dasharray="2 1.5" stroke="currentColor" stroke-width="0.7" fill="none" />
      `;
    }
  });



  // --- 5. Language Switcher Logic ---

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
    phrasebookData.forEach((row, index) => {
      const num = String(index + 1).padStart(2, '0');
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="phrase-num">${num}</td>
        <td class="phrase-sl">${row.sl}</td>
        <td class="phrase-en">${row.en}</td>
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

    // Vivid terracotta route — visible on both light and dimmed-dark tiles
    const routeLine = L.polyline(pathCoords, {
      color: '#d07052',
      weight: 5,
      opacity: 0.95,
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

  // --- 7. Three.js Hero Background (Dragon/Route Sphere) ---
  if (document.getElementById('hero-canvas-container')) {
    initHeroSphere();
  }

  function initHeroSphere() {
    const container = document.getElementById('hero-canvas-container');
    if (!container) return;

    // WebGL detection helper
    function hasWebGL() {
      try {
        const canvas = document.createElement('canvas');
        return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
      } catch (e) {
        return false;
      }
    }

    // Fallback on mobile devices (width < 768) or when WebGL is unsupported
    const isMobile = window.innerWidth < 768;
    if (!hasWebGL() || isMobile) {
      document.body.classList.add('hero-fallback-active');
      return;
    }

    // Three.js Setup
    let width = container.clientWidth;
    let height = container.clientHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 5.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Create shared star texture
    const starCanvas = document.createElement('canvas');
    starCanvas.width = 16;
    starCanvas.height = 16;
    const starCtx = starCanvas.getContext('2d');
    const grad = starCtx.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    starCtx.fillStyle = grad;
    starCtx.fillRect(0, 0, 16, 16);
    const starTexture = new THREE.CanvasTexture(starCanvas);

    // Group for rotating elements (rendered on all pages)
    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const radius = 2.0;

    // 1. Wireframe Globe (Latitude & Longitude Rings)
    const gridColor = 0xd07052; // Terracotta/Gold accent color
    const lineMaterial = new THREE.LineBasicMaterial({
      color: gridColor,
      transparent: true,
      opacity: 0.45
    });

    // Create vertical longitude rings
    const lonSegments = 16;
    for (let i = 0; i < lonSegments; i++) {
      const angle = (i * Math.PI) / lonSegments;
      const ringGeo = new THREE.BufferGeometry();
      const points = [];
      const steps = 64;
      for (let j = 0; j <= steps; j++) {
        const theta = (j / steps) * Math.PI * 2;
        const x = radius * Math.cos(theta);
        const y = radius * Math.sin(theta);
        points.push(new THREE.Vector3(x, y, 0));
      }
      ringGeo.setFromPoints(points);
      const ring = new THREE.Line(ringGeo, lineMaterial);
      ring.rotation.y = angle;
      globeGroup.add(ring);
    }

    // Create horizontal latitude rings
    const latSegments = 12;
    for (let i = 1; i < latSegments; i++) {
      const phi = (i * Math.PI) / latSegments;
      const r = radius * Math.sin(phi);
      const y = radius * Math.cos(phi);

      const ringGeo = new THREE.BufferGeometry();
      const points = [];
      const steps = 64;
      for (let j = 0; j <= steps; j++) {
        const theta = (j / steps) * Math.PI * 2;
        const x = r * Math.cos(theta);
        const z = r * Math.sin(theta);
        points.push(new THREE.Vector3(x, y, z));
      }
      ringGeo.setFromPoints(points);
      const ring = new THREE.Line(ringGeo, lineMaterial);
      globeGroup.add(ring);
    }

    // 2. Dragon Scale Texture Spherical Overlay
    const scaleCanvas = document.createElement('canvas');
    scaleCanvas.width = 512;
    scaleCanvas.height = 256;
    const ctx = scaleCanvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 256);
    ctx.strokeStyle = 'rgba(208, 112, 82, 0.22)';
    ctx.lineWidth = 1.8;

    const rows = 12;
    const cols = 24;
    const cellWidth = 512 / cols;
    const cellHeight = 256 / rows;

    for (let r = 0; r < rows + 1; r++) {
      const y = r * cellHeight;
      const offset = (r % 2) * (cellWidth / 2);
      for (let c = -1; c < cols + 1; c++) {
        const x = c * cellWidth + offset;
        ctx.beginPath();
        ctx.bezierCurveTo(x, y, x + cellWidth / 4, y + cellHeight * 0.75, x + cellWidth / 2, y + cellHeight * 0.75);
        ctx.bezierCurveTo(x + cellWidth / 2, y + cellHeight * 0.75, x + cellWidth * 0.75, y + cellHeight * 0.75, x + cellWidth, y);
        ctx.stroke();
      }
    }

    const scaleTexture = new THREE.CanvasTexture(scaleCanvas);
    scaleTexture.wrapS = THREE.RepeatWrapping;
    scaleTexture.wrapT = THREE.RepeatWrapping;

    // Material that responds to lighting to create the 3D depth and rim glow
    const sphereMat = new THREE.MeshPhongMaterial({
      map: scaleTexture,
      transparent: true,
      opacity: 0.55,
      shininess: 45,
      specular: 0xd07052,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const scaleGeo = new THREE.SphereGeometry(radius * 0.995, 36, 36);
    const scaleMesh = new THREE.Mesh(scaleGeo, sphereMat);
    globeGroup.add(scaleMesh);

    // 3. Lighting to construct the soft gold glow / rim-light on one side
    const ambientLight = new THREE.AmbientLight(0x1f3e2d, 0.6); // Muted dark green fill light
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xd07052, 2.5); // Warm gold highlight light
    dirLight.position.set(5, 3.5, 4);
    scene.add(dirLight);

    // 4. Starfield Backgrounds
    const starCount = 200;

    // A. Shared Green Twinkling Starfield
    const greenStarGeo = new THREE.BufferGeometry();
    const greenStarPositions = new Float32Array(starCount * 3);
    const greenStarColors = new Float32Array(starCount * 3);
    const greenStarPhases = new Float32Array(starCount);
    const greenStarSpeeds = new Float32Array(starCount);

    // Green star colors (#629c7e) -> RGB (0.38, 0.61, 0.49)
    const greenR = 0.38;
    const greenG = 0.61;
    const greenB = 0.49;

    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const dist = 7 + Math.random() * 10;
      greenStarPositions[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
      greenStarPositions[i * 3 + 1] = dist * Math.sin(phi) * Math.sin(theta);
      greenStarPositions[i * 3 + 2] = dist * Math.cos(phi);

      greenStarPhases[i] = Math.random() * Math.PI * 2;
      greenStarSpeeds[i] = 1.0 + Math.random() * 1.5;

      greenStarColors[i * 3] = greenR;
      greenStarColors[i * 3 + 1] = greenG;
      greenStarColors[i * 3 + 2] = greenB;
    }
    greenStarGeo.setAttribute('position', new THREE.BufferAttribute(greenStarPositions, 3));
    greenStarGeo.setAttribute('color', new THREE.BufferAttribute(greenStarColors, 3));

    const greenStarMat = new THREE.PointsMaterial({
      size: 0.15,
      map: starTexture,
      vertexColors: true, // Enable vertex colors for twinkling
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const starfieldGreen = new THREE.Points(greenStarGeo, greenStarMat);
    scene.add(starfieldGreen);

    // B. White/Gold Starfield (rendered on all pages)
    const whiteStarGeo = new THREE.BufferGeometry();
    const whiteStarPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const dist = 7 + Math.random() * 10;
      whiteStarPositions[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
      whiteStarPositions[i * 3 + 1] = dist * Math.sin(phi) * Math.sin(theta);
      whiteStarPositions[i * 3 + 2] = dist * Math.cos(phi);
    }
    whiteStarGeo.setAttribute('position', new THREE.BufferAttribute(whiteStarPositions, 3));

    const whiteStarMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.12,
      map: starTexture,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const starfieldWhite = new THREE.Points(whiteStarGeo, whiteStarMat);
    scene.add(starfieldWhite);

    // 5. Animation loop, Visibility and Reduced Motion checks
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isReducedMotion = mediaQuery.matches;
    mediaQuery.addEventListener('change', () => {
      isReducedMotion = mediaQuery.matches;
    });

    let animationFrameId = null;
    const clock = new THREE.Clock();

    function animate() {
      animationFrameId = requestAnimationFrame(animate);

      const delta = clock.getDelta();

      if (document.visibilityState === 'visible') {
        if (!isReducedMotion) {
          const time = clock.getElapsedTime();

          // Twinkle the green starfield
          const greenColorAttribute = greenStarGeo.getAttribute('color');
          for (let i = 0; i < starCount; i++) {
            const phase = greenStarPhases[i];
            const speed = greenStarSpeeds[i];
            const factor = 0.15 + 0.85 * (0.5 + 0.5 * Math.sin(time * speed + phase));
            greenColorAttribute.setXYZ(i, greenR * factor, greenG * factor, greenB * factor);
          }
          greenColorAttribute.needsUpdate = true;

          // Rotate globe
          const rotationSpeed = (Math.PI * 2) / 75;
          globeGroup.rotation.y += rotationSpeed * delta;
          globeGroup.rotation.x += (rotationSpeed * 0.15) * delta;

          // White stars drift slowly
          if (starfieldWhite) {
            starfieldWhite.rotation.y += 0.003 * delta;
          }

          // Green stars drift slowly
          starfieldGreen.rotation.y += 0.003 * delta;
        }
        renderer.render(scene, camera);
      }
    }

    clock.start();
    animate();

    // Pause animation when tab is not active
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (animationFrameId) {
          cancelAnimationFrame(animationFrameId);
          animationFrameId = null;
        }
      } else {
        if (!animationFrameId) {
          clock.getDelta(); // Reset clock delta to avoid jumps
          animate();
        }
      }
    });

    // Resize handler
    window.addEventListener('resize', () => {
      width = container.clientWidth;
      height = container.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });
  }
});

