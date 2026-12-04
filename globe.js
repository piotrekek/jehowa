(function () {
  const MEME_SCAN_TEXTS = [
    "Szukanie jehowy w okolicy...",
    "Kalibracja radaru na stojaki...",
    "Namierzanie w promieniu 200 m...",
    "Ładowanie mapy rewiru..."
  ];

  const locGate = document.getElementById("loc-gate");
  const locLoadingCard = document.getElementById("loc-gate-loading");
  const locDeniedCard = document.getElementById("loc-gate-denied");
  const locRetryBtn = document.getElementById("loc-retry-btn");

  const globeContainer = document.getElementById("globe-container");
  const searchToast = document.getElementById("search-toast");
  const searchToastText = document.getElementById("search-toast-text");

  const RADIUS = 1.45;
  let detectedCoords = null;
  let threeInitialized = false;
  let scene, camera, renderer, earthPitchGroup, earthYawGroup;
  let earthCanvas, earthCtx, earthTexture, earthMesh, markerDot, markerRing;
  let worldCountries = [];
  let countriesLoaded = false;

  let isZooming = false;
  let introFinished = false;
  let animFrameId = null;
  let zoomStart = 0;
  let startZ = 4.6;
  let targetZ = 1.75;
  let startRotX = 0;
  let startRotY = 0;
  let targetRotX = 0;
  let targetRotY = 0;
  let scanMsgInterval = null;

  function getResponsiveCameraZ() {
    const w = window.innerWidth || 390;
    const h = window.innerHeight || 844;
    const aspect = w / h;
    if (aspect < 1) {
      return Math.min(13.2, Math.max(6.2, RADIUS / (0.62 * 0.4142 * aspect)));
    }
    return 4.6;
  }

  function getResponsiveZoomEndZ() {
    const w = window.innerWidth || 390;
    const h = window.innerHeight || 844;
    return w / h < 1 ? 2.35 : 1.7;
  }

  function lonLatToXY(lon, lat) {
    return [
      ((lon + 180) / 360) * earthCanvas.width,
      ((90 - lat) / 180) * earthCanvas.height
    ];
  }

  function pointInRing(lon, lat, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0];
      const yi = ring[i][1];
      const xj = ring[j][0];
      const yj = ring[j][1];
      const hit =
        (yi > lat) !== (yj > lat) &&
        lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-9) + xi;
      if (hit) inside = !inside;
    }
    return inside;
  }

  function pointInFeature(lon, lat, feature) {
    const g = feature.geometry;
    if (!g) return false;
    if (g.type === "Polygon") return pointInRing(lon, lat, g.coordinates[0]);
    if (g.type === "MultiPolygon") {
      return g.coordinates.some((p) => pointInRing(lon, lat, p[0]));
    }
    return false;
  }

  function drawEarthTexture(highlight) {
    if (!earthCtx) return;
    const w = earthCanvas.width;
    const h = earthCanvas.height;

    const grad = earthCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#01040c");
    grad.addColorStop(0.5, "#06142c");
    grad.addColorStop(1, "#01040c");
    earthCtx.fillStyle = grad;
    earthCtx.fillRect(0, 0, w, h);

    earthCtx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    earthCtx.lineWidth = 1;
    for (let lon = -180; lon <= 180; lon += 15) {
      const [x] = lonLatToXY(lon, 0);
      earthCtx.beginPath();
      earthCtx.moveTo(x, 0);
      earthCtx.lineTo(x, h);
      earthCtx.stroke();
    }
    for (let lat = -75; lat <= 75; lat += 15) {
      const [, y] = lonLatToXY(0, lat);
      earthCtx.beginPath();
      earthCtx.moveTo(0, y);
      earthCtx.lineTo(w, y);
      earthCtx.stroke();
    }

    worldCountries.forEach((f) => {
      const active =
        highlight && pointInFeature(highlight.lng, highlight.lat, f);
      earthCtx.fillStyle = active ? "#3b82f6" : "#1ea866";
      earthCtx.strokeStyle = active ? "#ffffff" : "#072617";
      earthCtx.lineWidth = active ? 2.4 : 1.0;

      const drawRing = (ring) => {
        earthCtx.beginPath();
        for (let i = 0; i < ring.length; i++) {
          const [x, y] = lonLatToXY(ring[i][0], ring[i][1]);
          if (i === 0) {
            earthCtx.moveTo(x, y);
          } else {
            const [px] = lonLatToXY(ring[i - 1][0], ring[i - 1][1]);
            if (Math.abs(x - px) > w * 0.5) earthCtx.moveTo(x, y);
            else earthCtx.lineTo(x, y);
          }
        }
        earthCtx.closePath();
        earthCtx.fill();
        earthCtx.stroke();
      };

      const g = f.geometry;
      if (!g) return;
      if (g.type === "Polygon") g.coordinates.forEach(drawRing);
      else if (g.type === "MultiPolygon") {
        g.coordinates.forEach((p) => p.forEach(drawRing));
      }
    });

    earthTexture.needsUpdate = true;
  }

  function latLonToVec3(lat, lon, r) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    return new THREE.Vector3(
      -(r * Math.sin(phi) * Math.cos(theta)),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }

  function setGlobeTargetMarker(lat, lon) {
    const pos = latLonToVec3(lat, lon, RADIUS + 0.016);
    markerDot.position.copy(pos);
    markerRing.position.copy(pos);
    markerRing.lookAt(pos.clone().multiplyScalar(2));
    markerDot.visible = true;
    markerRing.visible = true;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function initThreeGlobe() {
    if (threeInitialized) return;
    threeInitialized = true;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    startZ = getResponsiveCameraZ();
    targetZ = getResponsiveZoomEndZ();
    camera.position.set(0, 0, startZ);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    globeContainer.appendChild(renderer.domElement);

    earthPitchGroup = new THREE.Group();
    earthYawGroup = new THREE.Group();
    earthPitchGroup.add(earthYawGroup);
    scene.add(earthPitchGroup);

    earthCanvas = document.createElement("canvas");
    earthCanvas.width = 2048;
    earthCanvas.height = 1024;
    earthCtx = earthCanvas.getContext("2d");
    earthTexture = new THREE.CanvasTexture(earthCanvas);

    drawEarthTexture(null);

    fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json")
      .then((r) => r.json())
      .then((topo) => {
        worldCountries = topojson.feature(
          topo,
          topo.objects.countries
        ).features;
        countriesLoaded = true;
        drawEarthTexture(isZooming ? detectedCoords : null);
      })
      .catch(() => {
        countriesLoaded = true;
      });

    earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS, 64, 64),
      new THREE.MeshPhongMaterial({
        map: earthTexture,
        specular: new THREE.Color("#1e3a8a"),
        shininess: 14
      })
    );
    earthYawGroup.add(earthMesh);

    earthYawGroup.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(RADIUS * 1.03, 64, 64),
        new THREE.MeshBasicMaterial({
          color: 0x3b82f6,
          transparent: true,
          opacity: 0.14,
          side: THREE.BackSide
        })
      )
    );

    markerDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    markerDot.visible = false;
    earthYawGroup.add(markerDot);

    markerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.046, 0.082, 32),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide })
    );
    markerRing.visible = false;
    earthYawGroup.add(markerRing);

    const starsGeo = new THREE.BufferGeometry();
    const starsArr = new Float32Array(1200 * 3);
    for (let i = 0; i < starsArr.length; i++) {
      starsArr[i] = (Math.random() - 0.5) * 56;
    }
    starsGeo.setAttribute("position", new THREE.BufferAttribute(starsArr, 3));
    scene.add(
      new THREE.Points(
        starsGeo,
        new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.045 })
      )
    );

    scene.add(new THREE.AmbientLight(0xffffff, 0.92));
    const sun = new THREE.DirectionalLight(0x60a5fa, 1.15);
    sun.position.set(5, 4, 6);
    scene.add(sun);

    earthYawGroup.rotation.y = -0.65;
    earthPitchGroup.rotation.x = 0.22;

    window.addEventListener("resize", () => {
      if (!renderer || !camera || introFinished) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (!isZooming) {
        startZ = getResponsiveCameraZ();
        targetZ = getResponsiveZoomEndZ();
        camera.position.z = startZ;
      }
    });

    animFrameId = requestAnimationFrame(animateGlobe);
  }

  function startIntroSequence() {
    if (!detectedCoords || isZooming || introFinished) return;

    let msgIdx = 0;
    searchToastText.textContent = MEME_SCAN_TEXTS[0];
    searchToast.classList.add("visible");

    clearInterval(scanMsgInterval);
    scanMsgInterval = setInterval(() => {
      msgIdx = (msgIdx + 1) % MEME_SCAN_TEXTS.length;
      searchToastText.textContent = MEME_SCAN_TEXTS[msgIdx];
    }, 620);

    const launchZoom = () => {
      if (isZooming || introFinished) return;
      const { lat, lng } = detectedCoords;
      drawEarthTexture({ lat, lng });
      setGlobeTargetMarker(lat, lng);

      startZ = camera.position.z;
      targetZ = getResponsiveZoomEndZ();
      earthYawGroup.rotation.y = earthYawGroup.rotation.y % (Math.PI * 2);
      startRotY = earthYawGroup.rotation.y;
      startRotX = earthPitchGroup.rotation.x;

      targetRotY = -(lng + 90) * (Math.PI / 180);
      targetRotX = lat * (Math.PI / 180);
      let diffY = targetRotY - startRotY;
      while (diffY > Math.PI) diffY -= Math.PI * 2;
      while (diffY < -Math.PI) diffY += Math.PI * 2;
      targetRotY = startRotY + diffY;

      isZooming = true;
      zoomStart = performance.now();
    };

    const waitStart = performance.now();
    function waitAndGo() {
      if (countriesLoaded || performance.now() - waitStart > 1100) {
        setTimeout(launchZoom, 450);
      } else {
        setTimeout(waitAndGo, 100);
      }
    }
    waitAndGo();
  }

  function animateGlobe(now) {
    if (introFinished) return;
    animFrameId = requestAnimationFrame(animateGlobe);
    if (!renderer) return;

    if (markerRing && markerRing.visible) {
      const s = 1 + Math.sin(now * 0.008) * 0.3;
      markerRing.scale.set(s, s, 1);
    }

    if (!isZooming) {
      earthYawGroup.rotation.y += 0.0065;
    } else {
      const p = Math.min(1, (now - zoomStart) / 2200);
      const e = easeInOutCubic(p);
      earthYawGroup.rotation.y = startRotY + (targetRotY - startRotY) * e;
      earthPitchGroup.rotation.x = startRotX + (targetRotX - startRotX) * e;
      camera.position.z = startZ - (startZ - targetZ) * e;

      if (p >= 1) {
        isZooming = false;
        introFinished = true;
        clearInterval(scanMsgInterval);
        searchToast.classList.remove("visible");
        globeContainer.classList.add("globe-hidden");
        if (animFrameId) cancelAnimationFrame(animFrameId);
        window.dispatchEvent(
          new CustomEvent("jc:globe-complete", { detail: detectedCoords })
        );
      }
    }

    renderer.render(scene, camera);
  }

  function showDeniedGate() {
    locLoadingCard.classList.add("hidden");
    locDeniedCard.classList.remove("hidden");
  }

  function requestInitialLocation() {
    locDeniedCard.classList.add("hidden");
    locLoadingCard.classList.remove("hidden");

    if (!("geolocation" in navigator)) {
      showDeniedGate();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        detectedCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        };
        window.JCDetectedLocation = detectedCoords;

        initThreeGlobe();
        globeContainer.classList.remove("hidden");
        globeContainer.classList.remove("globe-hidden");
        locGate.classList.add("gate-done");

        window.dispatchEvent(
          new CustomEvent("jc:location-ready", { detail: detectedCoords })
        );

        startIntroSequence();
      },
      () => {
        showDeniedGate();
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  }

  locRetryBtn.addEventListener("click", requestInitialLocation);

  window.JCGlobe = {
    requestInitialLocation,
    getCoords: () => detectedCoords
  };

  requestInitialLocation();
})();