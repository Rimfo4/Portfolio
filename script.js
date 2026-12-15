const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const threeModulePromise = import("https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js").catch((error) => {
  console.warn("Three.js could not be loaded; using the CSS tunnel fallback.", error);
  return null;
});
const intro = document.querySelector("#intro-screen");
const introButton = document.querySelector("#intro-button");
const tunnelField = document.querySelector("#tunnel-field");
const tunnelMesh = document.querySelector("#tunnel-mesh");
const tunnelStreaks = document.querySelector("#tunnel-streaks");
const svgNamespace = "http://www.w3.org/2000/svg";
const portalCenter = { x: 610, y: 330 };

for (let index = 0; index < 20; index += 1) {
  const ring = document.createElementNS(svgNamespace, "ellipse");
  ring.setAttribute("cx", portalCenter.x);
  ring.setAttribute("cy", portalCenter.y);
  ring.setAttribute("rx", 34 + index * 47);
  ring.setAttribute("ry", 25 + index * 35);
  ring.setAttribute("fill", "none");
  ring.setAttribute("stroke", index % 4 === 0 ? "#60c9ff" : "#4778ff");
  ring.setAttribute("stroke-width", index < 4 ? "1.5" : "1");
  ring.setAttribute("stroke-opacity", `${0.2 + index * 0.014}`);
  tunnelMesh.append(ring);
}

for (let index = 0; index < 36; index += 1) {
  const angle = (index / 36) * Math.PI * 2;
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  const horizontalDistance = Math.abs(directionX) < 1e-6
    ? Number.POSITIVE_INFINITY
    : directionX > 0
      ? (1000 - portalCenter.x) / directionX
      : -portalCenter.x / directionX;
  const verticalDistance = Math.abs(directionY) < 1e-6
    ? Number.POSITIVE_INFINITY
    : directionY > 0
      ? (700 - portalCenter.y) / directionY
      : -portalCenter.y / directionY;
  const borderDistance = Math.min(
    horizontalDistance,
    verticalDistance,
  );
  const startX = portalCenter.x + directionX * 42;
  const startY = portalCenter.y + directionY * 31;
  const endX = portalCenter.x + directionX * borderDistance;
  const endY = portalCenter.y + directionY * borderDistance;
  const bend = Math.sin(angle * 3) * 34;
  const controlX = portalCenter.x + directionX * borderDistance * 0.55 - directionY * bend;
  const controlY = portalCenter.y + directionY * borderDistance * 0.55 + directionX * bend;
  const line = document.createElementNS(svgNamespace, "path");
  line.setAttribute("d", `M ${startX} ${startY} Q ${controlX} ${controlY} ${endX} ${endY}`);
  line.setAttribute("fill", "none");
  line.setAttribute("stroke", index % 3 === 0 ? "#6bdcff" : "#438bff");
  line.setAttribute("stroke-width", index % 3 === 0 ? "1.3" : "0.9");
  line.setAttribute("stroke-opacity", "0.58");
  tunnelMesh.append(line);
}

for (let index = 0; index < 15; index += 1) {
  const ring = document.createElement("span");
  ring.className = "tunnel-ring";
  ring.style.setProperty("--ring-depth", `${-index * 145}px`);
  ring.style.setProperty("--ring-tilt", `${(index % 2 ? 1 : -1) * (index * 1.7)}deg`);
  tunnelField.append(ring);
}

for (let index = 0; index < 56; index += 1) {
  const streak = document.createElement("span");
  streak.className = "tunnel-streak";
  streak.style.setProperty("--streak-length", `${35 + Math.random() * 65}vw`);
  streak.style.setProperty("--streak-width", `${Math.random() > 0.82 ? 1.5 : 0.75}px`);
  streak.style.setProperty("--streak-angle", `${Math.random() * 360}deg`);
  streak.style.animationDelay = `${Math.random() * 0.25}s`;
  tunnelStreaks.append(streak);
}

introButton.addEventListener("click", async () => {
  intro.classList.add("is-traveling");
  introButton.disabled = true;

  const duration = reducedMotion ? 250 : 1550;
  const startedAt = performance.now();
  const THREE = await threeModulePromise;

  if (THREE) {
    try {
      await runTunnel(THREE, duration);
    } catch (error) {
      console.warn("WebGL tunnel could not start; using the CSS tunnel fallback.", error);
      intro.classList.remove("has-3d-tunnel");
      await waitFor(Math.max(0, duration - (performance.now() - startedAt)));
    }
  } else {
    await waitFor(Math.max(0, duration - (performance.now() - startedAt)));
  }

  intro.classList.add("is-flash");
  await waitFor(110);
  intro.classList.remove("is-flash");
  intro.classList.add("is-blackout");
  await waitFor(2000);

  intro.classList.add("is-complete", "is-revealing");
  document.body.classList.remove("pre-intro");
  document.body.classList.add("portfolio-revealing");
  document.querySelector(".site-header").removeAttribute("inert");
  document.querySelector("main").removeAttribute("inert");
  document.querySelector("#top h1").focus({ preventScroll: true });
  await waitFor(1450);
  intro.remove();
  document.body.classList.remove("portfolio-revealing");
  initializeScene();
});

function waitFor(duration) {
  return new Promise((resolve) => window.setTimeout(resolve, duration));
}

function runTunnel(THREE, duration) {
  const canvas = document.querySelector("#tunnel-scene");
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor("#02040c", 1);

  const scene = new THREE.Scene();
  const nightColor = new THREE.Color("#02040c");
  const impactColor = new THREE.Color("#f4f4ff");
  scene.background = nightColor.clone();
  scene.fog = new THREE.FogExp2("#02040c", 0.005);
  const camera = new THREE.PerspectiveCamera(74, 1, 0.1, 320);
  scene.add(camera);

  const radialSegments = 36;
  const depthSegments = 52;
  const nearZ = 8;
  const depthStep = 5;
  const tunnelRadius = (step, angle) => {
    const depth = step / depthSegments;
    return 5 - depth * 1.5 + Math.sin(angle * 5 + step * 0.13) * 0.1;
  };
  const ringVertices = [];
  const longitudinalVertices = [];

  for (let step = 0; step <= depthSegments; step += 1) {
    const z = nearZ - step * depthStep;
    for (let segment = 0; segment < radialSegments; segment += 1) {
      const angleA = (segment / radialSegments) * Math.PI * 2;
      const angleB = ((segment + 1) / radialSegments) * Math.PI * 2;
      const radiusA = tunnelRadius(step, angleA);
      const radiusB = tunnelRadius(step, angleB);
      ringVertices.push(
        Math.cos(angleA) * radiusA, Math.sin(angleA) * radiusA, z,
        Math.cos(angleB) * radiusB, Math.sin(angleB) * radiusB, z,
      );

      if (step < depthSegments) {
        const twistedAngle = angleA + step * 0.006;
        const nextAngle = twistedAngle + 0.006;
        const nextZ = nearZ - (step + 1) * depthStep;
        longitudinalVertices.push(
          Math.cos(twistedAngle) * radiusA, Math.sin(twistedAngle) * radiusA, z,
          Math.cos(nextAngle) * tunnelRadius(step + 1, nextAngle),
          Math.sin(nextAngle) * tunnelRadius(step + 1, nextAngle),
          nextZ,
        );
      }
    }
  }

  function createGridLines(vertices, color, opacity) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    const material = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const lines = new THREE.LineSegments(geometry, material);
    scene.add(lines);
    return lines;
  }

  createGridLines(ringVertices, "#397bff", 0.66);
  createGridLines(longitudinalVertices, "#53d5ff", 0.7);

  const particleCount = 240;
  const particlePositions = new Float32Array(particleCount * 3);
  for (let index = 0; index < particleCount; index += 1) {
    const step = Math.random() * depthSegments;
    const angle = Math.random() * Math.PI * 2;
    const radius = tunnelRadius(step, angle) * (0.55 + Math.random() * 0.4);
    particlePositions[index * 3] = Math.cos(angle) * radius;
    particlePositions[index * 3 + 1] = Math.sin(angle) * radius;
    particlePositions[index * 3 + 2] = nearZ - step * depthStep;
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: "#b9d8ff",
    size: 0.035,
    transparent: true,
    opacity: 0.74,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  scene.add(new THREE.Points(particleGeometry, particleMaterial));

  const portalMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float distanceFromCenter = length(vUv - 0.5) * 2.0;
        float core = 1.0 - smoothstep(0.0, 0.34, distanceFromCenter);
        float halo = exp(-distanceFromCenter * 5.0) * (1.0 - smoothstep(0.35, 1.0, distanceFromCenter));
        vec3 blue = vec3(0.22, 0.35, 1.0);
        vec3 white = vec3(0.96, 0.97, 1.0);
        vec3 color = mix(blue, white, core);
        float alpha = clamp(core + halo * 0.76, 0.0, 1.0);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), portalMaterial);
  portal.position.z = -252;
  scene.add(portal);

  const portalRim = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.035, 6, 72),
    new THREE.MeshBasicMaterial({
      color: "#7ddfff",
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  portalRim.position.z = -251.8;
  scene.add(portalRim);

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });
  intro.classList.add("has-3d-tunnel");

  return new Promise((resolve) => {
    const startTime = performance.now();
    let frameId;
    const renderFrame = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const easedProgress = progress * progress;
      const impact = THREE.MathUtils.smoothstep(progress, 0.86, 1);
      scene.background.copy(nightColor).lerp(impactColor, impact);
      scene.fog.color.copy(scene.background);
      camera.position.set(
        Math.sin(progress * Math.PI * 4) * 0.12,
        Math.cos(progress * Math.PI * 3) * 0.08,
        -246 * easedProgress,
      );
      camera.rotation.z = Math.sin(progress * Math.PI * 3) * 0.012;
      renderer.render(scene, camera);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(renderFrame);
        return;
      }

      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      resolve();
    };

    frameId = window.requestAnimationFrame(renderFrame);
  });
}

const labels = [
  "A NEW PERSPECTIVE",
  "MAKE IT MEANINGFUL",
  "BUILT WITH INTENTION",
  "SELECTED WORK",
  "THOUGHTFUL BY DESIGN",
  "WHAT'S NEXT",
];
const palette = ["#9b8cff", "#8ce8d1", "#9b8cff", "#e7a9ff", "#8ce8d1", "#a99aff"];

async function initializeScene() {
  const THREE = await threeModulePromise;
  if (!THREE) {
    document.querySelector("#scene").classList.add("scene-unavailable");
    return;
  }

  const canvas = document.querySelector("#scene");
  const sections = [...document.querySelectorAll("[data-scene]")];
  const progressBar = document.querySelector(".scroll-progress span");
  const sceneIndex = document.querySelector(".caption-index");
  const sceneName = document.querySelector(".caption-name");
  const geometries = [
    new THREE.IcosahedronGeometry(1.05, 2),
    new THREE.TorusKnotGeometry(0.73, 0.22, 120, 12),
    new THREE.OctahedronGeometry(1.12, 1),
    new THREE.DodecahedronGeometry(1.05, 1),
    new THREE.TorusKnotGeometry(0.72, 0.19, 140, 10),
    new THREE.IcosahedronGeometry(1.05, 1),
  ];

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
} catch (error) {
  console.warn("WebGL is unavailable; showing the portfolio without the 3D background.", error);
  canvas.classList.add("scene-unavailable");
}

if (renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 7.2);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const world = new THREE.Group();
  scene.add(world);

  const coreMaterial = new THREE.MeshStandardMaterial({
    color: palette[0],
    emissive: palette[0],
    emissiveIntensity: 0.16,
    metalness: 0.48,
    roughness: 0.24,
    transparent: true,
    opacity: 0.86,
  });
  const core = new THREE.Mesh(geometries[0], coreMaterial);
  world.add(core);

  const wireMaterial = new THREE.MeshBasicMaterial({
    color: "#e9e4ff",
    wireframe: true,
    transparent: true,
    opacity: 0.38,
  });
  const wire = new THREE.Mesh(geometries[0], wireMaterial);
  wire.scale.setScalar(1.012);
  world.add(wire);

  const haloMaterial = new THREE.MeshBasicMaterial({
    color: palette[0],
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.3, 32, 32), haloMaterial);
  halo.scale.setScalar(1.28);
  world.add(halo);

  const orbitMaterial = new THREE.MeshBasicMaterial({
    color: "#c5bdff",
    transparent: true,
    opacity: 0.48,
  });
  const orbitA = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.006, 6, 160), orbitMaterial);
  orbitA.rotation.set(1.12, 0.2, -0.3);
  world.add(orbitA);
  const orbitB = new THREE.Mesh(
    new THREE.TorusGeometry(2.08, 0.003, 5, 160),
    new THREE.MeshBasicMaterial({ color: "#8ce8d1", transparent: true, opacity: 0.25 }),
  );
  orbitB.rotation.set(0.32, 1.03, 0.65);
  world.add(orbitB);

  scene.add(new THREE.AmbientLight("#aaa5cb", 1.2));
  const keyLight = new THREE.PointLight("#b5a7ff", 25, 12);
  keyLight.position.set(2.3, 2.1, 3.8);
  scene.add(keyLight);
  const fillLight = new THREE.PointLight("#75e8d1", 16, 10);
  fillLight.position.set(-2.8, -1.5, 2.5);
  scene.add(fillLight);

  const particleCount = window.innerWidth < 700 ? 360 : 680;
  const particlePositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i += 1) {
    const radius = 2.2 + Math.random() * 2.4;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    particlePositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    particlePositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    particlePositions[i * 3 + 2] = radius * Math.cos(phi);
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: "#d8d1ff",
    size: 0.014,
    transparent: true,
    opacity: 0.62,
    sizeAttenuation: true,
  });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  const targetColor = new THREE.Color(palette[0]);
  const pointer = { x: 0, y: 0 };
  const pointerTarget = { x: 0, y: 0 };
  let activeIndex = 0;
  let currentScroll = 0;
  let targetScroll = 0;
  let lastTime = 0;

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.x = width < 700 ? 0.35 : 1.25;
    camera.position.y = width < 700 ? 0.1 : 0.05;
    camera.position.z = width < 700 ? 8.5 : 7.2;
    camera.fov = width < 700 ? 43 : 38;
    camera.updateProjectionMatrix();
  }

  function updateActiveScene() {
    const viewportCenter = window.innerHeight * 0.5;
    let closestIndex = activeIndex;
    let closestDistance = Number.POSITIVE_INFINITY;
    sections.forEach((section, index) => {
      const rect = section.getBoundingClientRect();
      const distance = Math.abs(rect.top + rect.height * 0.5 - viewportCenter);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });

    if (closestIndex !== activeIndex) {
      activeIndex = closestIndex;
      core.geometry = geometries[activeIndex];
      wire.geometry = geometries[activeIndex];
      targetColor.set(palette[activeIndex]);
      sceneIndex.textContent = `SCENE 0${activeIndex + 1}`;
      sceneName.textContent = labels[activeIndex];
    }

    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    targetScroll = maxScroll > 0 ? window.scrollY / maxScroll : 0;
    progressBar.style.transform = `scaleX(${targetScroll})`;
  }

  function animate(time) {
    const elapsed = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    const timeFactor = reducedMotion ? 0 : elapsed;
    currentScroll += (targetScroll - currentScroll) * 0.045;
    pointer.x += (pointerTarget.x - pointer.x) * 0.035;
    pointer.y += (pointerTarget.y - pointer.y) * 0.035;

    core.rotation.x += timeFactor * (0.12 + activeIndex * 0.018);
    core.rotation.y += timeFactor * 0.19;
    core.rotation.z += timeFactor * 0.045;
    wire.rotation.copy(core.rotation);
    halo.rotation.y -= timeFactor * 0.04;
    orbitA.rotation.z += timeFactor * (activeIndex % 2 ? -0.08 : 0.08);
    orbitB.rotation.x += timeFactor * 0.035;
    particles.rotation.y += timeFactor * 0.012;

    const pulse = reducedMotion ? 1 : 1 + Math.sin(time * 0.0007) * 0.025;
    const sceneScale = (1 + activeIndex * 0.025) * pulse;
    world.scale.setScalar(sceneScale);
    world.rotation.y += ((pointer.x * 0.09 + currentScroll * 0.16) - world.rotation.y) * 0.025;
    world.rotation.x += ((pointer.y * 0.07) - world.rotation.x) * 0.025;
    world.position.y += ((currentScroll * 0.48) - world.position.y) * 0.025;

    coreMaterial.color.lerp(targetColor, 0.035);
    coreMaterial.emissive.lerp(targetColor, 0.035);
    haloMaterial.color.lerp(targetColor, 0.035);
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }

  resize();
  updateActiveScene();
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("scroll", updateActiveScene, { passive: true });
  window.addEventListener("pointermove", (event) => {
    pointerTarget.x = (event.clientX / window.innerWidth - 0.5) * 2;
    pointerTarget.y = (event.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
  requestAnimationFrame(animate);
}
}

