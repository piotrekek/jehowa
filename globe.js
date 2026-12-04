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
  const globeHint = document.getElementById("globe-hint");

  let detectedCoords = null;
  let threeInitialized = false;
  let scene, camera, renderer, earthPitchGroup, earthYawGroup;
  let earthCanvas, earthCtx, earthTexture, earthMesh, markerDot, markerRing;
  let worldCountries = [];

  const RADIUS = 1.45;
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let isDraggingGlobe = false;
  let downPt = { x: 0, y: 0 };
  let prevPt = { x: 0, y: 0 };
  let isZooming = false;
  let zoomStart = 0;
  let startRotX = 0;
  let startRotY = 0;
  let targetRotX = 0;
  let targetRotY = 0;
  let scanMsgInterval = null;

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
    camera.position.set(0, 0, 4.0);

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
        drawEarthTexture(null);
      })
      .catch(() => {});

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
      new THREE.SphereGeometry(0.03, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    markerDot.visible = false;
    earthYawGroup.add(markerDot);

    markerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.044, 0.078, 32),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide })
    );
    markerRing.visible = false;
    earthYawGroup.add(markerRing);

    const starsGeo = new THREE.BufferGeometry();
    const starsArr = new Float32Array(1200 * 3);
    for (let i = 0; i < starsArr.length; i++) {
      starsArr[i] = (Math.random() - 0.5) * 40;
    }
    starsGeo.setAttribute("position", new THREE.BufferAttribute(starsArr, 3));
    scene.add(
      new THREE.Points(
        starsGeo,
        new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.04 })
      )
    );

    scene.add(new THREE.AmbientLight(0xffffff, 0.92));
    const sun = new THREE.DirectionalLight(0x60a5fa, 1.15);
    sun.position.set(5, 4, 6);
    scene.add(sun);

    earthYawGroup.rotation.y = -0.5;
    earthPitchGroup.rotation.x = 0.25;

    renderer.domElement.addEventListener("pointerdown", (e) => {
      if (isZooming) return;
      isDraggingGlobe = true;
      downPt = { x: e.clientX, y: e.clientY };
      prevPt = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener("pointermove", (e) => {
      if (!isDraggingGlobe || isZooming) return;
      const dx = e.clientX - prevPt.x;
      const dy = e.clientY - prevPt.y;
      earthYawGroup.rotation.y += dx * 0.006;
      earthPitchGroup.rotation.x = Math.max(
        -1.3,
        Math.min(1.3, earthPitchGroup.rotation.x + dy * 0.006)
      );
      prevPt = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener("pointerup", (e) => {
      if (!isDraggingGlobe) return;
      isDraggingGlobe = false;
      const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      const isVisible =
        !globeContainer.classList.contains("hidden") &&
        !globeContainer.classList.contains("globe-hidden");
      if (dist < 7 && !isZooming && isVisible) {
        pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);
        if (raycaster.intersectObject(earthMesh).length > 0) {
          startZoomToDetectedLocation();
        }
      }
    });

    window.addEventListener("resize", () => {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    requestAnimationFrame(animateGlobe);
  }

  function startZoomToDetectedLocation() {
    if (!detectedCoords || isZooming) return;
    globeHint.style.opacity = "0";
    let msgIdx = 0;
    searchToastText.textContent = MEME_SCAN_TEXTS[0];
    searchToast.classList.add("visible");

    clearInterval(scanMsgInterval);
    scanMsgInterval = setInterval(() => {
      msgIdx = (msgIdx + 1) % MEME_SCAN_TEXTS.length;
      searchToastText.textContent = MEME_SCAN_TEXTS[msgIdx];
    }, 560);

    const { lat, lng } = detectedCoords;
    drawEarthTexture({ lat, lng });
    setGlobeTargetMarker(lat, lng);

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
  }

  function animateGlobe(now) {
    requestAnimationFrame(animateGlobe);
    if (!renderer) return;

    if (markerRing && markerRing.visible) {
      const s = 1 + Math.sin(now * 0.008) * 0.3;
      markerRing.scale.set(s, s, 1);
    }

    const isVisible =
      !globeContainer.classList.contains("hidden") &&
      !globeContainer.classList.contains("globe-hidden");

    if (!isZooming && !isDraggingGlobe && isVisible) {
      earthYawGroup.rotation.y += 0.0024;
    }

    if (isZooming) {
      const p = Math.min(1, (now - zoomStart) / 2200);
      const e = easeInOutCubic(p);
      earthYawGroup.rotation.y = startRotY + (targetRotY - startRotY) * e;
      earthPitchGroup.rotation.x = startRotX + (targetRotX - startRotX) * e;
      camera.position.z = 4.0 - 2.45 * e;

      if (p >= 1) {
        isZooming = false;
        clearInterval(scanMsgInterval);
        searchToast.classList.remove("visible");
        globeContainer.classList.add("globe-hidden");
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

  function reopenGlobe() {
    if (!detectedCoords) {
      locGate.classList.remove("gate-done");
      requestInitialLocation();
      return;
    }
    initThreeGlobe();
    camera.position.z = 4.0;
    earthPitchGroup.rotation.x = 0.25;
    earthYawGroup.rotation.y = -0.5;
    markerDot.visible = false;
    markerRing.visible = false;
    globeHint.style.opacity = "1";
    drawEarthTexture(null);
    globeContainer.classList.remove("hidden");
    globeContainer.classList.remove("globe-hidden");
  }

  locRetryBtn.addEventListener("click", requestInitialLocation);

  window.JCGlobe = {
    requestInitialLocation,
    reopenGlobe,
    getCoords: () => detectedCoords
  };

  requestInitialLocation();
})();