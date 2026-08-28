/* Deeper than deep: a structure taken apart into the parts a real atlas
   can resolve, drawn as meshes you can turn and tap.

   One component, two atlases. The thalamus is served by
   data/thalamic-nuclei.json (Najdenovska et al., Sci Data 2018,
   CC BY-SA 4.0); the rest of the deep structures by
   data/cit168-nuclei.json (Pauli et al., Sci Data 2018, CC BY 4.0).
   Each file carries its own caveats and citation. Coloured close-up meshes
   stay within one internal atlas so their relative geometry remains one
   coherent claim. A separately styled Melbourne whole-structure surface may
   be added for scale; it is toggleable, independently cited, and never
   described as a matching outer boundary.

   The honesty of these views is the point, so what the atlas cannot
   resolve is printed as prominently as what it can. */
import * as THREE from "three";

export async function mountThalamusNuclei(host, opts) {
  return mountNuclei(host, { file: "thalamic-nuclei.json" }, opts);
}

/* spec: { file, keys, title, lede }. keys picks a subset out of the
   file's nuclei, in the order given; omit it to draw them all. */
export async function mountNuclei(host, spec, opts) {
  const meta = await fetch(spec.file).then((r) => r.json());
  const shown = spec.keys
    ? spec.keys.map((k) => meta.nuclei.find((n) => n.key === k)).filter(Boolean)
    : meta.nuclei;
  if (!shown.length) { host.hidden = true; return null; }
  const { surfaceStage, loadGlb } = await import("./brain-surface.js?v=6");
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

  host.hidden = false;
  host.tabIndex = -1;
  host.setAttribute("aria-labelledby", "inside-structure-title");
  host.innerHTML =
    '<div class="tn-head"><h2 id="inside-structure-title">' +
    esc(spec.title || "Inside the thalamus") +
    "</h2>" +
    '<p class="tn-lede">' + esc(spec.lede ||
      "Seven groups per side, clustered from the diffusion of water " +
      "inside the thalamus in Human Connectome Project adults.") +
    " Turn it, choose a coloured part, or toggle the complete structure " +
    "surface.</p></div>" +
    '<div class="tn-stage"><div class="tn-canvas"></div>' +
    '<div class="tn-chip" hidden></div>' +
    (spec.projections
      ? '<button type="button" class="tn-proj" data-proj ' +
        'aria-pressed="false">Show projections</button>' : "") +
    "</div>" +
    ((spec.parent || spec.detailHref) ? '<div class="tn-layerbar">' : "") +
    (spec.parent
      ? '<button type="button" class="tn-parent" data-parent ' +
        'aria-pressed="true">Hide whole ' + esc(spec.parent.name) +
        ' surface</button>' : "") +
    (spec.detailHref
      ? '<a class="tn-detail" href="' + esc(spec.detailHref) + '">' +
        esc(spec.detailLabel || "Open the detailed MRI atlas") + ' &darr;</a>'
      : "") +
    ((spec.parent || spec.detailHref) ? "</div>" : "") +
    (spec.parent
      ? '<p class="tn-atlas-bridge"><b>Two measured atlas layers.</b> ' +
        'The translucent outer surface is the complete ' +
        esc(spec.parent.name) + ' from the <a href="' +
        esc(spec.parent.sourceUrl) + '" target="_blank" rel="noopener">' +
        esc(spec.parent.source) + '</a>. The coloured meshes come from ' +
        '<a href="https://doi.org/' + esc(meta.doi) +
        '" target="_blank" rel="noopener">the companion atlas cited below</a>; ' +
        'their labels and caveat distinguish target anatomy from neighbours. ' +
        'The layers share registered MNI coordinates, but they are not one ' +
        'person&rsquo;s anatomy and were not warped to force their boundaries ' +
        'to match.</p>' : "") +
    '<div class="tn-keys"></div>' +
    (spec.projections
      ? '<p class="tn-warn tn-projnote" hidden><b>What the cables are, ' +
        'and are not.</b> ' + esc(spec.projNote ||
          "These are the measured radiations of the whole thalamus, from " +
          "the same tract atlas this site draws elsewhere. Diffusion " +
          "tractography cannot say which nucleus a streamline started " +
          "in, so not one of them is assigned to a group here.") +
        ' Streamlines are undirected: the moving light is a guide for ' +
        'the eye, not a direction of travel.' +
        (spec.internal && spec.internal.length
          ? ' The dotted arcs are a different claim entirely: the short ' +
            'connections between these structures are millimetres long ' +
            'and no tractography atlas names them, so those are drawn ' +
            'schematically between the real centroids of the structures ' +
            'they join, after ' + esc(spec.internalCite || "the literature") +
            '.' : "") + '</p>' : "") +
    (meta.unresolved
      ? '<p class="tn-warn"><b>What this atlas cannot show.</b> Seven ' +
        'groups is not the classical list of nuclei. Missing here: ' +
        esc(list(meta.unresolved)) + '. Where the text above names those, ' +
        'this diagram stays silent rather than pointing at a neighbour ' +
        'and implying it.</p>'
      : '<p class="tn-warn"><b>One atlas, on its own terms.</b> ' +
        esc(meta.agreement_note || "") + "</p>") +
    '<p class="tn-cite">' + esc(meta.citation) + ' &middot; ' +
    '<a href="https://doi.org/' + esc(meta.doi) + '" target="_blank" ' +
    'rel="noopener">doi:' + esc(meta.doi) + '</a> &middot; ' + esc(meta.licence) +
    '. ' + esc(meta.space_note) + " " +
    esc(meta.resolution_note || "") + " " + esc(meta.colour_note) + '</p>';

  const canvas = host.querySelector(".tn-canvas");
  const chip = host.querySelector(".tn-chip");
  const keys = host.querySelector(".tn-keys");
  const stage = surfaceStage(host, canvas,
    { viewDistance: spec.dist || 96, minDistance: 45, maxDistance: 300 });
  stage.renderer.domElement.style.touchAction = "pan-y";

  const parts = [], parentMeshes = [];
  const jobs = [];
  if (spec.parent && spec.parent.files) {
    const material = parentMaterial(new THREE.Color(spec.parent.colour));
    for (const file of spec.parent.files) {
      jobs.push(loadGlb(file).then((m) => {
        m.material.dispose();
        m.material = material;
        m.renderOrder = 0;
        stage.scene.add(m);
        parentMeshes.push(m);
      }).catch(() => { /* the internal atlas remains usable without the shell */ }));
    }
  }
  for (const n of shown) {
    for (const hs of ["lh", "rh"]) {
      const side = n.sides[hs];
      jobs.push(loadGlb(side.file).then((m) => {
        if (m.geometry.attributes.position.count !== side.vertices) {
          throw new Error(n.key + "-" + hs + " does not match its manifest");
        }
        const c = new THREE.Color(n.colour);
        /* the same fresnel hologram grammar the deep structures wear on
           the explorer, so this reads as one site */
        m.material = new THREE.ShaderMaterial({
          uniforms: { tint: { value: c }, uOp: { value: 1 }, uHot: { value: 0 } },
          vertexShader:
            "varying vec3 vN; varying vec3 vV;\n" +
            "void main(){ vN = normalize(normalMatrix * normal);\n" +
            "  vec4 mv = modelViewMatrix * vec4(position, 1.0);\n" +
            "  vV = normalize(-mv.xyz);\n" +
            "  gl_Position = projectionMatrix * mv; }",
          fragmentShader:
            "uniform vec3 tint; uniform float uOp; uniform float uHot;\n" +
            "varying vec3 vN; varying vec3 vV;\n" +
            "void main(){\n" +
            "  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);\n" +
            "  vec3 col = tint * (0.34 + 0.95 * f + 0.55 * uHot);\n" +
            "  gl_FragColor = vec4(col, (0.42 + 0.50 * f + 0.22 * uHot) * uOp); }",
          transparent: true, depthWrite: true });
        m.userData.n = n;
        m.renderOrder = 1;
        stage.scene.add(m);
        parts.push(m);
      }).catch(() => { /* one missing group is not fatal */ }));
    }
  }
  await Promise.all(jobs);
  if (!parts.length) { host.hidden = true; return null; }

  const parentButton = host.querySelector("[data-parent]");
  if (parentButton) {
    if (!parentMeshes.length) {
      parentButton.disabled = true;
      parentButton.textContent = "Whole-structure surface unavailable";
      parentButton.setAttribute("aria-pressed", "false");
    } else {
      parentButton.addEventListener("click", () => {
        const visible = parentButton.getAttribute("aria-pressed") !== "true";
        for (const mesh of parentMeshes) mesh.visible = visible;
        parentButton.setAttribute("aria-pressed", String(visible));
        parentButton.textContent = (visible ? "Hide" : "Show") + " whole " +
          spec.parent.name + " surface";
        stage.loop.once();
      });
    }
  }

  keys.innerHTML = shown.map((n) =>
    '<button type="button" class="tn-key" data-k="' + esc(n.key) + '">' +
    '<s style="background:' + esc(n.colour) + '"></s>' + esc(n.name) +
    "</button>").join("");

  let picked = null;
  function show(n) {
    picked = n ? n.key : null;
    for (const m of parts) {
      const on = !picked || m.userData.n.key === picked;
      m.material.uniforms.uOp.value = on ? 1 : 0.07;
      m.material.uniforms.uHot.value =
        picked && m.userData.n.key === picked ? 1 : 0;
    }
    for (const b of keys.querySelectorAll(".tn-key")) {
      b.setAttribute("aria-pressed", String(!!n && b.dataset.k === n.key));
    }
    if (n) {
      const v = n.sides.lh.volume_mm3 + n.sides.rh.volume_mm3;
      chip.innerHTML = "<b>" + esc(n.name) + "</b><span>both sides &middot; " +
        v.toLocaleString() + " mm&sup3; in this atlas</span><p>" +
        esc(n.text) + "</p>";
      chip.hidden = false;
    } else {
      chip.hidden = true;
    }
    stage.loop.once();
  }

  keys.addEventListener("click", (e) => {
    const b = e.target.closest("[data-k]");
    if (!b) return;
    const n = shown.find((x) => x.key === b.dataset.k);
    show(picked === b.dataset.k ? null : n);
  });

  /* tap the mesh itself, with the same drag guard the explorer uses so a
     turn of the model never counts as a pick */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down = null;
  const el = stage.renderer.domElement;
  el.addEventListener("pointerdown", (ev) => { down = [ev.clientX, ev.clientY]; });
  el.addEventListener("pointerup", (ev) => {
    if (!down) return;
    const moved = Math.hypot(ev.clientX - down[0], ev.clientY - down[1]);
    down = null;
    if (moved > 6) return;
    const r = el.getBoundingClientRect();
    ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ndc, stage.camera);
    const hit = ray.intersectObjects(parts, false)[0];
    show(hit ? hit.object.userData.n : null);
    stage.controls.autoRotate = false;
  });

  /* Projections: the measured radiations that carry the thalamus's
     traffic, drawn from the site's own tract atlas. Loaded lazily, on
     first press, so the viewer stays light for readers who never ask
     for them. */
  if (spec.projections) {
    const btn = host.querySelector("[data-proj]");
    const note = host.querySelector(".tn-projnote");
    const group = new THREE.Group();
    group.visible = false;
    stage.scene.add(group);
    let loaded = false, busy = false, ticker = 0;
    const mats = [];
    const toggleProjections = async () => {
      if (busy) return;
      if (!loaded) {
        busy = true;
        btn.textContent = "Loading cables";
        try {
          const meta = await fetch("tracts.json").then((r) => r.json());
          /* measured: the bundles whose endpoints actually land on this
             structure, computed by scripts/build_deep_tracts.py */
          const want = new Map();
          for (const b of spec.projections || []) {
            for (const hs of ["L", "R"]) want.set(b.id + "_" + hs, b.colour);
          }
          for (const e of spec.measured || []) want.set(e.bundle, e.colour);
          for (const [id, colour] of want) {
            const g = await bundleGeometry(meta, id);
            if (!g) continue;
            const mat = bundleMaterial(new THREE.Color(colour), g.maxLen);
            mats.push(mat);
            group.add(new THREE.LineSegments(g.geo, mat));
          }
          /* schematic: the short internal arcs, drawn between the real
             centroids of the structures they join and dotted so they can
             never be mistaken for the measured cables above */
          for (const e of spec.internal || []) {
            for (const hs of ["lh", "rh"]) {
              const a = e.a[hs], b = e.b[hs];
              if (!a || !b) continue;
              const va = new THREE.Vector3(...a);
              const vb = new THREE.Vector3(...b);
              const mid = va.clone().add(vb).multiplyScalar(0.5);
              /* bow the arc out of the mass so it is visible between two
                 structures that sit almost on top of each other */
              mid.add(mid.clone().normalize().multiplyScalar(
                Math.max(4, va.distanceTo(vb) * 0.35)));
              const curve = new THREE.QuadraticBezierCurve3(va, mid, vb);
              const len = curve.getLength();
              const geo = new THREE.TubeGeometry(curve, 40,
                Math.max(0.5, Math.min(1.1, len / 28)), 6, false);
              const mat = arcMaterial(ARC_TINT[e.kind] || 0x9fd0ff, len);
              mats.push(mat);
              group.add(new THREE.Mesh(geo, mat));
            }
          }
        } catch (e) {
          btn.textContent = "Cables unavailable";
          busy = false;
          return;
        }
        loaded = true;
        busy = false;
      }
      group.visible = !group.visible;
      btn.setAttribute("aria-pressed", String(group.visible));
      btn.textContent = group.visible ? "Hide projections"
        : "Show projections";
      if (note) note.hidden = !group.visible;
      /* the nuclei step back so the cables read, and come forward again
         when the cables go */
      for (const m of parts) {
        m.material.uniforms.uOp.value = group.visible ? 0.6 : 1;
      }
      /* the cables run from the thalamus out to cortex, so the camera
         steps back far enough to see where they land, and comes back
         in when they go */
      dollyTo(stage, group.visible ? (spec.projDist || 250)
        : (spec.dist || 96), REDUCED);
      cancelAnimationFrame(ticker);
      if (group.visible && !REDUCED) {
        const t0 = performance.now();
        const tick = (t) => {
          const s = (t - t0) / 1000;
          for (const m of mats) m.uniforms.uTime.value = s;
          stage.loop.once();
          ticker = requestAnimationFrame(tick);
        };
        ticker = requestAnimationFrame(tick);
      }
      stage.loop.once();
    };
    btn.addEventListener("click", toggleProjections);
    /* A caller may begin with the projections visible. Region pages begin
       on the close anatomy so the Zoom inside handoff actually lands on the
       structure and its parts; the clearly labelled button keeps every
       measured bundle one press away. */
    if (spec.projectionsOn !== false) {
      requestAnimationFrame(() => { toggleProjections(); });
    }
  }

  stage.recentre();
  stage.setView("left", spec.dist || 96);
  stage.controls.autoRotate = !REDUCED;
  stage.controls.autoRotateSpeed = 0.8;
  stage.loop.run();
  if (opts && opts.onReady) opts.onReady(stage);
  return { stage, show, meta, parentMeshes };
}

/* A complete whole-structure surface is a context layer, not another
   subdivision. It therefore uses a single quiet rim material, stays out of
   the picking ray, and writes no depth: the independently sourced close-up
   atlas must remain readable through it. */
function parentMaterial(tint) {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: tint }, uOp: { value: 1 } },
    vertexShader:
      "varying vec3 vN; varying vec3 vV;\n" +
      "void main(){ vN = normalize(normalMatrix * normal);\n" +
      "  vec4 mv = modelViewMatrix * vec4(position, 1.0);\n" +
      "  vV = normalize(-mv.xyz);\n" +
      "  gl_Position = projectionMatrix * mv; }",
    fragmentShader:
      "uniform vec3 tint; uniform float uOp;\n" +
      "varying vec3 vN; varying vec3 vV;\n" +
      "void main(){\n" +
      "  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);\n" +
      "  vec3 col = mix(vec3(0.22, 0.47, 0.68), tint, 0.28);\n" +
      "  gl_FragColor = vec4(col * (0.46 + 1.1 * f), " +
      "(0.065 + 0.30 * f) * uOp); }",
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
}

/* Carried from js/somatotopy.js: the packed tract binary is int16
   hundredths of a millimetre, 28 points per streamline, fetched by byte
   range so one bundle never pulls the whole file. */
let tractsWhole = null;
const bundleCache = {};
async function bundleGeometry(meta, id) {
  if (bundleCache[id]) return bundleCache[id];
  const b = meta.bundles.find((x) => x.id === id);
  if (!b) return null;
  let q = null;
  if (tractsWhole) {
    q = new Int16Array(tractsWhole, b.offset, b.lines * 28 * 3);
  } else {
    const r = await fetch("tracts.bin",
      { headers: { Range: `bytes=${b.offset}-${b.offset + b.bytes - 1}` } });
    if (r.status === 206) {
      q = new Int16Array(await r.arrayBuffer());
    } else {
      tractsWhole = await r.arrayBuffer();
      q = new Int16Array(tractsWhole, b.offset, b.lines * 28 * 3);
    }
  }
  const K = 28, L = b.lines;
  const pos = new Float32Array(L * (K - 1) * 2 * 3);
  const dst = new Float32Array(L * (K - 1) * 2);
  let maxLen = 0, o = 0, od = 0;
  for (let l = 0; l < L; l++) {
    let acc = 0;
    for (let k = 0; k < K - 1; k++) {
      const a = (l * K + k) * 3, c = a + 3;
      const ax = q[a] / 100, ay = q[a + 1] / 100, az = q[a + 2] / 100;
      const bx = q[c] / 100, by = q[c + 1] / 100, bz = q[c + 2] / 100;
      pos[o++] = ax; pos[o++] = ay; pos[o++] = az;
      pos[o++] = bx; pos[o++] = by; pos[o++] = bz;
      dst[od++] = acc;
      acc += Math.hypot(bx - ax, by - ay, bz - az);
      dst[od++] = acc;
    }
    if (acc > maxLen) maxLen = acc;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("dist", new THREE.BufferAttribute(dst, 1));
  bundleCache[id] = { geo, maxLen };
  return bundleCache[id];
}

const ARC_TINT = { excite: 0x9fd0ff, inhibit: 0x8A60E6,
                  modulate: 0xE8B54A };

/* the schematic arcs: a dotted run of light with a pulse travelling it,
   the same grammar the signal walks use for hops with no bundle */
function arcMaterial(tint, len) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMax: { value: len },
                tint: { value: new THREE.Color(tint) },
                uPer: { value: Math.max(3.2, len / 9) },
                uOn: { value: Math.max(1.1, len / 26) } },
    vertexShader:
      "uniform float uMax; varying float vd;\n" +
      "void main(){ vd = uv.x * uMax;\n" +
      "  gl_Position = projectionMatrix * modelViewMatrix * " +
      "vec4(position, 1.0); }",
    fragmentShader:
      "uniform float uTime; uniform float uMax; uniform vec3 tint;\n" +
      "uniform float uPer; uniform float uOn; varying float vd;\n" +
      "void main(){\n" +
      "  float on = step(mod(vd - uTime * 11.0, uPer), uOn);\n" +
      "  float p = mod(uTime * 34.0, uMax + 40.0);\n" +
      "  float lit = exp(-abs(vd - p) / 14.0);\n" +
      "  float tip = clamp(min(vd, uMax - vd) / 2.5, 0.0, 1.0);\n" +
      "  gl_FragColor = vec4(tint * (0.8 + 0.9 * lit), " +
      "(0.7 + 0.3 * lit) * on * tip); }",
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
}

function bundleMaterial(tint, maxLen) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMax: { value: maxLen },
                tint: { value: tint },
                uPhase: { value: Math.random() * maxLen } },
    vertexShader:
      "attribute float dist; varying float vd;\n" +
      "void main(){ vd = dist;\n" +
      "  gl_Position = projectionMatrix * modelViewMatrix * " +
      "vec4(position, 1.0); }",
    fragmentShader:
      "uniform float uTime; uniform float uMax; uniform vec3 tint;\n" +
      "uniform float uPhase; varying float vd;\n" +
      "void main(){\n" +
      "  float p = mod(uTime * 45.0 + uPhase, uMax + 60.0);\n" +
      "  float lit = exp(-abs(vd - p) / 22.0);\n" +
      "  gl_FragColor = vec4(tint * (0.42 + 0.55 * lit), " +
      "0.10 + 0.30 * lit); }",
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

/* a short ease from the current camera distance to a new one, along
   the line the reader has already turned the model to */
function dollyTo(stage, dist, reduced) {
  const cam = stage.camera, tgt = stage.controls.target;
  const off = cam.position.clone().sub(tgt);
  const from = off.length();
  if (Math.abs(from - dist) < 1) return;
  if (reduced) {
    cam.position.copy(tgt).add(off.setLength(dist));
    stage.controls.update();
    stage.loop.once();
    return;
  }
  const t0 = performance.now(), dur = 700;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    cam.position.copy(tgt).add(off.clone().setLength(from + (dist - from) * e));
    stage.controls.update();
    stage.loop.once();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function list(a) {
  return a.length < 2 ? (a[0] || "")
    : a.slice(0, -1).join("; ") + "; and " + a[a.length - 1];
}
function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
