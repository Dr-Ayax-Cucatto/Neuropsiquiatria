/* The cortical surface, as shared machinery rather than a fourth copy.
 *
 * Three pages now stand a brain surface in a box and let the reader turn it,
 * colour it per vertex, and click it: the tracts page, the retinotopy page,
 * and the somatotopy page this file was extracted for. The scene setup, the
 * hemisphere loading, the camera presets, and the click-to-vertex raycast are
 * the same job every time, so they live here once.
 *
 * WHAT THIS MODULE KNOWS. The HCP S1200 group-average cortex ships as two
 * Draco-compressed GLBs whose vertex order matches every per-vertex array in
 * data/surface-labels.bin, because scripts/reindex_after_draco.py permuted
 * those arrays into the compressed order. That correspondence is the whole
 * contract: vertex i of the left mesh is entry i of the left block of any
 * label set. Nothing here may reorder, merge, or reindex the geometry.
 *
 * WHAT IT DOES NOT KNOW. What the labels mean, which regions matter, or what
 * to say when one is clicked. That is the page's business.
 */
import * as THREE from "three";
import { GLTFLoader } from "./GLTFLoader.js";
import { DRACOLoader } from "./DRACOLoader.js";
import { OrbitControls } from "./OrbitControls.js";
import { makeRenderer, fitRenderer, makeLoop, REDUCED } from "./holo3d.js?v=2";

/* Camera directions in MNI: x right, y forward, z up. */
export const SURFACE_VIEWS = {
  left: [-1, -0.18, 0.22], right: [1, -0.18, 0.22],
  top: [0.02, -0.30, 1], front: [0.06, 1, 0.18], back: [0.05, -1, 0.10],
};

/* Scene, camera, renderer, controls and render loop for one surface panel.
 * `el` is the section the loop watches for visibility, `mount` the canvas
 * container. */
export function surfaceStage(el, mount, opts = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 1, 3000);
  /* MNI and FreeSurfer RAS have Z up; three.js assumes Y. */
  camera.up.set(0, 0, 1);
  const renderer = makeRenderer(mount);
  /* Three-point light with the sun where readers expect it: key from
     high front-left, a soft fill from the right so the shadowed side
     keeps its colour, and a cool rim from behind and ABOVE. The old rim
     sat below the brain (z negative), which made the whole stage read
     as lit from the floor. Ambient stays moderate so the gyri model
     instead of washing flat. */
  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const key = new THREE.DirectionalLight(0xffffff, 0.95);
  key.position.set(-180, 240, 320);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.32);
  fill.position.set(260, -120, 80);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0x9fd0ff, 0.4);
  rim.position.set(60, -280, 260);
  scene.add(rim);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  /* left drag turns, right drag slides the brain around the frame,
     two-finger drag does both on touch */
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.minDistance = opts.minDistance || 130;
  controls.maxDistance = opts.maxDistance || 900;
  renderer.domElement.style.cursor = "crosshair";

  /* The frame function is swappable so post-processing can take over the
     final draw without the loop knowing. */
  let drawFrame = () => renderer.render(scene, camera);
  const loop = makeLoop(el, () => { controls.update(); drawFrame(); });
  fitRenderer(renderer, camera, mount);
  new ResizeObserver(() => {
    if (!fitRenderer(renderer, camera, mount)) return;
    if (composer) composer.setSize(mount.clientWidth, mount.clientHeight);
    loop.once();
  }).observe(mount);

  /* Post-processing bloom, off until a page asks. The addons load on
     demand so pages that never enable it pay nothing. Once enabled,
     setBloom(true/false) swaps the draw between the composer and the
     plain renderer; bright pixels above the threshold get a real glow
     instead of relying on additive stacking. */
  let composer = null, bloomPass = null;
  async function enableBloom(o = {}) {
    if (composer) return bloomPass;
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass },
           { OutputPass }] = await Promise.all([
      import("./EffectComposer.js"),
      import("./RenderPass.js"),
      import("./UnrealBloomPass.js"),
      import("./OutputPass.js"),
    ]);
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(mount.clientWidth || 1, mount.clientHeight || 1),
      o.strength == null ? 0.55 : o.strength,
      o.radius == null ? 0.35 : o.radius,
      o.threshold == null ? 0.6 : o.threshold);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    composer.setSize(mount.clientWidth, mount.clientHeight);
    return bloomPass;
  }
  function setBloom(on) {
    drawFrame = on && composer
      ? () => composer.render()
      : () => renderer.render(scene, camera);
    loop.once();
  }

  const centre = new THREE.Vector3();
  const stage = {
    scene, camera, renderer, controls, loop, centre,
    enableBloom, setBloom,
    get bloom() { return bloomPass; },
    /* Call after the meshes are in the scene, so orbit and views have the
       brain's real middle rather than the origin. */
    recentre() {
      new THREE.Box3().setFromObject(scene).getCenter(centre);
      controls.target.copy(centre);
    },
    setView(k, dist, animate) {
      const v = new THREE.Vector3(...(SURFACE_VIEWS[k] || SURFACE_VIEWS.left))
        .normalize().multiplyScalar(dist || opts.viewDistance || 340);
      const to = centre.clone().add(v);
      controls.target.copy(centre);
      if (!animate || REDUCED) {
        camera.position.copy(to);
        controls.update();
        loop.once();
        return;
      }
      /* A short glide instead of a cut, so the reader keeps track of which
         way the brain turned. Spherical interpolation about the centre keeps
         the camera at brain distance instead of tunnelling through it. */
      const from = camera.position.clone().sub(centre);
      const dest = to.clone().sub(centre);
      const t0 = performance.now(), ms = 800;
      const tick = () => {
        const u = Math.min((performance.now() - t0) / ms, 1);
        const e = u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2;
        const p = from.clone().lerp(dest, e)
          .setLength(from.length() + (dest.length() - from.length()) * e);
        camera.position.copy(centre).add(p);
        controls.update();
        loop.once();
        if (u < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
  };
  return stage;
}

/* The two hemispheres of the S1200 cortex, with a writable per-vertex colour
 * attribute each. Returns { L: { obj, geo, col, n }, R: ... } keyed the way
 * data/surface.json keys them. */
function glbLoader() {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath("./");
  loader.setDRACOLoader(draco);
  return loader;
}

/* One mesh out of one GLB, for pages that stand extra structures beside the
 * cortex (the somatotopy page's deep structures use this). */
export async function loadGlb(path) {
  const g = await new Promise((res, rej) =>
    glbLoader().load(path, res, undefined, rej));
  const mesh = g.scene.getObjectByProperty("isMesh", true);
  mesh.geometry.computeVertexNormals();
  return mesh;
}

export async function loadHemispheres(scene, meshPaths) {
  const loader = glbLoader();

  const hemis = {};
  for (const h of Object.keys(meshPaths)) {
    // eslint-disable-next-line no-await-in-loop
    const g = await new Promise((res, rej) =>
      loader.load(meshPaths[h], res, undefined, rej));
    const geo = g.scene.getObjectByProperty("isMesh", true).geometry;
    geo.computeVertexNormals();
    const col = new Float32Array(geo.attributes.position.count * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const obj = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
      vertexColors: true, side: THREE.DoubleSide,
      /* the shell's inside shows through the medial opening; without a
         floor it renders as a pitch-black hole. A whisper of deep blue
         keeps the interior reading as the page's dark glass. */
      emissive: new THREE.Color(0x0d1626),
    }));
    scene.add(obj);
    hemis[h] = { obj, geo, col, n: geo.attributes.position.count };
  }
  return hemis;
}

/* A fresnel rim shell in the FlyWire style: the silhouette of the surface
 * glows a cool holographic blue while faces seen head-on stay clear, so the
 * glow never competes with vertex-painted data underneath. Additive with
 * depthWrite off; each hemisphere gets its own overlay mesh sharing the
 * hemisphere's geometry, so the rim follows the brain for free. */
export function hologramRim(hemis, opts) {
  const o = opts || {};
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: new THREE.Color(o.tint == null ? 0x4fb8ff : o.tint) },
      power: { value: o.power == null ? 2.4 : o.power },
      strength: { value: o.strength == null ? 0.75 : o.strength },
    },
    vertexShader:
      "varying vec3 vN; varying vec3 vV;\n" +
      "void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0);\n" +
      "  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);\n" +
      "  gl_Position = projectionMatrix * mv; }",
    fragmentShader:
      "uniform vec3 tint; uniform float power; uniform float strength;\n" +
      "varying vec3 vN; varying vec3 vV;\n" +
      "void main(){\n" +
      "  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), power);\n" +
      "  gl_FragColor = vec4(tint * f * strength, 1.0); }",
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const rims = [];
  for (const h of Object.keys(hemis)) {
    const rim = new THREE.Mesh(hemis[h].geo, mat);
    hemis[h].obj.add(rim);
    rims.push(rim);
  }
  return { material: mat, rims };
}

/* data/surface.json plus the packed label bin, decoded into one typed array
 * per hemisphere per set. The byte length of each block is asserted against
 * the metadata: a wrong offset would not throw on its own, it would silently
 * colour the brain with someone else's numbers. */
export async function loadSurfaceLabels() {
  const db = await fetch("surface.json").then((r) => r.json());
  const buf = await fetch(db.bin).then((r) => r.arrayBuffer());
  const nv = Array.isArray(db.surface.vertices_per_hemisphere)
    ? db.surface.vertices_per_hemisphere
    : [db.surface.vertices_per_hemisphere, db.surface.vertices_per_hemisphere];
  const sets = {};
  for (const [key, s] of Object.entries(db.sets)) {
    const counts = s.counts || nv;
    if (s.offset + (counts[0] + counts[1]) * 2 > buf.byteLength) {
      throw new Error(`label set ${key} does not fit its file`);
    }
    sets[key] = {
      meta: s,
      L: new Uint16Array(buf, s.offset, counts[0]),
      R: new Uint16Array(buf, s.offset + counts[0] * 2, counts[1]),
    };
  }
  return { db, sets };
}

/* Click to vertex. Reports the nearest corner of the hit triangle, which is
 * the vertex the reader actually pointed at; interpolating a categorical
 * label across a face would manufacture regions that do not exist. Ignores
 * drags, so orbiting the brain does not fire a pick on release. */
export function attachVertexPicker(stage, hemis, onPick) {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down = null;
  stage.renderer.domElement.addEventListener("pointerdown", (ev) => {
    down = [ev.clientX, ev.clientY];
  });
  stage.renderer.domElement.addEventListener("pointerup", (ev) => {
    if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 6) {
      down = null;
      return;
    }
    down = null;
    const r = stage.renderer.domElement.getBoundingClientRect();
    ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ndc, stage.camera);
    const keys = Object.keys(hemis).filter((h) => hemis[h].obj.visible);
    const hit = ray.intersectObjects(keys.map((h) => hemis[h].obj), false)[0];
    if (!hit) return;
    const h = keys.find((k) => hemis[k].obj === hit.object);
    const pos = hemis[h].geo.attributes.position;
    let best = hit.face.a, bd = Infinity;
    [hit.face.a, hit.face.b, hit.face.c].forEach((i) => {
      const d = hit.point.distanceToSquared(
        new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
      if (d < bd) { bd = d; best = i; }
    });
    onPick({ hemi: h, vertex: best, point: hit.point,
             x: ev.clientX - r.left, y: ev.clientY - r.top });
  });
}

/* Hover to vertex, for a label that follows the pointer. Mouse only: on a
 * touchscreen every move is a drag, and a tooltip that chases an orbit
 * gesture is noise; touch gets the same label pinned by the tap, through
 * attachVertexPicker's coordinates. Raycasts are throttled to one per frame,
 * and leaving the canvas reports null so the label can go out. */
export function attachVertexHover(stage, hemis, onHover) {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let queued = null, scheduled = false;
  function resolve() {
    scheduled = false;
    const ev = queued;
    if (!ev) return;
    const r = stage.renderer.domElement.getBoundingClientRect();
    ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ndc, stage.camera);
    const keys = Object.keys(hemis).filter((h) => hemis[h].obj.visible);
    const hit = ray.intersectObjects(keys.map((h) => hemis[h].obj), false)[0];
    if (!hit) { onHover(null); return; }
    const h = keys.find((k) => hemis[k].obj === hit.object);
    const pos = hemis[h].geo.attributes.position;
    let best = hit.face.a, bd = Infinity;
    [hit.face.a, hit.face.b, hit.face.c].forEach((i) => {
      const d = hit.point.distanceToSquared(
        new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
      if (d < bd) { bd = d; best = i; }
    });
    onHover({ hemi: h, vertex: best,
              x: ev.clientX - r.left, y: ev.clientY - r.top });
  }
  stage.renderer.domElement.addEventListener("pointermove", (ev) => {
    if (ev.pointerType !== "mouse" || ev.buttons) { return; }
    queued = ev;
    if (!scheduled) { scheduled = true; requestAnimationFrame(resolve); }
  });
  stage.renderer.domElement.addEventListener("pointerleave", () => {
    queued = null;
    onHover(null);
  });
}

/* Boundary lines between labelled parcels, walked over the real triangles.
 * For each face whose corners carry different labels, the boundary crosses
 * the midpoints of the mixed edges; those midpoints are joined and lifted a
 * little along the vertex normals so the lines sit on the surface instead of
 * z-fighting it. `want` limits the lines to faces touching a given set of
 * labels; pass null for every parcel border. */
export function boundaryLines(hemi, labels, want, opts = {}) {
  const idx = hemi.geo.index.array;
  const pos = hemi.geo.attributes.position;
  const nrm = hemi.geo.attributes.normal;
  const lift = opts.lift == null ? 0.35 : opts.lift;
  const pts = [];
  const P = (i, out) => {
    out[0] = pos.getX(i) + nrm.getX(i) * lift;
    out[1] = pos.getY(i) + nrm.getY(i) * lift;
    out[2] = pos.getZ(i) + nrm.getZ(i) * lift;
  };
  const a3 = [0, 0, 0], b3 = [0, 0, 0];
  const mid = (i, j) => {
    P(i, a3); P(j, b3);
    return [(a3[0] + b3[0]) / 2, (a3[1] + b3[1]) / 2, (a3[2] + b3[2]) / 2];
  };
  for (let f = 0; f < idx.length; f += 3) {
    const v = [idx[f], idx[f + 1], idx[f + 2]];
    const l = [labels[v[0]], labels[v[1]], labels[v[2]]];
    if (l[0] === l[1] && l[1] === l[2]) continue;
    if (want && !(want.has(l[0]) || want.has(l[1]) || want.has(l[2]))) continue;
    /* opts.both = [a, b] keeps only the frontier between two specific
       parcels: the face must contain both. This is what lets a page draw
       one named border, such as the central sulcus as the 4/3a line. */
    if (opts.both && !(l.includes(opts.both[0]) && l.includes(opts.both[1]))) {
      continue;
    }
    const mids = [];
    for (let e = 0; e < 3; e++) {
      const i = v[e], j = v[(e + 1) % 3];
      if (labels[i] !== labels[j]) mids.push(mid(i, j));
    }
    if (mids.length === 2) {
      pts.push(...mids[0], ...mids[1]);
    } else if (mids.length === 3) {
      /* Three different labels meet in this face: join the midpoints through
         their centre so the junction closes instead of leaving a hole. */
      const c = [(mids[0][0] + mids[1][0] + mids[2][0]) / 3,
                 (mids[0][1] + mids[1][1] + mids[2][1]) / 3,
                 (mids[0][2] + mids[1][2] + mids[2][2]) / 3];
      mids.forEach((m) => pts.push(...m, ...c));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",
    new THREE.BufferAttribute(new Float32Array(pts), 3));
  return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
    color: new THREE.Color(opts.color == null ? 0xb9c6d6 : opts.color),
    transparent: true,
    opacity: opts.opacity == null ? 0.5 : opts.opacity,
    depthWrite: false,
  }));
}

/* The pill-button rows every surface panel grows. Same markup and behaviour
 * as the retinotopy page, shared instead of copied a third time. */
export function tabs(node, items, cur, pick) {
  if (!node) return;
  node.innerHTML = items.map(([k, l]) =>
    `<button type="button" role="tab" data-k="${k}"` +
    ` aria-selected="${k === cur}">${l}</button>`).join("");
  node.addEventListener("click", (e) => {
    const b = e.target.closest("[data-k]");
    if (!b) return;
    pick(b.dataset.k);
    node.querySelectorAll("[data-k]").forEach((x) =>
      x.setAttribute("aria-selected", String(x === b)));
  });
}
