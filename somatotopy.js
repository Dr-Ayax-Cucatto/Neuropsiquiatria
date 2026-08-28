/* Where movement and touch live on the cortex: the M1/S1 painter.
 *
 * WHAT IS REAL HERE. The HCP S1200 group-average surface, coloured by the
 * HCP-MMP1 parcellation the site already ships for the tract page: 180 areas
 * per hemisphere drawn from architecture, function, connectivity and
 * topography across 210 adults (Glasser et al., Nature 2016). This page
 * selects the sensorimotor areas out of those 360 and says what each one is.
 * Nothing on this page is measured from a new dataset yet; it is an atlas,
 * and it says so on every card.
 *
 * WHAT THIS PAGE REFUSES TO DO. Paint a little cartoon man on the gyrus and
 * call it the sensory map. The classical homunculus is a historical summary,
 * and the measured story (overlap, interdigitated action networks, whole-body
 * mosaics) belongs to a measured-data layer that arrives with the ds004044
 * build, not to atlas paint. The page's text carries that story; the paint
 * only claims what the atlas claims: where the areas are.
 *
 * THE HEMISPHERE RULE. Both hemispheres number their Glasser parcels 1..180,
 * so a numeric label alone does not name a region: label 8 is L_4_ROI on one
 * mesh and R_4_ROI on the other. Every lookup here goes through the
 * per-hemisphere name tables that scripts/fetch_hcp.py label-names writes,
 * and the card always says which hemisphere was clicked.
 */
import * as THREE from "three";
import {
  surfaceStage, loadHemispheres, loadSurfaceLabels, attachVertexPicker,
  attachVertexHover, boundaryLines, tabs, hologramRim, loadGlb,
} from "./brain-surface.js?v=6";
import { fmt, REDUCED } from "./holo3d.js?v=2";
import { timeline } from "./holo-timeline.js?v=1";

/* The deep structures the cortex shell hides, meshed from the Melbourne
 * Subcortex Atlas (Tian et al. 2020, >1,000 HCP adults). Cards stay at
 * textbook level; the atlas claims location, not function. */
const DEEP = {
  THA: { name: "Thalamus", color: "#E8B54A",
    text: "The brain's grand relay. Almost everything cortex knows passes " +
      "through here first: touch and body sense arrive at its ventral " +
      "posterior nuclei on their way to S1, and the motor loops through " +
      "the basal ganglia and cerebellum return to cortex through its " +
      "ventral lateral nuclei." },
  CAU: { name: "Caudate nucleus", color: "#6FBF9A",
    text: "The basal ganglia's input station for goals and habits. Cortex " +
      "pours plans in here, and the loop returns through the thalamus to " +
      "help pick which action, of all the possible ones, actually runs." },
  PUT: { name: "Putamen", color: "#5FA8E0",
    text: "The basal ganglia's motor gateway. M1, premotor and " +
      "somatosensory cortex project here, and the loop it starts helps " +
      "set which movements run and how vigorously. Much of Parkinson's " +
      "disease plays out in this circuit." },
  GP: { name: "Globus pallidus", color: "#9A86D8",
    text: "The basal ganglia's brake. It holds movement under constant " +
      "inhibition and releases it selectively; deep brain stimulation " +
      "for Parkinson's often targets its internal segment." },
  HIP: { name: "Hippocampus", color: "#7EE0FF",
    text: "Where experience becomes memory, and where you know where you " +
      "are. Its place cells fire when you stand in a particular spot, and " +
      "with the grid cells of the entorhinal cortex next door they form " +
      "the brain's navigation system, the discovery behind the 2014 Nobel " +
      "Prize. The same circuitry runs pattern separation and completion: " +
      "keeping similar experiences from blurring together, and recalling " +
      "a whole scene from a fragment. Every skill you learn passes " +
      "through here while it is still an event and not yet a habit." },
  AMY: { name: "Amygdala", color: "#D86A8C",
    text: "The threat and salience detector, colouring what the body " +
      "feels with what it means. It is one reason pain and fear share a " +
      "vocabulary." },
  NAc: { name: "Nucleus accumbens", color: "#7ED0C0",
    text: "The reward station. It weighs relief, pleasure and " +
      "motivation, and it is part of why relief of pain feels like more " +
      "than the mere absence of it." },
};

/* Twelve fixed movement colours for the measured ds004044 layer, in the
 * manifest's movement order, stable across sessions. */
const MOVES = [
  ["toes", "#E86A4A"], ["ankle", "#E8A33D"], ["left leg", "#D8C84A"],
  ["right leg", "#9BCB4E"], ["fingers", "#4EC98A"], ["wrist", "#3FBFC9"],
  ["forearm", "#4A9AE8"], ["upper arm", "#7A7FE8"], ["jaw", "#A96FE0"],
  ["lips", "#E070C8"], ["tongue", "#E05A86"], ["eyes", "#B0B8C8"],
];

/* The measured bundles that end, by the tract atlas's own naming, in each
 * deep structure. Empty means no bundle in this atlas terminates there by
 * name, and the card says so rather than borrowing a neighbour's cable. */
const DEEP_BUNDLES = {
  THA: ["TR_S_L", "TR_S_R", "TR_A_L", "TR_A_R"],
  CAU: ["CS_A_L", "CS_A_R"],
  PUT: ["CS_S_L", "CS_S_R"],
  GP: [],
  HIP: ["F_L", "F_R", "C_PH_L", "C_PH_R"],
  AMY: [],
  NAc: [],
};

const GREY = [0.145, 0.157, 0.180];
const WALL = [0.10, 0.12, 0.16];      // medial wall, label 0: not a region

/* The curated sensorimotor areas. Keys are the Glasser area codes as they
 * appear inside L_<code>_ROI / R_<code>_ROI. Colours are fixed per parcel so
 * the same area is the same colour in every mode and every session. */
const PARCELS = {
  "4":    { group: "m1", color: "#E8A33D", name: "Area 4, primary motor cortex",
    text: "The main output map of the motor system. Its large layer 5 neurons " +
      "send axons down the corticospinal tract, most crossing at the base of " +
      "the brainstem to drive the opposite side of the body. It occupies the " +
      "anterior bank of the central sulcus and the precentral gyrus." },
  "3a":   { group: "s1", color: "#74B9E8", name: "Area 3a, proprioception",
    text: "The deepest strip of S1, in the floor of the central sulcus. It " +
      "answers mostly to muscle spindles and joint receptors: where your limbs " +
      "are, rather than what your skin touches." },
  "3b":   { group: "s1", color: "#2E7FD0", name: "Area 3b, primary touch",
    text: "The core cutaneous map, the region classical work meant by " +
      "‘primary somatosensory cortex’. Fine touch from the skin " +
      "arrives here first, on the posterior bank of the central sulcus." },
  "1":    { group: "s1", color: "#35B5C9", name: "Area 1, texture and motion on the skin",
    text: "On the crown of the postcentral gyrus, one synapse on from 3b, " +
      "with larger receptive fields: surfaces, texture, and movement across " +
      "the skin." },
  "2":    { group: "s1", color: "#5ED1A5", name: "Area 2, shape and position",
    text: "The rearmost strip of S1, combining touch with proprioception: " +
      "the size and shape of what the hand holds, and where the fingers are " +
      "while holding it." },
  "6d":   { group: "premotor", color: "#9B7FE8", name: "Area 6d, dorsal premotor",
    text: "Planning and guiding of reaching, especially selecting movements " +
      "from visual and spatial cues before M1 executes them." },
  "6v":   { group: "premotor", color: "#B98FD6", name: "Area 6v, ventral premotor",
    text: "Grasp-related premotor cortex: shaping the hand to an object, and " +
      "control of mouth and face movement lower on the gyrus." },
  "6r":   { group: "premotor", color: "#7E6FC9", name: "Area 6r, rostral premotor",
    text: "The forward edge of ventral premotor cortex, on the way to the " +
      "frontal operculum and Broca's territory." },
  "6a":   { group: "premotor", color: "#C9A0F0", name: "Area 6a, anterior premotor",
    text: "Upper premotor territory involved in movement selection and " +
      "eye and hand coordination." },
  "55b":  { group: "premotor", color: "#E290C8", name: "Area 55b, the odd one out",
    text: "A parcel Glasser's team found interleaved with the premotor strip " +
      "that activates with language tasks. Its neighbours alternate with the " +
      "inter-effector regions of the somato-cognitive action network, part of " +
      "why the motor strip is no longer read as one continuous body map." },
  "6mp":  { group: "medial", color: "#E36A6A", name: "Area 6mp, supplementary motor area",
    text: "SMA proper, on the medial wall: sequencing, timing, and initiating " +
      "movement, especially self-initiated rather than cued." },
  "6ma":  { group: "medial", color: "#C05070", name: "Area 6ma, pre-SMA",
    text: "In front of SMA: higher-order selection and switching between " +
      "action plans rather than the movements themselves." },
  "SCEF": { group: "medial", color: "#E89090", name: "SCEF, supplementary and cingulate eye field",
    text: "Medial-wall territory for gaze control, at the border between the " +
      "supplementary motor and cingulate motor regions." },
  "24dd": { group: "medial", color: "#A84848", name: "Area 24dd, dorsal cingulate motor",
    text: "A cingulate motor region: motivation and effort meet movement, " +
      "with direct projections to the spinal cord." },
  "24dv": { group: "medial", color: "#D07070", name: "Area 24dv, ventral cingulate motor",
    text: "The lower cingulate motor region, more strongly tied to affective " +
      "and autonomic aspects of action." },
  "OP1":  { group: "s2", color: "#63B85F", name: "OP1, secondary somatosensory cortex (S2)",
    text: "On the parietal operculum, above the Sylvian fissure. Touch from " +
      "both sides of the body converges here; it is also one of the most " +
      "consistent responders in acute pain experiments." },
  "OP4":  { group: "s2", color: "#8FCE6E", name: "OP4, parietal ventral area",
    text: "The forward neighbour of S2, linking somatosensory input to the " +
      "motor system for hand and mouth actions." },
  "43":   { group: "s2", color: "#3F9A6E", name: "Area 43, subcentral",
    text: "Where the central sulcus meets the operculum: mouth, tongue and " +
      "taste-adjacent territory at the foot of the sensorimotor strip." },
  "5m":   { group: "parietal", color: "#CFC060", name: "Area 5m, medial superior parietal",
    text: "Postcentral association cortex on the medial wall, integrating " +
      "limb position for the control of movement." },
  "5mv":  { group: "parietal", color: "#A8A84E", name: "Area 5mv, medial ventral area 5",
    text: "The cingulate-adjacent part of area 5, tying body state into " +
      "medial motor planning." },
  "5L":   { group: "parietal", color: "#E8D98A", name: "Area 5L, the posture circuit",
    text: "Lateral area 5, just behind S1 on the superior parietal lobule: " +
      "proprioceptive integration for reaching and posture." },
  "AVI":  { group: "insula", color: "#E8907D", name: "AVI, anterior ventral insula",
    text: "The forward pole of the insula, where the state of the body meets " +
      "feeling: a core of the salience network, active when something, " +
      "painful or not, demands attention." },
  "AAIC": { group: "insula", color: "#D97A9E", name: "AAIC, anterior agranular insula",
    text: "Anterior insular territory tied to emotion and autonomic control, " +
      "linking body state to heart rate, breathing and stress responses." },
  "MI":   { group: "insula", color: "#C96A5A", name: "MI, middle insula",
    text: "Mid-insular cortex between the interoceptive back and affective " +
      "front. Intracranial work published in 2026 found the insula also " +
      "carries a somatotopic motor map, with effector-specific connections " +
      "to M1: the body is represented here too, not only on the classical " +
      "strip." },
  "Ig":   { group: "insula", color: "#B98A70", name: "Ig, granular insula",
    text: "The insula's primary interoceptive cortex: thalamic input about " +
      "the body's internal state lands here, including temperature, itch " +
      "and pain-related signals." },
  "PoI1": { group: "insula", color: "#E8AF8E", name: "PoI1, posterior insula 1",
    text: "Posterior insular cortex for body state, temperature and pain. " +
      "Across chronic-pain imaging studies, the insula is the most " +
      "consistent point of convergence." },
  "PoI2": { group: "insula", color: "#A86A80", name: "PoI2, posterior insula 2",
    text: "The second posterior insular parcel, continuing the interoceptive " +
      "territory along the Sylvian depth." },
};

const GROUPS = {
  all:      { label: "All of it", blurb: "every curated sensorimotor area",
    title: "The sensorimotor system",
    desc: "Everything this page curates at once: primary motor cortex, the " +
      "four strips of S1, the premotor fields, the medial-wall motor areas, " +
      "S2 and the operculum, area 5, and the insula. Click any coloured " +
      "area, or pick a group above, to narrow the story." },
  m1:       { label: "M1", blurb: "primary motor cortex, area 4",
    title: "M1, primary motor cortex",
    desc: "One area, 4, on the front bank of the central sulcus: the main " +
      "output map of movement. Its layer 5 neurons, the largest in cortex, " +
      "run to the spinal cord down the corticospinal tract, most crossing " +
      "at the base of the brainstem to drive the opposite side of the " +
      "body." },
  s1:       { label: "S1", blurb: "primary somatosensory cortex: 3a, 3b, 1, 2",
    title: "S1, primary somatosensory cortex",
    desc: "Four narrow strips in functional order along the back bank of " +
      "the central sulcus. 3a hears muscle stretch, 3b takes raw touch " +
      "from the thalamus, 1 builds texture and motion, 2 assembles shape " +
      "and grasp. Click a strip, or walk them in order from the prose " +
      "below." },
  premotor: { label: "Premotor", blurb: "lateral premotor areas and 55b",
    title: "Premotor cortex",
    desc: "The lateral area 6 fields that select and prepare movements " +
      "before M1 fires: dorsal fields for reaching, ventral for grasp and " +
      "mouth, and 55b, the odd one out, wired into the language network." },
  medial:   { label: "SMA & cingulate", blurb: "medial motor areas",
    title: "The medial wall: SMA and cingulate motor areas",
    desc: "The motor fields hidden between the hemispheres, where " +
      "self-initiated action starts: SMA sequencing movement, pre-SMA " +
      "choosing it, the eye field SCEF, and the cingulate motor areas " +
      "that weigh motivation and effort. One hemisphere is hidden so you " +
      "can see the wall itself." },
  s2:       { label: "S2 & operculum", blurb: "secondary somatosensory territory",
    title: "S2 and the operculum",
    desc: "A second, coarser touch map, tucked into the deep groove above " +
      "your ear. OP1 is where touch from both sides of the body meets, " +
      "OP4 helps link what you feel to how you move your hand and mouth, " +
      "and area 43 holds the mouth and tongue's corner of the map." },
  parietal: { label: "Area 5", blurb: "superior parietal sensorimotor association",
    title: "Area 5, the limb-state ledger",
    desc: "Superior parietal cortex just behind S1, keeping a running " +
      "account of where your limbs are: 5m and 5mv on the medial side " +
      "feed the medial-wall motor system, 5L feeds reaching. This is " +
      "where touch and position become guidance." },
  insula:   { label: "Insula", blurb: "the insular lobe: body state, salience, and a second body map",
    title: "The insula",
    desc: "The buried island of cortex carrying the body's internal " +
      "state. Signals climb from the granular posterior fields (Ig, PoI1, " +
      "PoI2) through MI to the anterior divisions (AVI, AAIC), from raw " +
      "temperature and pain-related input toward feeling, salience, and " +
      "autonomic response." },
  every:    { label: "Every area", blurb: "all 360 HCP-MMP1 parcels",
    title: "Every area of the human cortex",
    desc: "All 360 parcels of HCP-MMP1, coloured for distinctness rather " +
      "than meaning. Hover or tap any of them for its name; click for " +
      "its card, with the area's lobe, neighbourhood, and what that " +
      "territory does." },
};

/* Distinct hues for the full 360-parcel mode: the same generated spacing the
 * tract page uses for its cortical tint, so the two pages agree, and stated
 * as generated rather than passed off as the paper's palette. */
function hue360(v) {
  const h = (v * 0.6180339887) % 1, s = 0.55, l = 0.55;
  const f = (n) => {
    const k = (n + h * 12) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

/* "L_3b_ROI" -> "3b", or null for anything outside the naming scheme. */
function areaCode(regionName) {
  const m = /^[LR]_(.+)_ROI$/.exec(regionName || "");
  return m ? m[1] : null;
}

function hex3(hex) {
  const c = parseInt(hex.slice(1), 16);
  return [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
}

export async function mountSomatotopy(el) {
  const mount = el.querySelector("[data-mount]");
  const status = el.querySelector("[data-status]");
  if (!mount) return;

  const { db, sets } = await loadSurfaceLabels();
  const glasser = sets.glasser;

  /* The full-atlas name book: every parcel's spelled-out name, lobe, and
     cortex neighbourhood, from the Glasser 2016 companion region list.
     Optional on purpose: if it fails to load, cards fall back to atlas
     codes rather than taking the page down. */
  let names = null;
  try {
    const r = await fetch("area-names.json");
    if (r.ok) names = await r.json();
  } catch (e) { /* fall back to raw atlas codes */ }

  /* Per hemisphere: numeric label -> area code, and back. Built from the
     per-hemisphere name tables; if those tables were ever merged again this
     would silently disagree between hemispheres, so the build asserts the
     codes resolve to the same numbers on both sides, true for HCP-MMP1,
     where L and R share numbering by construction. */
  const codeOf = {}, labelOf = {};
  for (const h of ["L", "R"]) {
    codeOf[h] = {}; labelOf[h] = {};
    for (const [num, name] of Object.entries(glasser.meta.regions[h])) {
      const code = areaCode(name);
      if (!code) continue;
      codeOf[h][num] = code;
      labelOf[h][code] = +num;
    }
  }
  for (const code of Object.keys(PARCELS)) {
    if (labelOf.L[code] == null || labelOf.R[code] == null) {
      throw new Error(`atlas is missing area ${code}`);
    }
    if (labelOf.L[code] !== labelOf.R[code]) {
      throw new Error(`area ${code} has different labels per hemisphere`);
    }
  }

  const stage = surfaceStage(el, mount, { viewDistance: 295 });
  const hemis = await loadHemispheres(stage.scene, db.surface.mesh);
  /* The cerebellum rides along from the tract page's mesh, unlabelled
     here but present, because a brain without one looks amputated. It
     fades with the cortex in every ghost mode. */
  let cereb = null;
  loadGlb("rest.glb").then((m) => {
    /* rest.glb is the tract page's whole inner mass. Only its posterior
       fossa portion is wanted here, so triangles outside a cerebellum plus
       brainstem envelope are dropped: a display silhouette, clipped by
       coordinates, not an atlas segmentation, and never pickable. */
    const geo = m.geometry;
    const idx = geo.index.array;
    const pos = geo.attributes.position;
    const keep = [];
    const inFossa = (x, y, z) =>
      (y < -38 && z < -2) || (y < -16 && z < -16 && Math.abs(x) < 24);
    for (let f = 0; f < idx.length; f += 3) {
      let cx = 0, cy = 0, cz = 0;
      for (let e = 0; e < 3; e++) {
        cx += pos.getX(idx[f + e]);
        cy += pos.getY(idx[f + e]);
        cz += pos.getZ(idx[f + e]);
      }
      if (inFossa(cx / 3, cy / 3, cz / 3)) {
        keep.push(idx[f], idx[f + 1], idx[f + 2]);
      }
    }
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute("position", pos);
    g2.setAttribute("normal", geo.attributes.normal);
    g2.setIndex(keep);
    cereb = new THREE.Mesh(g2, new THREE.ShaderMaterial({
      uniforms: {
        tint: { value: new THREE.Color(0x3d6a9e) },
        power: { value: 2.2 },
        strength: { value: 0.3 },
      },
      vertexShader: rimKit.material.vertexShader,
      fragmentShader: rimKit.material.fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    }));
    cereb.userData.fossa = true;
    cereb.visible = false;
    stage.scene.add(cereb);
    /* the ghost may already be on when this arrives; join it at the
       current fade */
    applySurfOpacity(hemis.L.obj.material.opacity);
  }).catch(() => { /* optional companion */ });
  for (const h of ["L", "R"]) {
    if (hemis[h].n !== glasser[h].length) {
      throw new Error(`${h}: mesh has ${hemis[h].n} vertices but the label ` +
        `block has ${glasser[h].length}`);
    }
  }
  stage.recentre();
  const rimKit = hologramRim(hemis);

  /* The cortical envelope as an ellipsoid fitted to the two hemispheres,
     for the cable shader: fibre-fan light fades out as it crosses this
     hull, so streamlines end at the brain instead of spiking past it.
     Display softening only; the geometry is drawn where the atlas puts
     it and the card caption says so. */
  hemis.L.geo.computeBoundingBox();
  hemis.R.geo.computeBoundingBox();
  const hullBox = hemis.L.geo.boundingBox.clone()
    .union(hemis.R.geo.boundingBox);
  const hullC = hullBox.getCenter(new THREE.Vector3());
  const hullA = hullBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);

  /* Boundary lines, built once per scope. The full 360-parcel net is faint
     context; the curated set gets brighter borders. */
  const wanted = new Set(Object.keys(PARCELS).map((c) => labelOf.L[c]));
  const lines = { group: {}, all: {} };
  for (const h of ["L", "R"]) {
    lines.all[h] = boundaryLines(hemis[h], glasser[h], null,
      { opacity: 0.16, lift: 0.3 });
    lines.group[h] = boundaryLines(hemis[h], glasser[h], wanted,
      { opacity: 0.55, lift: 0.4 });
    hemis[h].obj.add(lines.all[h], lines.group[h]);
  }

  /* Bloom joins the light modes: real post-processing glow around the
     pulses, markers and rims whenever cables, walks or the deep view are
     on screen, plain rendering otherwise. The threshold sits above the
     cables' resting brightness on purpose: rest stays matte and only the
     moving light blooms. */
  let bloomOn = false;
  function syncBloom() {
    bloomOn = inside || conn || !!walk;
    if (bloomOn) {
      stage.enableBloom({ strength: 0.3, radius: 0.15, threshold: 0.9 })
        .then(() => stage.setBloom(bloomOn))
        .catch(() => {});
    } else {
      stage.setBloom(false);
    }
  }

  /* One camera-glide timeline at a time; a new destination replaces the
     old glide rather than fighting it. */
  let camTl = null;
  function glideTargetTo(c, dur) {
    if (!c) return;
    if (camTl) camTl.stop();
    camTl = timeline({ onTick: () => stage.loop.once() });
    camTl.to(stage.controls.target, { x: c.x, y: c.y, z: c.z },
      { dur: dur || 1.0, onUpdate: () => stage.controls.update() });
    camTl.play();
  }
  function resetTarget() {
    if (camTl) camTl.stop();
    stage.controls.target.copy(stage.centre);
    stage.controls.update();
    stage.loop.once();
  }

  const q0 = new URLSearchParams(location.search);
  const pickQ = (key, allowed, dflt) =>
    allowed.includes(q0.get(key)) ? q0.get(key) : dflt;
  const wantGroup = q0.get("areas");
  let group = GROUPS[wantGroup] ? wantGroup : "all";
  let shown = pickQ("show", ["both", "L", "R"], "both");
  let outlines = pickQ("lines", ["group", "all", "off"], "off");
  let view = pickQ("view", ["left", "right", "top", "front", "back"], "left");
  let picked = null, why = null, inside = false, conn = false;
  let walk = null;        /* { chain, stage } while a signal walk runs */
  let walkLit = null;     /* Map: label number -> brightness */
  let bodyView = "off";   /* off | winner | stability */
  let bodymap = null, bodyVals = null, bodyLoading = false;

  /* Deep links: the whole state of the map lives in the address. ?area=4
     selects area 4 across both hemispheres; ?area=LIPv&hemi=L selects one
     side of a parcel outside the curated set and switches to the full atlas
     so the linked area is actually coloured; ?areas=every shares the
     all-brain view; show, view and lines carry the rest of the controls.
     The address bar and the page title follow every change, so whatever is
     on screen can be bookmarked or shared as is. */
  const wantArea = q0.get("area");
  if (wantArea) {
    const code = Object.keys(labelOf.L).find(
      (c) => c.toLowerCase() === wantArea.toLowerCase());
    if (code) {
      const wh = q0.get("hemi") === "L" ? "L"
        : q0.get("hemi") === "R" ? "R" : null;
      picked = PARCELS[code] ? { code, hemi: wh }
        : { code, hemi: wh,
            raw: glasser.meta.regions[wh || "L"][labelOf.L[code]] };
      if (!PARCELS[code]) group = "every";
    }
  }
  /* The all-brain view is its own destination, so it gets its own heading
     and title rather than borrowing the sensorimotor ones. */
  const PAGE_TITLE = document.title;
  const EVERY_TITLE = "Every area of the human cortex";
  const INSIDE_TITLE = "Deep structures of the human brain";
  const INSIDE_LEDE = "You are under the cortex now, with the machinery " +
    "the surface hides. <b>Tap a coloured structure to meet it</b>, then " +
    "press Show connections to see measured cables, or Back to the " +
    "surface to come up.";
  const h1El = document.querySelector("h1");
  const ledeEl = document.querySelector(".lede");
  const H1_HTML = h1El ? h1El.innerHTML : "";
  const LEDE_HTML = ledeEl ? ledeEl.innerHTML : "";
  const EVERY_LEDE = "The complete HCP-MMP1 parcellation, all 360 areas of " +
    "one brain: <b>click any part of the cortex and it tells you what you " +
    "hit</b>.";
  /* the user's chosen surface opacity in percent, null until they touch
     a fader; mode switches reset it because they reset the opacity */
  let surfShare = null;
  function syncAddress() {
    const everything = group === "every";
    if (h1El) {
      h1El.innerHTML = inside ? INSIDE_TITLE
        : everything ? EVERY_TITLE : H1_HTML;
    }
    if (ledeEl) {
      ledeEl.innerHTML = inside ? INSIDE_LEDE
        : everything ? EVERY_LEDE : LEDE_HTML;
    }
    const q = new URLSearchParams();
    if (group !== "all") q.set("areas", group);
    if (picked && picked.code) {
      q.set("area", picked.code);
      if (picked.hemi) q.set("hemi", picked.hemi);
    }
    if (picked && picked.deep) q.set("deep", picked.deep);
    if (inside) q.set("inside", "1");
    if (conn) q.set("conn", "1");
    if (walk) q.set("walk", walk.chain.id);
    if (bodyView !== "off") q.set("map", bodyView);
    if (skullOn) q.set("skull", "1");
    /* the surface fader is part of the view: once the user sets it, the
       address carries it, so a shared link reproduces their opacity */
    if (surfShare != null) q.set("surf", surfShare);
    if (shown !== "both") q.set("show", shown);
    if (view !== "left") q.set("view", view);
    if (outlines !== "off") q.set("lines", outlines);
    const qs = q.toString();
    history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
    const P = picked && picked.code && PARCELS[picked.code];
    document.title = !picked
      ? (inside ? `${INSIDE_TITLE} | Cortex map`
         : everything ? `${EVERY_TITLE} | Cortex map` : PAGE_TITLE)
      : picked.cereb
        ? "Cerebellum | Cortex map"
      : picked.mark
        ? `${picked.mark.name} | Deep structures`
      : picked.deep
        ? `${DEEP[picked.deep.slice(0, -3)].name} | Deep structures`
        : P ? `${P.name} | Cortex map`
            : `Area ${picked.code}, HCP-MMP1 | Cortex map`;
  }

  function activeCodes() {
    if (group === "every") return [];
    return Object.keys(PARCELS)
      .filter((c) => group === "all" || PARCELS[c].group === group);
  }

  function paint() {
    const everything = group === "every";
    const active = new Set(activeCodes().map((c) => labelOf.L[c]));
    const sel = picked && picked.code ? labelOf.L[picked.code] : null;
    let painted = 0;
    for (const h of ["L", "R"]) {
      const H = hemis[h];
      H.obj.visible = shown === "both" ||
        (shown === "L" && h === "L") || (shown === "R" && h === "R");
      const lab = glasser[h];
      for (let i = 0; i < H.n; i++) {
        const v = lab[i];
        let c;
        if (v === 0) {
          c = WALL;
        } else if (walkLit) {
          const bright = walkLit.get(v);
          if (bright) {
            painted++;
            const base = codeOf[h][v] && PARCELS[codeOf[h][v]]
              ? hex3(PARCELS[codeOf[h][v]].color) : hue360(v);
            c = [base[0] * bright, base[1] * bright, base[2] * bright];
          } else {
            c = [GREY[0] * 0.4, GREY[1] * 0.4, GREY[2] * 0.4];
          }
        } else if (bodyView !== "off" && bodyVals) {
          const bl = bodyVals[h].lab[i];
          if (!bl) {
            c = WALL;
          } else if (bodyView === "winner") {
            painted++;
            const base = hex3(MOVES[bl - 1][1]);
            const conf = Math.min(1, bodyVals[h].margin[i] / 30);
            const mix = 0.35 + 0.65 * conf;
            c = [base[0] * mix + GREY[0] * (1 - mix),
                 base[1] * mix + GREY[1] * (1 - mix),
                 base[2] * mix + GREY[2] * (1 - mix)];
          } else {
            painted++;
            const u = bodyVals[h].stab[i] / 100;
            c = [0.16 + 0.74 * u, 0.22 + 0.48 * u, 0.55 - 0.30 * u];
          }
        } else if (everything) {
          painted++;
          c = hue360(v);
          if (sel != null && v !== sel) {
            c = [c[0] * 0.22 + GREY[0] * 0.45, c[1] * 0.22 + GREY[1] * 0.45,
                 c[2] * 0.22 + GREY[2] * 0.45];
          }
        } else if (sel != null && v === sel && !active.has(v)) {
          painted++;
          c = hue360(v);
        } else if (active.has(v)) {
          painted++;
          c = hex3(PARCELS[codeOf[h][v]].color);
          if (sel != null && v !== sel) {
            c = [c[0] * 0.45 + GREY[0] * 0.4, c[1] * 0.45 + GREY[1] * 0.4,
                 c[2] * 0.45 + GREY[2] * 0.4];
          }
        } else {
          c = sel != null
            ? [GREY[0] * 0.55, GREY[1] * 0.55, GREY[2] * 0.55] : GREY;
        }
        H.col[i * 3] = c[0]; H.col[i * 3 + 1] = c[1]; H.col[i * 3 + 2] = c[2];
      }
      H.geo.attributes.color.needsUpdate = true;
      lines.all[h].visible = outlines === "all" ||
        (everything && outlines !== "off");
      lines.group[h].visible = !everything && outlines !== "off";
    }
    renderLegend();
    renderInfo();
    renderCard();
    syncAddress();
    stage.loop.once();
  }

  const infoEl = el.querySelector("[data-sinfo]");
  function renderInfo() {
    if (!infoEl) return;
    infoEl.innerHTML = `<span class="pick">Click a coloured area, or a grey ` +
      `one, to see what it is.</span>`;
  }

  /* The parcel legend doubles as keyboard access: every area in the current
     scope is a real button, so the map is selectable without aiming a
     pointer at a sulcus. */
  const legendEl = el.querySelector("[data-legend]");
  const asideEl = el.querySelector("aside.side");
  function renderLegend() {
    if (!legendEl) return;
    if (bodyView === "winner") {
      if (asideEl) asideEl.hidden = false;
      legendEl.innerHTML = MOVES.map(([nm, col]) =>
        `<span class="lg" style="cursor:default">` +
        `<s style="background:${col}"></s><span>${nm}</span></span>`)
        .join("");
      return;
    }
    if (asideEl) asideEl.hidden = group === "every";
    if (group === "every") {
      legendEl.innerHTML = "";
      return;
    }
    legendEl.innerHTML = activeCodes().map((c) =>
      `<button type="button" class="lg" data-code="${c}"` +
      ` aria-pressed="${!!picked && picked.code === c && !picked.hemi}">` +
      `<s style="background:${PARCELS[c].color}"></s>` +
      `<span>${c}</span></button>`).join("");
  }
  if (legendEl) {
    legendEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-code]");
      if (!b) return;
      const code = b.dataset.code;
      picked = (picked && picked.code === code && !picked.hemi)
        ? null : { code, hemi: null };
      why = null;
      if (conn) updateConn();
      paint();
    });
  }

  const cardEl = el.querySelector("[data-card]");
  /* The card boots like a holopanel and a light laps its border whenever a
     new area lands, per the scifi-ui grammar; both no-op under reduced
     motion inside the vendored module. */
  let lastPickKey = null;
  function cardFx() {
    const key = picked
      ? (picked.mark ? `mark:${picked.mark.id}`
         : picked.deep || `${picked.code}|${picked.hemi || ""}`)
      : (walk ? `walk:${walk.chain.id}:${walk.stage}` : `g:${group}`);
    if (key === lastPickKey) return;
    const first = lastPickKey === null;
    lastPickKey = key;
    if (first) return;
    cardEl.classList.remove("is-in");
    void cardEl.offsetWidth;
    cardEl.classList.add("is-in");
    if (window.holoScout) window.holoScout.runPanelLap(cardEl);
  }
  /* On a phone the top-left corner belongs to what you picked: the
     region's name, the card's stat line under it, and a jump button
     down to the full description. The chip mirrors the card after
     every render, so every pick kind (area, deep structure, marker,
     cerebellum, walk) is covered by the card's own wording. */
  let pickLab = null;
  function updatePickLab() {
    if (!pickLab || !cardEl) return;
    const h3 = cardEl.querySelector("h3");
    const side = cardEl.querySelector("p.side");
    const has = !!(picked || walk) && !!h3;
    if (!has) {
      pickLab.hidden = true;
      mount.classList.remove("haspick");
      return;
    }
    pickLab.querySelector("b").textContent = h3.textContent;
    /* the stat line breaks after the hemisphere, so the kind of thing
       you picked (deep structure, M1, 1,562 vertices) reads on its own
       row rather than running off the edge of a phone */
    const bits = (side ? side.textContent : "").split("\u00b7");
    pickLab.querySelector("span.pk1").textContent = (bits[0] || "").trim();
    pickLab.querySelector("span.pk2").textContent =
      bits.slice(1).join("\u00b7").trim();
    pickLab.hidden = false;
    mount.classList.add("haspick");
  }
  function renderCard() {
    renderCardInner();
    updatePickLab();
  }
  function renderCardInner() {
    if (!cardEl) return;
    cardFx();
    if (walk) {
      const c = walk.chain;
      const last = walk.stage >= c.stages.length - 1;
      cardEl.innerHTML =
        `<h3>${c.name}</h3>` +
        `<p class="side">Signal walk &middot; stage ${walk.stage + 1} ` +
        `of ${c.stages.length}</p>` +
        `<p>${c.story}</p>` +
        (last && c.never && c.never.length
          ? `<p><b>What this never claims.</b> ${c.never.join(" ")}</p>` : "") +
        `<p class="badge">${c.citations.map((x) => x.ref).join(" &middot; ")}` +
        `</p>`;
      return;
    }
    if (picked && picked.cereb) {
      /* the fossa silhouette answers a tap honestly: what it is, and
         what it is not */
      cardEl.innerHTML =
        `<h3>Cerebellum</h3>` +
        `<p class="side">Companion silhouette</p>` +
        `<p>The little brain: more neurons than the rest of the brain ` +
        `combined, most of them tiny granule cells. It takes a copy of ` +
        `every motor command, predicts the sensory outcome, and returns ` +
        `corrections to cortex through the thalamus. The ` +
        `cerebro-cerebellar loop signal walk plays that circuit.</p>` +
        `<p class="badge">What you tapped is a display silhouette ` +
        `clipped from the site's inner-mass mesh so the brain does not ` +
        `look amputated: real geometry, not an atlas segmentation, so ` +
        `no atlas parcels can be reported here.</p>`;
      return;
    }
    if (picked && picked.mark) {
      const M = picked.mark;
      cardEl.innerHTML =
        `<h3>${M.name}</h3>` +
        `<p class="side">Approximate position &middot; ` +
        `${M.bilateral ? "bilateral" : "near the midline"}</p>` +
        `<p>${M.one_liner}</p>` +
        `<p class="badge">Association &middot; approximate literature ` +
        `coordinate (${M.source.ref}) &middot; never a diagnostic ` +
        `position</p>`;
      return;
    }
    if (picked && picked.deep) {
      const dcode = picked.deep.slice(0, -3);
      const D = DEEP[dcode];
      const dside = picked.deep.endsWith("-lh") ? "Left" : "Right";
      const ids = DEEP_BUNDLES[dcode] || [];
      const cable = !conn ? ""
        : ids.length
          ? `<p><b>Measured cables.</b> ${ids.join(", ")}: the bundles ` +
            `this atlas names as ending here. Diffusion streamlines are ` +
            `undirected, so to and from cannot be told apart; the moving ` +
            `light is a guide for the eye, not a direction claim.</p>`
          : `<p><b>Measured cables.</b> No bundle in this atlas ends here ` +
            `by name; this structure's pathways sit below the atlas's ` +
            `resolution, and borrowing a neighbour's cable would lie.</p>`;
      cardEl.innerHTML = (why ? `<p class="why">${why}</p>` : "") +
        `<h3><s style="background:${D.color}"></s>${D.name}</h3>` +
        `<p class="side">${dside} hemisphere &middot; deep structure</p>` +
        `<p>${D.text}</p>` + cable +
        `<p><a href="https://amyleesterling.github.io/human-brain/region.html?id=${dcode}" target="_blank" ` +
        `rel="noopener">Open the full ${D.name} page &#8599;</a></p>` +
        `<p class="badge">Atlas &middot; Melbourne Subcortex Atlas &middot; ` +
        `Tian et&nbsp;al., <i>Nat Neurosci</i> 2020 &middot; ` +
        `&gt;1,000 adults</p>`;
      return;
    }
    if (!picked && bodyView !== "off" && bodymap) {
      cardEl.innerHTML =
        `<h3>The measured body map</h3>` +
        `<p class="side">Measured &middot; n = 62 &middot; OpenNeuro ` +
        `ds004044 &middot; CC0</p>` +
        `<p>${bodyView === "winner"
          ? "Each vertex wears the colour of the movement that drove it " +
            "hardest across 62 adults, computed from the dataset's own " +
            "shipped per-subject maps. Washed-out colour is the honest " +
            "part: it means the winner barely beat the runner-up, because " +
            "body parts overlap here rather than owning fenced plots."
          : "How reliable the winner is: the share of the 62 individuals " +
            "whose own strongest response agrees with the group winner. " +
            "Warm is stable across people; cool means individuals " +
            "disagree, and a group map should say so."}</p>` +
        `<p>This is a movement task map, an efferent plus afferent ` +
        `sensorimotor map, not pure touch. Click the cortex to read one ` +
        `spot's winner, margin and stability.</p>` +
        `<p class="badge">Measured &middot; Ma et&nbsp;al., <i>Sci Data</i> ` +
        `2022 &middot; scripts/build_bodymap.py</p>`;
      return;
    }
    if (!picked && inside) {
      cardEl.innerHTML =
        `<h3>Deep structures</h3>` +
        `<p class="side">Melbourne Subcortex Atlas &middot; ` +
        `&gt;1,000 brains</p>` +
        `<p>The cortex is now a sparse hologram, and beneath it the deep ` +
        `machinery: the thalamus, the basal ganglia (caudate, putamen, ` +
        `pallidum), the hippocampus, the amygdala and the accumbens. Tap ` +
        `any of them.</p>` +
        `<p>Midbrain and brainstem nuclei, the periaqueductal grey, red ` +
        `nucleus and substantia nigra among them, have no trustworthy ` +
        `public mesh atlas at this scale, so they stay described in text ` +
        `rather than drawn. The cerebellum has its own mesh on the white ` +
        `matter page.</p>` +
        `<p class="badge">Atlas &middot; Melbourne Subcortex Atlas &middot; ` +
        `Tian et&nbsp;al., <i>Nat Neurosci</i> 2020</p>`;
      return;
    }
    if (!picked) {
      const G2 = GROUPS[group];
      const nArea = group === "every" ? 360 : activeCodes().length * 2;
      cardEl.innerHTML = (why ? `<p class="why">${why}</p>` : "") +
        `<h3>${G2.title}</h3>` +
        `<p class="side">${group === "every" ? "All 360 parcels"
          : `${nArea} areas across both hemispheres`}</p>` +
        `<p>${G2.desc}</p>` +
        `<p class="badge">Atlas &middot; HCP-MMP1 &middot; ` +
        `Glasser et&nbsp;al., <i>Nature</i> 2016 &middot; 210 adults</p>`;
      return;
    }
    const P = PARCELS[picked.code];
    const num = labelOf.L[picked.code] != null ? labelOf.L[picked.code] : null;
    const side = picked.hemi === "L" ? "Left hemisphere"
      : picked.hemi === "R" ? "Right hemisphere" : "Both hemispheres";
    const verts = num == null ? 0
      : ["L", "R"].reduce((s, h) => {
          let k = 0;
          const lab = glasser[h];
          for (let i = 0; i < lab.length; i++) if (lab[i] === num) k++;
          return s + k;
        }, 0);
    const A = names && names.areas && names.areas[picked.code];
    const G = A && names.groups && names.groups[A.group];
    const PR = names && names.projections && names.projections[picked.code];
    const whyLine = why ? `<p class="why">${why}</p>` : "";
    let cables = "";
    if (conn && areaTracts && areaTracts.areas[picked.code]) {
      const rec = areaTracts.areas[picked.code];
      const seen = [];
      for (const h of picked.hemi ? [picked.hemi] : ["L", "R"]) {
        for (const e of rec[h] || []) {
          if (!seen.some((x) => x.bundle === e.bundle)) seen.push(e);
        }
      }
      if (seen.length) {
        cables = `<p><b>Measured cables reaching this area.</b> ` +
          seen.map((e) =>
            `${e.bundle} (${Math.round(e.frac * 100)}%)`).join(", ") +
          `. Percentages are the share of each bundle's atlas streamlines ` +
          `ending within 6 mm of the parcel: proximity between two ` +
          `population atlases, not one person's wiring. Diffusion ` +
          `streamlines are undirected, so these cables cannot tell to ` +
          `from from; the moving light guides the eye along each cable ` +
          `and carries no direction claim. Where direction is stated in ` +
          `Axonal projections above, it comes from tracing studies. Fibre ` +
          `fans can reach past the ghost shell because the shell is the ` +
          `midthickness surface, which sits inside the brain's true outer ` +
          `boundary; the streamlines are drawn where the atlas puts them, ` +
          `with only their last few millimetres faded on screen so the ` +
          `tips read as endings rather than spikes.</p>`;
      }
    }
    if (P) {
      cardEl.innerHTML = whyLine +
        `<h3><s style="background:${P.color}"></s>${P.name}</h3>` +
        `<p class="side">${side} &middot; ${GROUPS[P.group].label} &middot; ` +
        `${fmt(verts)} vertices</p>` +
        `<p>${P.text}</p>` +
        (PR ? `<p><b>Axonal projections.</b> This area ${PR}</p>` : "") +
        cables +
        `<p class="badge">Atlas &middot; HCP-MMP1 &middot; ` +
        `Glasser et&nbsp;al., <i>Nature</i> 2016 &middot; 210 adults</p>`;
    } else if (A) {
      cardEl.innerHTML = whyLine +
        `<h3>${A.name}${A.name.includes(picked.code) ? ""
          : ` (${picked.code})`}</h3>` +
        `<p class="side">${side} &middot; ${A.lobe}` +
        `${G ? ` &middot; ${G.label}` : ""}</p>` +
        (G ? `<p>${G.blurb}</p>` : "") +
        cables +
        `<p class="badge">Atlas &middot; HCP-MMP1 &middot; ` +
        `Glasser et&nbsp;al., <i>Nature</i> 2016 &middot; name and ` +
        `neighbourhood from the atlas region list</p>`;
    } else {
      cardEl.innerHTML = whyLine +
        `<h3>${picked.raw || picked.code}</h3>` +
        `<p class="side">${side}</p>` +
        `<p>An HCP-MMP1 parcel outside this page's sensorimotor selection. ` +
        `It is real cortex with its own literature; this page just is not ` +
        `about it yet.</p>` +
        cables +
        `<p class="badge">Atlas &middot; HCP-MMP1 &middot; ` +
        `Glasser et&nbsp;al., <i>Nature</i> 2016</p>`;
    }
  }

  /* The name, right where the pointer is. A mouse gets it on hover; a tap
     pins it by the fingertip for a moment, because on a phone the detail
     card sits far below the canvas and a label you have to scroll to find
     is not a label. */
  const tip = document.createElement("div");
  tip.className = "brain-tip";
  tip.hidden = true;
  mount.style.position = "relative";
  mount.appendChild(tip);
  let tipTimer = 0;
  function labelFor(hemi, num) {
    const side = hemi === "L" ? "Left" : "Right";
    const code = codeOf[hemi][num];
    if (code && PARCELS[code]) {
      return { side, text: PARCELS[code].name, color: PARCELS[code].color };
    }
    const A = code && names && names.areas && names.areas[code];
    if (A) {
      const t = A.name.includes(code) ? A.name : `${A.name} (${code})`;
      return { side, text: t, color: null };
    }
    return { side, text: glasser.meta.regions[hemi][num] || `label ${num}`,
             color: null };
  }
  function showTip(hemi, num, x, y, pin) {
    const L = labelFor(hemi, num);
    tip.innerHTML = (L.color ? `<s style="background:${L.color}"></s>` : "") +
      `<b>${L.side}</b> ${L.text}`;
    tip.style.left = `${x}px`;
    tip.style.top = `${Math.max(y, 44)}px`;
    tip.hidden = false;
    clearTimeout(tipTimer);
    if (pin) tipTimer = setTimeout(() => { tip.hidden = true; }, 2600);
  }
  function hideTip() {
    clearTimeout(tipTimer);
    tip.hidden = true;
  }
  attachVertexHover(stage, hemis, (h) => {
    if (inside) { hideTip(); return; }
    if (!h) { hideTip(); return; }
    const num = glasser[h.hemi][h.vertex];
    if (num === 0) { hideTip(); return; }
    showTip(h.hemi, num, h.x, h.y, false);
  });

  attachVertexPicker(stage, hemis, ({ hemi, vertex, x, y }) => {
    if (walk) stopWalk();
    if (inside) return;
    why = null;
    const num = glasser[hemi][vertex];
    if (num === 0) { picked = null; hideTip(); paint(); return; }
    showTip(hemi, num, x, y, true);
    const code = codeOf[hemi][num];
    picked = code && PARCELS[code]
      ? { code, hemi }
      : { code: code || String(num), hemi,
          raw: glasser.meta.regions[hemi][num] || `label ${num}` };
    if (conn) updateConn();
    if (bodyView !== "off" && bodyVals) {
      const bv = bodyVals[hemi];
      if (bv.lab[vertex]) {
        why = `At this spot the winning movement is ` +
          `<b>${MOVES[bv.lab[vertex] - 1][0]}</b>, margin ` +
          `${(bv.margin[vertex] / 10).toFixed(1)} t over the runner-up, ` +
          `stable in ${bv.stab[vertex]} of 100 individuals.`;
      } else {
        why = "No measured coverage at this vertex (medial wall or below " +
          "threshold).";
      }
    }
    paint();
    const r = mount.getBoundingClientRect();
    ringsAt(r.left + x, r.top + y);
  });

  /* The full-atlas toggle lives on the canvas itself. The same mode exists
     as the last tab of the group row, but that row sits below the fold on a
     phone; a map that can show all 360 areas should say so where you are
     already looking. */
  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = "allbtn";
  function syncAllBtn() {
    const on = group === "every";
    allBtn.textContent = on ? "Back to the sensorimotor map"
                            : "Show all 360 areas";
    allBtn.setAttribute("aria-pressed", String(on));
  }
  function syncTab(rowSel, val) {
    el.querySelectorAll(`${rowSel} [data-k]`).forEach((x) =>
      x.setAttribute("aria-selected", String(x.dataset.k === val)));
  }
  const syncGroupTabs = () => syncTab("[data-sgroup]", group);
  allBtn.addEventListener("click", () => {
    group = group === "every" ? "all" : "every";
    picked = null;
    /* seeing all 360 areas means looking AT the surface: the fader goes
       to fully solid so the paint is the point */
    if (group === "every" && !inside) {
      setGhost(0);
      syncHudFade();
    }
    syncGroupTabs();
    syncAllBtn();
    paint();
  });
  /* The top HUD is the same dock idea as the bottom: a flex row with
     the brains chip in the left cell and the mode buttons in the right,
     so on a narrow canvas they stack instead of colliding. */
  const dockT = document.createElement("div");
  dockT.className = "dockt";
  mount.appendChild(dockT);
  const dockTL = document.createElement("div");
  dockTL.className = "docktl";
  dockT.appendChild(dockTL);
  pickLab = document.createElement("div");
  pickLab.className = "picklab";
  pickLab.hidden = true;
  pickLab.innerHTML = '<b></b><span class="pk1"></span>' +
    '<span class="pk2"></span>' +
    '<button type="button" class="pickjump" data-pickjump>' +
    "Read the full story &darr;</button>";
  dockTL.appendChild(pickLab);
  pickLab.querySelector("[data-pickjump]").addEventListener("click", () => {
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth",
        block: "start" });
    }
  });
  updatePickLab();
  const btnStack = document.createElement("div");
  btnStack.className = "btnstack";
  dockT.appendChild(btnStack);
  /* the stack folds away behind a small toggle, which matters most on a
     phone where the buttons sit over the brain */
  const hudTog = document.createElement("button");
  hudTog.type = "button";
  hudTog.className = "hudtog";
  hudTog.innerHTML = "&#9662;";
  hudTog.setAttribute("aria-label", "Collapse the controls");
  hudTog.setAttribute("aria-expanded", "true");
  btnStack.appendChild(hudTog);
  /* Only the first visible button steps aside for the caret; every row
     below keeps the full width, flush right with the caret's edge. */
  function syncCaret() {
    let first = true;
    for (const b of btnStack.children) {
      if (b === hudTog || b.tagName !== "BUTTON") continue;
      const vis = !b.hidden;
      b.style.marginRight = vis && first ? "34px" : "";
      if (vis) first = false;
    }
  }
  /* pointerdown, not click: the ring lands on the element under the
     finger at press time, immune to layout shifting mid-click */
  btnStack.addEventListener("pointerdown", (e) => {
    const bp = e.target.closest("button");
    if (!bp) return;
    bp.classList.remove("pressed");
    void bp.offsetWidth;
    bp.classList.add("pressed");
    setTimeout(() => bp.classList.remove("pressed"), 450);
  });
  hudTog.addEventListener("click", () => {
    const open = btnStack.classList.toggle("collapsed") === false;
    hudTog.classList.toggle("closed", !open);
    hudTog.setAttribute("aria-label",
      open ? "Collapse the controls" : "Expand the controls");
    hudTog.setAttribute("aria-expanded", String(open));
  });
  btnStack.appendChild(allBtn);
  syncAllBtn();

  /* The bottom HUD is one flex dock rather than a pile of absolutely
     positioned chips: a unit joins the flow when it appears and gives
     its space back when it hides, so nothing can ever overlap. Left
     cell holds the fader and fold label, right cell the conn and walk
     chips, and full-width units (skull chip, hint) span the column. */
  const dockB = document.createElement("div");
  dockB.className = "dockb";
  const dockRow = document.createElement("div");
  dockRow.className = "dockrow";
  const dockL = document.createElement("div");
  dockL.className = "dockl";
  const dockR = document.createElement("div");
  dockR.className = "dockr";
  dockRow.appendChild(dockL);
  dockRow.appendChild(dockR);
  dockB.appendChild(dockRow);
  mount.appendChild(dockB);

  /* ---- the HUD area ledger -------------------------------------------
     A mathematical representation of the screen each unit holds. For
     unit i with layout box w_i x h_i on a canvas of W x H, its share is

        a_i = (w_i * h_i) / (W * H)

     and the ledger keeps every a_i current across relayouts. When the
     flex layout moves a unit, the offset s from its old visual box to
     its new layout box is not tweened by guesswork: it is integrated as
     a critically damped spring,

        s'' = -omega^2 s - 2 omega s'   (omega = 14 rad/s)

     the unique damping that reaches rest fastest with no overshoot. The
     area differential dA = a_new - a_old that a unit gains or loses on
     a transition is emitted as particles, count ~ sqrt(|dA|): a unit
     claiming screen draws sparks inward across its border, one ceding
     screen sheds them outward, so the ledger's flux is what you see. */
  const ledger = new Map();
  let ledgerRAF = 0, ledgerT = 0;
  function areaFlux(el, r, dA) {
    if (REDUCED || Math.abs(dA) < 400) return;
    const n = Math.max(2, Math.min(14, Math.round(Math.sqrt(Math.abs(dA)) / 9)));
    const grow = dA > 0;
    for (let k = 0; k < n; k++) {
      const d = document.createElement("i");
      d.className = grow ? "sweepdot dotin" : "sweepdot";
      const edge = Math.random();
      let px, py, nx, ny;
      if (edge < 0.25) {
        px = r.left + Math.random() * r.width; py = r.top; nx = 0; ny = -1;
      } else if (edge < 0.5) {
        px = r.left + Math.random() * r.width; py = r.bottom; nx = 0; ny = 1;
      } else if (edge < 0.75) {
        px = r.left; py = r.top + Math.random() * r.height; nx = -1; ny = 0;
      } else {
        px = r.right; py = r.top + Math.random() * r.height; nx = 1; ny = 0;
      }
      const dist = 10 + Math.random() * 16;
      if (grow) {
        d.style.left = `${(px + nx * dist).toFixed(1)}px`;
        d.style.top = `${(py + ny * dist).toFixed(1)}px`;
        d.style.setProperty("--dx", `${(-nx * dist).toFixed(1)}px`);
        d.style.setProperty("--dy", `${(-ny * dist).toFixed(1)}px`);
      } else {
        d.style.left = `${px.toFixed(1)}px`;
        d.style.top = `${py.toFixed(1)}px`;
        d.style.setProperty("--dx", `${(nx * dist).toFixed(1)}px`);
        d.style.setProperty("--dy", `${(ny * dist).toFixed(1)}px`);
      }
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 650);
    }
  }
  function hudSpring() {
    if (REDUCED) {
      for (const [el, st] of ledger) {
        st.s.x = st.s.y = 0; st.v.x = st.v.y = 0;
        el.style.transform = "";
      }
      return;
    }
    if (ledgerRAF) return;
    ledgerT = performance.now();
    const t0 = ledgerT;
    const OMEGA = 14;
    const tick = (t) => {
      const dt = Math.min(0.05, Math.max(0.001, (t - ledgerT) / 1000));
      ledgerT = t;
      /* a spring is a transition, never a state: if the tab is throttled
         and frames stop coming, snap to rest rather than freeze with a
         transform applied, which would reintroduce the very overlap the
         dock exists to prevent */
      const expired = t - t0 > 1200;
      let live = false;
      for (const [el, st] of ledger) {
        if (!st.vis || (!st.s.x && !st.s.y)) continue;
        for (const ax of ["x", "y"]) {
          const acc = -OMEGA * OMEGA * st.s[ax] - 2 * OMEGA * st.v[ax];
          st.v[ax] += acc * dt;
          st.s[ax] += st.v[ax] * dt;
        }
        if (expired ||
            (Math.abs(st.s.x) < 0.4 && Math.abs(st.s.y) < 0.4 &&
             Math.abs(st.v.x) < 2 && Math.abs(st.v.y) < 2)) {
          st.s.x = st.s.y = 0; st.v.x = st.v.y = 0;
          el.style.transform = "";
        } else {
          el.style.transform =
            `translate(${st.s.x.toFixed(2)}px, ${st.s.y.toFixed(2)}px)`;
          live = true;
        }
      }
      ledgerRAF = live ? requestAnimationFrame(tick) : 0;
    };
    ledgerRAF = requestAnimationFrame(tick);
  }
  function hudRelayout() {
    syncCaret();
    const units = [
      ...dockT.querySelectorAll(".nbrains, .picklab, .btnstack"),
      ...dockB.querySelectorAll(".hudfade, .foldlab, .hint")];
    const before = new Map();
    for (const [el, st] of ledger) {
      if (st.vis) before.set(el, el.getBoundingClientRect());
    }
    for (const el of units) el.style.transform = "";
    const total = Math.max(1, mount.clientWidth * mount.clientHeight);
    for (const el of units) {
      const vis = !el.hidden && getComputedStyle(el).display !== "none";
      const r = vis ? el.getBoundingClientRect() : null;
      let st = ledger.get(el);
      if (!st) {
        st = { s: { x: 0, y: 0 }, v: { x: 0, y: 0 }, vis: false, a: 0 };
        ledger.set(el, st);
      }
      const pv = before.get(el);
      if (vis && st.vis && pv) {
        /* visual continuity: start the spring where the unit was */
        st.s.x = pv.left - r.left;
        st.s.y = pv.top - r.top;
        areaFlux(el, r, r.width * r.height - pv.width * pv.height);
      } else if (vis && !st.vis) {
        st.s.x = st.s.y = 0; st.v.x = st.v.y = 0;
        areaFlux(el, r, r.width * r.height);
      } else if (!vis && st.vis && pv) {
        areaFlux(el, pv, -(pv.width * pv.height));
      }
      st.vis = vis;
      st.a = vis ? (r.width * r.height) / total : 0;
      if (vis && (st.s.x || st.s.y)) {
        el.style.transform = `translate(${st.s.x}px, ${st.s.y}px)`;
      }
    }
    hudSpring();
  }
  /* any dock change relayouts: a unit showing, hiding, or re-rendering.
     Transforms live on the style attribute, which is not observed, so
     the spring never feeds back into the observer. */
  const dockObs = new MutationObserver(hudRelayout);
  dockObs.observe(dockB, { subtree: true, childList: true,
    attributes: true, attributeFilter: ["hidden", "class"] });
  dockObs.observe(dockT, { subtree: true, childList: true,
    attributes: true, attributeFilter: ["hidden", "class"] });
  window.addEventListener("resize", hudRelayout);

  const hint = document.createElement("div");
  hint.className = "hint";
  const coarse = window.matchMedia
    && matchMedia("(pointer: coarse)").matches;
  hint.textContent = coarse
    ? "drag to rotate \u00b7 pinch to zoom \u00b7 tap an area"
    : "drag to rotate \u00b7 scroll to zoom \u00b7 click an area";
  dockB.appendChild(hint);
  mount.addEventListener("pointerdown", () => {
    hint.classList.add("gone");
    setTimeout(() => hint.remove(), 800);
  }, { once: true });

  /* The count that earns the map its confidence, worn on the canvas: the
     atlas was drawn in 210 adults and its borders found again in an
     independent 210. */
  const ticks = '<i class="tl"></i><i class="tr"></i>' +
    '<i class="bl"></i><i class="br"></i>';
  const brains = document.createElement("div");
  brains.className = "nbrains";
  brains.innerHTML = ticks + "<b>420</b> brains behind this atlas" +
    "<span>210 mapped it, an independent 210 confirmed it</span>";
  dockTL.appendChild(brains);

  let lastGroup = group;
  function openMedial() {
    if (group === "insula" && lastGroup !== "insula" && !inside && !conn) {
      surfShare = null;
      applySurfOpacity(0.45);
      if (oslider) oslider.value = 45;
      why = "The overlying cortex is faded so the island shows. Slide " +
        "Surface to taste.";
    }
    if (lastGroup === "insula" && group !== "insula" && !inside && !conn) {
      surfShare = null;
      applySurfOpacity(1);
      if (oslider) oslider.value = 100;
    }
    lastGroup = group;
    if (group === "medial" && shown === "both") {
      shown = "R";
      syncTab("[data-shemi]", shown);
    }
    if (group === "s1" && (view === "left" || view === "right")) {
      view = "top";
      syncTab("[data-sview]", view);
      stage.setView("top", null, true);
    }
  }
  tabs(el.querySelector("[data-sgroup]"),
       Object.entries(GROUPS).map(([k, g]) => [k, g.label]), group,
       (k) => { group = k; picked = null; openMedial(); syncAllBtn(); paint(); });
  tabs(el.querySelector("[data-shemi]"),
       [["both", "Both"], ["L", "Left"], ["R", "Right"]], shown,
       (k) => { shown = k; paint(); });
  tabs(el.querySelector("[data-sview]"),
       [["left", "Left"], ["right", "Right"], ["top", "Top"],
        ["front", "Front"], ["back", "Back"]], view,
       (k) => { view = k; stage.setView(k); syncAddress(); });

  /* Look inside: the cortex particalizes to a sparse hologram and the
     deep structures appear. Meshes load lazily the first time; the mode is
     honest about what it cannot draw (see the mode card). */
  const deepGroup = new THREE.Group();
  deepGroup.visible = false;
  stage.scene.add(deepGroup);
  const deepMarks = new THREE.Group();
  deepMarks.visible = false;
  stage.scene.add(deepMarks);
  let deepLoaded = false, ghosts = null;
  async function loadDeep() {
    if (deepLoaded) return;
    deepLoaded = true;
    const jobs = [];
    for (const key of Object.keys(DEEP)) {
      for (const hs of ["lh", "rh"]) {
        jobs.push(loadGlb(`${key}-${hs}.glb`).then((m) => {
          /* the same light language as the rest of the stage: a fresnel
             hologram, translucent in the body and bright at the rim in
             the structure's identity colour, instead of a lit plastic
             blob. The tour and walk code tween material.opacity and
             flip material.transparent, so those are bridged onto the
             shader's uniform (opacity) and pinned true (transparent). */
          const c = new THREE.Color(DEEP[key].color);
          const mat = new THREE.ShaderMaterial({
            uniforms: { tint: { value: c }, uOp: { value: 1 } },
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
              "  float f = pow(1.0 - abs(dot(normalize(vN), " +
              "normalize(vV))), 2.0);\n" +
              "  vec3 col = tint * (0.34 + 1.25 * f);\n" +
              "  gl_FragColor = vec4(col, (0.30 + 0.62 * f) * uOp); }",
            transparent: true, depthWrite: true });
          Object.defineProperty(mat, "opacity", {
            get: () => mat.uniforms.uOp.value,
            set: (v) => { mat.uniforms.uOp.value = v; } });
          Object.defineProperty(mat, "transparent", {
            get: () => true, set: () => {} });
          m.material = mat;
          m.userData.deep = `${key}-${hs}`;
          deepGroup.add(m);
        }).catch(() => { /* a missing structure is absent, not fatal */ }));
      }
    }
    /* The gold relay-station rings are gone from this view: readers kept
       asking what they were, and an affordance that needs explaining
       three times is not carrying its weight. The stations themselves
       are still measured and still told: they light up as stops in the
       signal walks, where the story around them says what they are.
       data/markers-deep.json stays for that use. */
    await Promise.all(jobs);
    stage.loop.once();
  }
  const oslider = el.querySelector("[data-sopacity]");
  function applySurfOpacity(v) {
    for (const h of ["L", "R"]) {
      const m = hemis[h].obj.material;
      m.transparent = v < 1;
      m.opacity = v;
      m.depthWrite = v >= 0.5;
      m.needsUpdate = true;
      if (ghosts) {
        ghosts[h].visible = v > 0 && v < 0.2;
        /* proportional across the whole ghost zone, so the fader's
           bottom half smoothly brightens the wireframe from nothing to
           fully lit; past the knee the dots hand off to the solid
           surface with a crossfade instead of a cut */
        const gBase = Math.min(0.22, Math.max(0.02, (v / 0.12) * 0.22));
        const gOut = v > 0.12 ? Math.max(0, (0.2 - v) / 0.08) : 1;
        ghosts[h].material.opacity = v <= 0 ? 0 : gBase * gOut;
      }
    }
    if (cereb) {
      /* the fossa silhouette appears only when the cortex is ghosted */
      cereb.visible = v > 0 && v < 0.9;
      cereb.material.uniforms.strength.value = Math.min(v * 6, 0.6);
    }
    /* the fresnel rim is part of the surface; the fader owns it too */
    rimKit.material.uniforms.strength.value = v <= 0 ? 0
      : Math.min(0.75, 0.25 + v * 0.5);
    for (const r of rimKit.rims) r.visible = v > 0;
    stage.loop.once();
  }
  if (oslider) {
    oslider.addEventListener("input", () => {
      surfShare = Math.round(oslider.value);
      applySurfOpacity(oslider.value / 100);
    });
    oslider.addEventListener("change", syncAddress);
  }
  function setGhost(on) {
    if (on && !ghosts) {
      ghosts = {};
      for (const h of ["L", "R"]) {
        const pts = new THREE.Points(hemis[h].geo,
          new THREE.PointsMaterial({
            color: 0x7ec0ff, size: 0.9, transparent: true, opacity: 0.22,
            blending: THREE.AdditiveBlending, depthWrite: false }));
        hemis[h].obj.add(pts);
        ghosts[h] = pts;
      }
    }
    /* a mode switch resets the opacity to that mode's default, so the
       shared fader value stops describing the view and leaves the URL */
    surfShare = null;
    const v = on ? on : 1;
    if (oslider) oslider.value = Math.round(v * 100);
    applySurfOpacity(v);
    /* every ghost change re-syncs the fader chip, so the slider is
       there (and correct) in every ghosted mode, walks included */
    syncHudFade();
  }
  /* The on-canvas fader is perceptual, not linear. Ghost modes live in
     the bottom tenth of raw opacity, so a linear track parked the useful
     range in its first millimetres; a gamma curve spreads it out, and the
     default ghost now sits near forty percent of the track. */
  /* Two zones on one track: the bottom 55 percent of the travel drives
     only the ghost wireframe, black to fully lit, and the rest fades the
     solid painted surface in over it. This is what gives real length to
     the visible-to-gone transition instead of two millimetres. */
  /* KNEE at 62 percent and a steeper upper gamma give the invisible-to
     -visible transition most of the rail: the run from zero to full
     opacity stretches across far more travel than a linear track. */
  const GHOST_MAX = 0.12, KNEE = 0.62, SOLID_GAMMA = 2.2;
  const fadeFromKnob = (t) => t <= KNEE
    ? GHOST_MAX * Math.pow(t / KNEE, 2)
    : GHOST_MAX + (1 - GHOST_MAX) *
      Math.pow((t - KNEE) / (1 - KNEE), SOLID_GAMMA);
  const knobFromFade = (v) => {
    v = Math.min(1, Math.max(0, v));
    return v <= GHOST_MAX
      ? KNEE * Math.sqrt(v / GHOST_MAX)
      : KNEE + (1 - KNEE) *
        Math.pow((v - GHOST_MAX) / (1 - GHOST_MAX), 1 / SOLID_GAMMA);
  };
  const hudFade = document.createElement("div");
  hudFade.className = "hudfade";
  hudFade.hidden = true;
  hudFade.innerHTML =
    '<span>surface</span><input type="range" min="0" max="100" value="36" ' +
    'aria-label="Surface opacity">';
  dockL.appendChild(hudFade);
  const hudRange = hudFade.querySelector("input");
  hudRange.addEventListener("input", () => {
    const v = fadeFromKnob(hudRange.value / 100);
    surfShare = Math.round(v * 100);
    if (oslider) oslider.value = Math.round(v * 100);
    applySurfOpacity(v);
  });
  hudRange.addEventListener("change", syncAddress);
  function syncHudFade() {
    const ghosted = inside || conn || !!walk;
    const was = hudFade.hidden;
    hudFade.hidden = !ghosted;
    if (ghosted) {
      hudRange.value = Math.round(
        knobFromFade(hemis.L.obj.material.opacity || 0.05) * 100);
      if (was) chipSweep(hudFade, true);
    }
  }

  const insideBtn = document.createElement("button");
  insideBtn.type = "button";
  insideBtn.className = "allbtn insidebtn";
  function syncInsideBtn() {
    insideBtn.textContent = inside ? "Back to the surface" : "Deep brain";
    insideBtn.setAttribute("aria-pressed", String(inside));
  }
  async function setInside(on) {
    if (walk) stopWalk();
    if (tourTimer) stopTour();
    inside = on;
    picked = null;
    why = null;
    allBtn.hidden = on;
    setGhost(on ? 0.05 : (conn ? 0.25 : 0));
    syncBloom();
    syncKey();
    if (!on) resetTarget();
    deepGroup.visible = on;
    deepMarks.visible = on;
    syncHudFade();
    syncInsideBtn();
    if (on) {
      await loadDeep();
      brains.innerHTML = ticks +
        "<b>1,000+</b> brains behind these structures" +
        "<span>Melbourne Subcortex Atlas, Tian 2020</span>";
      bracketReveal(brains);
      if (!picked) {
        picked = { deep: "HIP-lh" };
        why = "Start here: the hippocampus, the coil under the temporal " +
          "lobe. Tap the coloured structures around it, or " +
          '<button class="pv" type="button" data-deeptour>take the ' +
          "guided tour</button>.";
        if (conn) updateConn();
      }
    } else {
      brains.innerHTML = ticks + "<b>420</b> brains behind this atlas" +
        "<span>210 mapped it, an independent 210 confirmed it</span>";
      bracketReveal(brains);
    }
    paint();
  }
  insideBtn.addEventListener("click", () => { setInside(!inside); });
  btnStack.appendChild(insideBtn);
  syncInsideBtn();

  /* The colour key for the deep structures: a toggle in the button stack,
     each row a swatch and a name, and tapping a row selects it. */
  const keyBtn = document.createElement("button");
  keyBtn.type = "button";
  keyBtn.className = "allbtn keybtn";
  keyBtn.textContent = "Colour key";
  keyBtn.hidden = true;
  keyBtn.setAttribute("aria-pressed", "false");
  btnStack.appendChild(keyBtn);
  const keyPanel = document.createElement("div");
  keyPanel.className = "deepkey";
  keyPanel.hidden = true;
  keyPanel.innerHTML = Object.entries(DEEP).map(([k, d3]) =>
    `<button type="button" data-keypick="${k}">` +
    `<s style="background:${d3.color}"></s>${d3.name}</button>`).join("");
  btnStack.appendChild(keyPanel);
  keyBtn.addEventListener("click", () => {
    keyPanel.hidden = !keyPanel.hidden;
    keyBtn.setAttribute("aria-pressed", String(!keyPanel.hidden));
    if (!keyPanel.hidden) chipSweep(keyPanel, false);
  });
  keyPanel.addEventListener("click", (e) => {
    const kb = e.target.closest("[data-keypick]");
    if (!kb) return;
    if (tourTimer) stopTour();
    picked = { deep: `${kb.dataset.keypick}-lh` };
    why = null;
    if (conn) updateConn();
    renderCard();
    paint();
  });
  function syncKey() {
    keyBtn.hidden = !inside;
    if (!inside) {
      keyPanel.hidden = true;
      keyBtn.setAttribute("aria-pressed", "false");
    }
  }

  /* The deep tour: the seven structures in narrative order, each held a
     few seconds while the others dim and the card tells its story. */
  const TOUR = [
    ["THA-lh", "the relay everything passes through"],
    ["CAU-lh", "goals and habits pour in"],
    ["PUT-lh", "the motor gateway"],
    ["GP-lh", "the brake on movement"],
    ["HIP-lh", "place, memory, and pattern"],
    ["AMY-lh", "threat and meaning"],
    ["NAc-lh", "reward and relief"],
  ];
  let tourTimer = 0, tourStamp = 0;
  function resetDeepDim() {
    for (const m of deepGroup.children) {
      if (!m.userData.deep) continue;
      m.material.transparent = false;
      m.material.opacity = 1;
      m.material.depthWrite = true;
      m.material.needsUpdate = true;
    }
  }
  function stopTour() {
    tourTimer = 0;
    tourAt = -1;
    if (tourTl) tourTl.stop();
    resetDeepDim();
    resetTarget();
    walkLab.hidden = true;
    stage.loop.once();
  }
  let tourAt = -1;
  let tourTl = null;
  function tourStep(i) {
    tourAt = Math.max(0, Math.min(TOUR.length - 1, i));
    const [id, gloss] = TOUR[tourAt];
    picked = { deep: id };
    why = null;
    /* A directed shot instead of a cut: the others fade down while this
       structure fades up and the camera glides to hold it centre frame. */
    if (tourTl) tourTl.stop();
    tourTl = timeline({ onTick: () => stage.loop.once() });
    let focus = null;
    for (const m of deepGroup.children) {
      if (!m.userData.deep) continue;
      const on = m.userData.deep === id;
      m.material.transparent = true;
      m.material.needsUpdate = true;
      tourTl.to(m.material, { opacity: on ? 1 : 0.1 }, { at: 0, dur: 0.7 });
      if (on) focus = m;
    }
    if (focus) {
      const c = new THREE.Box3().setFromObject(focus)
        .getCenter(new THREE.Vector3());
      tourTl.to(stage.controls.target, { x: c.x, y: c.y, z: c.z },
        { at: 0, dur: 0.9, onUpdate: () => stage.controls.update() });
    }
    tourTl.call(() => {
      for (const m of deepGroup.children) {
        if (!m.userData.deep || m.userData.deep !== id) continue;
        m.material.transparent = false;
        m.material.needsUpdate = true;
      }
    });
    tourTl.play();
    if (conn) updateConn();
    chipReveal(walkLab,
      `<button type="button" class="stepbtn" data-tourstep="-1"` +
      `${tourAt === 0 ? " disabled" : ""}>&lsaquo;</button>` +
      ` ${tourAt + 1}/${TOUR.length} &middot; ` +
      `${DEEP[id.slice(0, -3)].name}: ${gloss} ` +
      `<button type="button" class="stepbtn" data-tourstep="1"` +
      `${tourAt === TOUR.length - 1 ? " disabled" : ""}>&rsaquo;</button>`);
    renderCard();
    syncAddress();
    stage.loop.once();
  }
  function deepTour() {
    /* a physical tap can surface as more than one click through the
       re-rendering card; one tour at a time */
    const now = performance.now();
    if (now - tourStamp < 1000) return;
    tourStamp = now;
    tourTimer = 1;
    tourStep(0);
  }

  /* Tap a deep structure. Runs alongside the cortex picker; when inside,
     the deep hit wins and the ghosted cortex is not selectable. */
  {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let dDown = null;
    stage.renderer.domElement.addEventListener("pointerdown", (ev) => {
      dDown = [ev.clientX, ev.clientY];
    });
    stage.renderer.domElement.addEventListener("pointerup", (ev) => {
      if (!dDown) return;
      const targets = inside
        ? [...deepGroup.children, ...deepMarks.children]
        : [];
      if (cereb && cereb.visible) targets.push(cereb);
      if (!targets.length) { dDown = null; return; }
      if (Math.hypot(ev.clientX - dDown[0], ev.clientY - dDown[1]) > 6) {
        dDown = null;
        return;
      }
      dDown = null;
      const r = stage.renderer.domElement.getBoundingClientRect();
      ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
      ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ndc, stage.camera);
      const hit = ray.intersectObjects(targets, false)[0];
      if (!inside && !hit) return;
      if (tourTimer) stopTour();
      picked = hit
        ? (hit.object.userData.fossa
            ? { cereb: true }
            : hit.object.userData.mark
              ? { mark: hit.object.userData.mark }
              : { deep: hit.object.userData.deep })
        : null;
      why = null;
      if (conn) updateConn();
      renderCard();
      syncAddress();
      cardFx();
      stage.loop.once();
      if (hit) ringsAt(ev.clientX, ev.clientY);
    });
  }

  /* Chip entrance: the accent bar starts at the chip's right edge, sweeps
     left revealing the text, then dissolves into a few drifting particles.
     Runs only on a hidden-to-shown transition; reduced motion skips it. */
  /* The bar-sweep entrance, direction-aware. Right-anchored chips keep
     the bar on their bright right edge sweeping left; left-anchored HUD
     elements mirror it, bar on the left sweeping right. chipSweep only
     animates, so it is safe on elements whose children carry listeners. */
  function chipSweep(el, fromLeft) {
    if (REDUCED) return;
    /* one entrance at a time; a second call mid-animation is the double
       flash, not a second reveal */
    if (el.classList.contains("revealing") ||
        el.classList.contains("revealing-l")) return;
    const bar = document.createElement("i");
    bar.className = fromLeft ? "sweepbar sweepbar-l" : "sweepbar";
    el.appendChild(bar);
    el.classList.remove("revealing", "revealing-l");
    void el.offsetWidth;
    el.classList.add(fromLeft ? "revealing-l" : "revealing");
    setTimeout(() => {
      const r = bar.getBoundingClientRect();
      for (let k = 0; k < 5; k++) {
        const d = document.createElement("i");
        d.className = "sweepdot";
        d.style.left = `${r.left + 1}px`;
        d.style.top = `${r.top + Math.random() * r.height}px`;
        const throwX = 5 + Math.random() * 10;
        d.style.setProperty("--dx", `${fromLeft ? throwX : -throwX}px`);
        d.style.setProperty("--dy", `${(Math.random() - 0.5) * 18}px`);
        document.body.appendChild(d);
        setTimeout(() => d.remove(), 650);
      }
      bar.remove();
      el.classList.remove("revealing", "revealing-l");
    }, 380);
  }
  function chipReveal(el, html) {
    const wasHidden = el.hidden;
    el.innerHTML = html;
    el.hidden = false;
    if (wasHidden) chipSweep(el, false);
  }
  /* Buttons do not swipe in; they materialize: a breath of particles
     converges on the control as it sharpens from a blur. */
  function particleMaterialize(el) {
    if (REDUCED || el.hidden) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    el.classList.remove("materializing");
    void el.offsetWidth;
    el.classList.add("materializing");
    for (let k = 0; k < 7; k++) {
      const d = document.createElement("i");
      d.className = "sweepdot dotin";
      const tx = r.left + Math.random() * r.width;
      const ty = r.top + Math.random() * r.height;
      const ang = Math.random() * 6.2832;
      const dist = 12 + Math.random() * 18;
      d.style.left = `${tx + Math.cos(ang) * dist}px`;
      d.style.top = `${ty + Math.sin(ang) * dist}px`;
      d.style.setProperty("--dx", `${(-Math.cos(ang) * dist).toFixed(1)}px`);
      d.style.setProperty("--dy", `${(-Math.sin(ang) * dist).toFixed(1)}px`);
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 600);
    }
    setTimeout(() => el.classList.remove("materializing"), 480);
  }
  /* The brains panel unzips from its corner brackets: the top edge runs
     out along x first, then the panel opens down y. */
  function bracketReveal(el) {
    if (REDUCED || el.hidden) return;
    if (el.classList.contains("unzipping")) return;
    el.classList.remove("unzipping");
    void el.offsetWidth;
    el.classList.add("unzipping");
    setTimeout(() => el.classList.remove("unzipping"), 620);
  }

  /* Rings on tap: two rings drift outward with a beat between them, and
     each dissolves into particles along its own rim as it fades. Brief on
     purpose. Local because upstream scifi-ui has no ring kit yet; carried
     in its visual language. */
  function ringsAt(cx, cy, rgb) {
    if (REDUCED) return;
    rgb = rgb || "53,181,255";
    const SIZE = 200, HALF = 100, DUR = 950;
    const cv = document.createElement("canvas");
    cv.style.cssText = `position:fixed;left:${cx - HALF}px;top:${cy - HALF}px;` +
      `width:${SIZE}px;height:${SIZE}px;pointer-events:none;z-index:100000;`;
    cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d");
    if (!ctx) { cv.remove(); return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = SIZE * dpr;
    cv.height = SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mkdots = () => {
      const a = [];
      for (let i = 0; i < 24; i++) {
        a.push({ th: (i / 24) * 6.2832 + Math.random() * 0.2,
                 j: Math.random() * 7 - 3.5,
                 sz: 0.7 + Math.random() * 1.0 });
      }
      return a;
    };
    const rings = [{ d: 0, dots: mkdots() }, { d: 0.35, dots: mkdots() }];
    const t0 = performance.now();
    function draw(now) {
      const k = (now - t0) / DUR;
      if (k >= 1) { cv.remove(); return; }
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.globalCompositeOperation = "lighter";
      for (const g of rings) {
        const u = (k - g.d) / (1 - g.d);
        if (u <= 0 || u >= 1) continue;
        const r = 6 + u * 36;
        /* the stroke carries the ring early, then hands off to dots */
        const strokeA = 0.5 * Math.max(0, 1 - u / 0.5);
        if (strokeA > 0.01) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(${rgb},${strokeA.toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.arc(HALF, HALF, r, 0, 6.2832);
          ctx.stroke();
        }
        const dotA = Math.min(Math.max((u - 0.28) / 0.24, 0), 1) * (1 - u);
        if (dotA > 0.01) {
          ctx.fillStyle = `rgba(${rgb},${(0.8 * dotA).toFixed(3)})`;
          for (const d of g.dots) {
            const rr = r + d.j * u;
            ctx.beginPath();
            ctx.arc(HALF + Math.cos(d.th) * rr, HALF + Math.sin(d.th) * rr,
                    d.sz, 0, 6.2832);
            ctx.fill();
          }
        }
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  /* Connections: the measured cables that reach the selected area, drawn
     in the cortex's own space from the same HCP1065 atlas the tract page
     renders, fetched a bundle at a time by byte range. The join comes from
     data/area-tracts.json (endpoint proximity between two population
     atlases, stated as such on the card). A pulse runs each cable at the
     tract page's slow-motion rate, 1 metre per second. */
  const connGroup = new THREE.Group();
  connGroup.visible = false;
  stage.scene.add(connGroup);
  let areaTracts = null, tractsMeta = null, tractsBinWhole = null;
  const bundleCache = {};
  const connMats = [];
  let connTicker = 0;
  function connColor(i) {
    return new THREE.Color().setHSL((0.52 + i * 0.11) % 1, 0.75, 0.62);
  }
  function bundleMaterial(tint, maxLen) {
    /* uPhase staggers each bundle's pulse so they do not all flash at
       once; uGain divides brightness by sqrt(bundle count) so stacked
       bundles cannot sum to a white flare. The base terms keep every
       cable clearly visible between pulses, and endd feathers the last
       few mm of each streamline so fibre-fan tips fade instead of
       reading as spikes past the surface. */
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uMax: { value: maxLen },
                  tint: { value: tint },
                  uPhase: { value: Math.random() * 400 },
                  uGain: { value: 1 }, uTip: { value: 6 },
                  uHullC: { value: hullC }, uHullA: { value: hullA } },
      vertexShader:
        "attribute float dist; attribute float endd;\n" +
        "uniform vec3 uHullC; uniform vec3 uHullA;\n" +
        "varying float vd; varying float vf; varying float vh;\n" +
        "void main(){ vd = dist; vf = endd;\n" +
        "  vh = length((position - uHullC) / uHullA);\n" +
        "  gl_Position = projectionMatrix * modelViewMatrix * " +
        "vec4(position, 1.0); }",
      fragmentShader:
        "uniform float uTime; uniform float uMax; uniform vec3 tint;\n" +
        "uniform float uPhase; uniform float uGain; uniform float uTip;\n" +
        "varying float vd; varying float vf; varying float vh;\n" +
        "void main(){\n" +
        "  float p = mod(uTime * 45.0 + uPhase, uMax + 60.0);\n" +
        "  float lit = exp(-abs(vd - p) / 22.0) * uGain;\n" +
        "  float tip = clamp(vf / uTip, 0.0, 1.0);\n" +
        "  float hull = 1.0 - smoothstep(0.93, 1.02, vh);\n" +
        "  gl_FragColor = vec4(tint * (0.30 + 1.5 * lit), " +
        "(0.35 * sqrt(uGain) + 0.65 * lit) * tip * hull); }",
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    connMats.push(m);
    return m;
  }
  async function bundleGeometry(id) {
    if (bundleCache[id]) return bundleCache[id];
    const meta = tractsMeta.bundles.find((b) => b.id === id);
    if (!meta) return null;
    let q = null;
    if (tractsBinWhole) {
      q = new Int16Array(tractsBinWhole, meta.offset, meta.lines * 28 * 3);
    } else {
      const r = await fetch("tracts.bin",
        { headers: { Range: `bytes=${meta.offset}-${meta.offset + meta.bytes - 1}` } });
      if (r.status === 206) {
        q = new Int16Array(await r.arrayBuffer());
      } else {
        /* a server without range support returns the whole file; keep it */
        tractsBinWhole = await r.arrayBuffer();
        q = new Int16Array(tractsBinWhole, meta.offset, meta.lines * 28 * 3);
      }
    }
    const K = 28, L = meta.lines;
    const pos = new Float32Array(L * (K - 1) * 2 * 3);
    const dst = new Float32Array(L * (K - 1) * 2);
    const end = new Float32Array(L * (K - 1) * 2);
    let maxLen = 0, o = 0, od = 0;
    for (let l = 0; l < L; l++) {
      let acc = 0;
      const first = od;
      for (let k = 0; k < K - 1; k++) {
        const a = (l * K + k) * 3, b = a + 3;
        const ax = q[a] / 100, ay = q[a + 1] / 100, az = q[a + 2] / 100;
        const bx = q[b] / 100, by = q[b + 1] / 100, bz = q[b + 2] / 100;
        pos[o++] = ax; pos[o++] = ay; pos[o++] = az;
        pos[o++] = bx; pos[o++] = by; pos[o++] = bz;
        dst[od++] = acc;
        acc += Math.hypot(bx - ax, by - ay, bz - az);
        dst[od++] = acc;
      }
      /* distance to this streamline's nearest endpoint, so the shader
         can feather the tips (display softening only) */
      for (let j = first; j < od; j++) {
        end[j] = Math.min(dst[j], acc - dst[j]);
      }
      if (acc > maxLen) maxLen = acc;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("dist", new THREE.BufferAttribute(dst, 1));
    geo.setAttribute("endd", new THREE.BufferAttribute(end, 1));
    bundleCache[id] = { geo, maxLen };
    return bundleCache[id];
  }
  let connSeq = 0, connBusy = false, connDirty = false;
  async function updateConn() {
    /* rebuilds can arrive faster than bundles load during a deep-link
       restore; serialize so the final state always renders completely */
    if (connBusy) { connDirty = true; return; }
    connBusy = true;
    try {
      do {
        connDirty = false;
        // eslint-disable-next-line no-await-in-loop
        await updateConnNow();
      } while (connDirty);
    } finally {
      connBusy = false;
    }
  }
  let connBuiltKey = "";
  async function updateConnNow() {
    const seq = ++connSeq;
    if (!conn || !picked || !areaTracts) {
      while (connGroup.children.length) {
        connGroup.remove(connGroup.children[0]);
      }
      connMats.length = 0;
      connBuiltKey = "";
      stage.loop.once();
      return;
    }
    /* a restore can ask for the same cables twice in a row; rebuilding
       clears and redraws them, which is the flash on refresh. The same
       selection over a standing build is a no-op. */
    const pickKey = picked.deep || `${picked.code}:${picked.hemi || ""}`;
    if (pickKey === connBuiltKey && connGroup.children.length) {
      syncConnLab();
      stage.loop.once();
      return;
    }
    while (connGroup.children.length) connGroup.remove(connGroup.children[0]);
    connMats.length = 0;
    connBuiltKey = "";
    let wanted = [];
    if (picked.deep) {
      const ids = DEEP_BUNDLES[picked.deep.slice(0, -3)] || [];
      wanted = ids.map((bundle) => ({ bundle }));
    } else if (picked.code) {
      const rec = areaTracts.areas[picked.code];
      if (!rec) return;
      for (const h of picked.hemi ? [picked.hemi] : ["L", "R"]) {
        for (const e of rec[h] || []) {
          if (!wanted.some((w) => w.bundle === e.bundle)) wanted.push(e);
        }
      }
    }
    syncConnLab();
    let i = 0;
    const mats = [];
    for (const e of wanted) {
      let g = null;
      try {
        // eslint-disable-next-line no-await-in-loop
        g = await bundleGeometry(e.bundle);
      } catch (err) { continue; }
      if (seq !== connSeq) return;
      if (!g) continue;
      const mat = bundleMaterial(connColor(i), g.maxLen);
      mats.push(mat);
      connGroup.add(new THREE.LineSegments(g.geo, mat));
      i += 1;
    }
    if (seq === connSeq) connBuiltKey = pickKey;
    /* many bundles stack additively; divide brightness so ten cables
       do not flare to white where their fans overlap. With bloom on,
       the post pass supplies the glow, so the raw light is dimmed
       further instead of saturating under it. */
    const gain = (bloomOn ? 0.5 : 1) / Math.sqrt(Math.max(1, mats.length));
    for (const m of mats) {
      m.uniforms.uGain.value = 0;
      /* under bloom, the converging endpoint fans saturate first; a
         longer tip feather keeps the crown from blowing out */
      m.uniforms.uTip.value = bloomOn ? 14 : 6;
    }
    /* the whole set fades up together instead of flashing in as each
       bundle finishes loading; on a page refresh this is what keeps the
       tractography from popping in before the rest of the scene */
    timeline({ onTick: () => stage.loop.once() })
      .drive((k) => {
        for (const m of mats) m.uniforms.uGain.value = gain * k;
      }, { dur: 0.9, ease: "out" })
      .play();
    stage.loop.once();
  }
  function connTick() {
    if (!conn) return;
    const t = performance.now() / 1000;
    for (const m of connMats) m.uniforms.uTime.value = t;
    stage.loop.once();
    connTicker = requestAnimationFrame(connTick);
  }
  const connLab = document.createElement("div");
  connLab.className = "foldlab connlab";
  connLab.hidden = true;
  dockR.appendChild(connLab);
  function syncConnLab() {
    /* the walk chip owns the same corner; two labels there overprint */
    if (walk || !conn || !picked || (!picked.code && !picked.deep)) {
      connLab.hidden = true;
      return;
    }
    if (picked.deep) {
      const D2 = DEEP[picked.deep.slice(0, -3)];
      const ids = DEEP_BUNDLES[picked.deep.slice(0, -3)] || [];
      chipReveal(connLab, ids.length
        ? `Measured cables ending in the ${D2.name.toLowerCase()}`
        : `No bundle in this atlas ends in the ${D2.name.toLowerCase()} ` +
          `by name`);
      return;
    }
    const P2 = PARCELS[picked.code];
    const nm = P2 ? P2.name
      : (names && names.areas && names.areas[picked.code]
         ? names.areas[picked.code].name : picked.code);
    chipReveal(connLab,
      `Measured cables reaching ${nm}` +
      `${picked.hemi ? (picked.hemi === "L" ? ", left" : ", right") : ""}`);
  }
  const connBtn = document.createElement("button");
  connBtn.type = "button";
  connBtn.className = "allbtn connbtn";
  function syncConnBtn() {
    connBtn.textContent = conn ? "Hide connections" : "Show connections";
    connBtn.setAttribute("aria-pressed", String(conn));
  }
  async function setConn(on) {
    if (walk) stopWalk();
    conn = on;
    setGhost(inside ? 0.05 : (on ? 0.25 : 0));
    syncBloom();
    connGroup.visible = on;
    if (!on) connLab.hidden = true;
    syncHudFade();
    syncConnBtn();
    cancelAnimationFrame(connTicker);
    if (on) {
      if (!areaTracts) {
        try {
          const [a, t] = await Promise.all([
            fetch("area-tracts.json").then((r) => r.json()),
            fetch("tracts.json").then((r) => r.json()),
          ]);
          areaTracts = a;
          tractsMeta = t;
        } catch (e) {
          conn = false;
          syncConnBtn();
          setGhost(0);
          return;
        }
      }
      if (!picked && !inside) picked = { code: "4", hemi: "L" };
      if (!REDUCED) connTicker = requestAnimationFrame(connTick);
    }
    paint();
    updateConn();
  }
  connBtn.addEventListener("click", () => { setConn(!conn); });
  btnStack.insertBefore(connBtn, insideBtn);
  syncConnBtn();

  /* The classical body-gradient anchors: open circles at approximate
     literature positions, never painted on the atlas (which makes no
     within-area body claim). */
  const gradGroup = new THREE.Group();
  gradGroup.visible = false;
  stage.scene.add(gradGroup);
  let gradLoaded = false;
  async function toggleGradient() {
    if (!gradLoaded) {
      gradLoaded = true;
      try {
        const gd = await fetch("gradient-markers.json")
          .then((r) => r.json());
        for (const e of gd.markers || gd.entries || []) {
          const sp = markerSprite(e.mni, 0xffc46b);
          sp.userData.mark = e;
          gradGroup.add(sp);
        }
      } catch (e) { return; }
    }
    gradGroup.visible = !gradGroup.visible;
    if (gradGroup.visible) {
      picked = null;
      why = "Open circles are approximate classical positions from the " +
        "stimulation and imaging literature, not this atlas's claim. The " +
        "measured body map from ds004044 is the Measured map control above.";
      focusCanvas();
    } else {
      why = null;
    }
    paint();
  }

  /* The measured body map: ds004044's 62 adults moving 12 body parts,
     winner-take-all with margin and stability, computed by
     scripts/build_bodymap.py from the dataset's own shipped per-subject
     maps and sampled here at each vertex's MNI position. Low margin shows
     as desaturation: uncertainty is displayed, not smoothed away. */
  async function loadBodymap() {
    if (bodymap || bodyLoading) return;
    bodyLoading = true;
    try {
      const [meta, buf] = await Promise.all([
        fetch("bodymap.json").then((r) => r.json()),
        fetch("bodymap.bin").then((r) => r.arrayBuffer()),
      ]);
      const [nx, ny, nz2] = meta.volume.shape;
      const nvox = nx * ny * nz2;
      const lab = new Uint8Array(buf, 0, nvox);
      const marg = new Int8Array(buf, nvox * 2, nvox);
      const stab = new Uint8Array(buf, nvox * 3, nvox);
      const A = meta.volume.affine;
      bodyVals = {};
      for (const h of ["L", "R"]) {
        const pos = hemis[h].geo.attributes.position;
        const L2 = new Uint8Array(hemis[h].n);
        const M2 = new Uint8Array(hemis[h].n);
        const S2 = new Uint8Array(hemis[h].n);
        for (let v = 0; v < hemis[h].n; v++) {
          const i = Math.round((pos.getX(v) - A[0][3]) / A[0][0]);
          const j = Math.round((pos.getY(v) - A[1][3]) / A[1][1]);
          const k = Math.round((pos.getZ(v) - A[2][3]) / A[2][2]);
          if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz2) {
            const o = (i * ny + j) * nz2 + k;
            L2[v] = lab[o];
            M2[v] = Math.max(0, marg[o]);
            S2[v] = stab[o];
          }
        }
        bodyVals[h] = { lab: L2, margin: M2, stab: S2 };
      }
      bodymap = meta;
    } catch (e) {
      bodyView = "off";
      syncTab("[data-smap]", "off");
    }
    bodyLoading = false;
    paint();
  }
  async function setBodyView(k) {
    if (walk) stopWalk();
    bodyView = k;
    if (k !== "off") {
      picked = null;
      why = null;
      await loadBodymap();
      focusCanvas();
    }
    paint();
  }

  /* Signal walks: the curated relay chains from data/relay-chains.json,
     played stage by stage. Solid pulsing lines are measured bundles from
     the tract atlas; dashed connectors are associations; dotted ones are
     schematic, and nothing here carries an arrowhead, because population
     streamlines are undirected. */
  /* Fork addition (psychiatry): the psychiatric relay chains live in their
     own curated file so the upstream set stays byte-identical and merges
     cleanly on Sync fork. Validated by scripts/validate_psychiatry_chains.py.
     If the file is absent the site behaves exactly as upstream. */
  async function loadAllChains() {
    const base = await fetch("relay-chains.json").then((r) => r.json());
    try {
      const extra = await fetch("psychiatry-chains.json")
        .then((r) => (r.ok ? r.json() : null));
      if (extra && Array.isArray(extra.chains)) {
        /* the psychiatry file is curated in Spanish; the English pages of
           this site read the parallel _en fields so nothing renders mixed */
        base.chains = base.chains.concat(extra.chains.map((c) => Object.assign(
          {}, c, {
            name: c.name_en || c.name,
            story: c.story_en || c.story,
            stages: c.stages.map((st) => Object.assign(
              {}, st, { label: st.label_en || st.label })),
          })));
      }
    } catch (e) { /* the extension is optional; upstream behaviour stands */ }
    return base;
  }

  const walkGroup = new THREE.Group();
  walkGroup.visible = false;
  stage.scene.add(walkGroup);
  let chainsData = null, walkTimer2 = 0;
  let walkAuto = true, walkBar = null, walkSyncing = false;
  const ringTex = (() => {
    const cv = document.createElement("canvas");
    cv.width = 64; cv.height = 64;
    const cx = cv.getContext("2d");
    cx.strokeStyle = "rgba(159,208,255,0.95)";
    cx.lineWidth = 4;
    cx.beginPath();
    cx.arc(32, 32, 24, 0, 6.2832);
    cx.stroke();
    return new THREE.CanvasTexture(cv);
  })();
  function markerSprite(mni, tint) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ringTex, transparent: true, opacity: 0.9, depthTest: false,
      color: tint == null ? 0xffffff : tint }));
    sp.position.set(mni[0], mni[1], mni[2]);
    sp.scale.set(9, 9, 1);
    return sp;
  }
  function parcelCentroid(code) {
    const num = labelOf.L[code];
    const out = new THREE.Vector3();
    let n = 0;
    for (const h of ["L", "R"]) {
      const pos = hemis[h].geo.attributes.position;
      const lab = glasser[h];
      for (let i = 0; i < lab.length; i += 3) {
        if (lab[i] === num) {
          out.x += pos.getX(i); out.y += pos.getY(i); out.z += pos.getZ(i);
          n += 1;
        }
      }
    }
    return n ? out.multiplyScalar(1 / n) : null;
  }
  function stageCentroid(st) {
    const pts = [];
    for (const a of st.assets) {
      if (a.kind === "parcel") {
        const p = parcelCentroid(a.code);
        if (p) pts.push(p);
      } else if (a.kind === "deep") {
        for (const m of deepGroup.children) {
          if (m.userData.deep && m.userData.deep.startsWith(a.code + "-")) {
            pts.push(new THREE.Box3().setFromObject(m)
              .getCenter(new THREE.Vector3()));
          }
        }
      } else if (a.kind === "marker") {
        pts.push(new THREE.Vector3(...a.mni));
        if (a.bilateral) pts.push(new THREE.Vector3(-a.mni[0], a.mni[1], a.mni[2]));
      } else if (a.kind === "cerebellum") {
        pts.push(new THREE.Vector3(15, -62, -30));
      }
    }
    if (!pts.length) return null;
    const c = new THREE.Vector3();
    pts.forEach((p) => c.add(p));
    return c.multiplyScalar(1 / pts.length);
  }
  async function drawHop(hop, from, to) {
    if (hop.evidence === "measured" && hop.bundle && tractsMeta) {
      const g = await bundleGeometry(hop.bundle);
      if (g) {
        const mat = bundleMaterial(new THREE.Color(0x8fd0ff), g.maxLen);
        walkGroup.add(new THREE.LineSegments(g.geo, mat));
        /* the cable fades up rather than popping in; under bloom a lone
           cable at full gain flares white, so it settles lower there */
        const gEnd = bloomOn ? 0.7 : 1;
        mat.uniforms.uGain.value = 0;
        mat.uniforms.uTip.value = bloomOn ? 14 : 6;
        timeline({ onTick: () => stage.loop.once() })
          .drive((k) => { mat.uniforms.uGain.value = gEnd * k; },
            { dur: 0.8 })
          .play();
        return;
      }
    }
    const a = stageCentroid(from), b = stageCentroid(to);
    if (!a || !b) return;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.multiplyScalar(1.12); /* bow the connector out of the volume a little */
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    /* The no-bundle hops speak the same light language as the measured
       cables: a dashed run of light with a pulse travelling it, rather
       than a thin static line. Association hops are long dashes,
       schematic ones sparse dots; the drawing still says which claim is
       being made, it is just legible now. */
    const len = curve.getLength();
    /* a tube, not a 1px line: many hops are short jumps between small
       deep stations, and hairlines vanish inside the ghost brain. The
       tube glows under bloom and carries the dash pattern along its
       length via the tube's own u coordinate. */
    const geo = new THREE.TubeGeometry(curve, 48,
      Math.max(1.2, Math.min(2.2, len / 25)), 6, false);
    const assoc = hop.evidence === "association";
    /* short hops get a proportionally finer dash so even a 15 mm jump
       shows the pattern */
    const ds = Math.max(0.4, Math.min(1, len / 60));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uMax: { value: len }, uFade: { value: 0 },
        tint: { value: new THREE.Color(assoc ? 0x9fd0ff : 0x8a9ab8) },
        uOn: { value: (assoc ? 5.5 : 1.7) * ds },
        uPer: { value: (assoc ? 9.5 : 6.6) * ds },
      },
      vertexShader:
        "uniform float uMax; varying float vd;\n" +
        "void main(){ vd = uv.x * uMax;\n" +
        "  gl_Position = projectionMatrix * modelViewMatrix * " +
        "vec4(position, 1.0); }",
      fragmentShader:
        "uniform float uTime; uniform float uMax; uniform vec3 tint;\n" +
        "uniform float uOn; uniform float uPer; uniform float uFade;\n" +
        "varying float vd;\n" +
        "void main(){\n" +
        "  float on = step(mod(vd - uTime * 12.0, uPer), uOn);\n" +
        "  float p = mod(uTime * 45.0, uMax + 60.0);\n" +
        "  float lit = exp(-abs(vd - p) / 20.0);\n" +
        "  float tip = clamp(min(vd, uMax - vd) / 3.0, 0.0, 1.0);\n" +
        "  gl_FragColor = vec4(tint * (0.7 + 0.8 * lit), " +
        "(0.65 + 0.3 * lit) * on * tip * uFade); }",
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    connMats.push(mat);
    walkGroup.add(new THREE.Mesh(geo, mat));
    timeline({ onTick: () => stage.loop.once() })
      .drive((k) => { mat.uniforms.uFade.value = k; }, { dur: 0.8 })
      .play();
  }
  async function walkStage(i, manual) {
    if (!walk) return;
    walk.stage = i;
    const chain = walk.chain;
    const st = chain.stages[i];
    for (const [k, v] of walkLit) walkLit.set(k, Math.min(v, 0.55));
    let needDeep = false;
    for (const a of st.assets) {
      if (a.kind === "parcel") walkLit.set(labelOf.L[a.code], 1.0);
      if (a.kind === "deep") needDeep = true;
      if (a.kind === "marker") {
        walkGroup.add(markerSprite(a.mni));
        if (a.bilateral) {
          walkGroup.add(markerSprite([-a.mni[0], a.mni[1], a.mni[2]]));
        }
      }
      if (a.kind === "cerebellum") {
        walkGroup.add(markerSprite([15, -62, -30]));
        walkGroup.add(markerSprite([-15, -62, -30]));
      }
    }
    if (needDeep) {
      await loadDeep();
      deepGroup.visible = true;
      const codes = new Set();
      for (const stg of chain.stages.slice(0, i + 1)) {
        for (const a of stg.assets) if (a.kind === "deep") codes.add(a.code);
      }
      /* one opacity grammar for the whole cast: stations the signal has
         reached sit at 0.95, everything else at a uniform 0.14 glass,
         nothing flips between opaque and translucent mid-walk */
      for (const m of deepGroup.children) {
        if (!m.userData.deep) continue;
        const on = [...codes].some((c) => m.userData.deep.startsWith(c + "-"));
        m.visible = inside || on;
        m.material.transparent = true;
        m.material.opacity = on ? 0.95 : 0.14;
        m.material.depthWrite = on;
        m.material.needsUpdate = true;
      }
    }
    const hop = chain.hops.find((h2) => h2.to === i);
    if (hop) await drawHop(hop, chain.stages[hop.from], st);
    const tag = hop
      ? (hop.evidence === "measured" ? `measured: ${hop.bundle}` : hop.evidence)
      : "start";
    walkLab.hidden = false;
    const meta = walkLab.querySelector(".wmeta");
    if (meta) {
      meta.innerHTML = `${st.label} &middot; ` +
        `<span style="color:var(--faint)">${tag}</span>`;
    }
    if (walkBar && walkBar.holobar) {
      walkSyncing = true;
      walkBar.holobar.step = i + 1;
      walkSyncing = false;
    }
    paint();
    if (!manual && walkAuto) {
      if (i + 1 < chain.stages.length) {
        walkTimer2 = setTimeout(() => walkStage(i + 1), REDUCED ? 60 : 2600);
      } else {
        /* the run is over; the control honestly offers Play again */
        walkAuto = false;
        syncWplay();
      }
    }
  }
  /* Jump straight to a stage: rebuild the walk's lights from the start of
     the chain up to it, without the between-stage waits. */
  let walkJumpSeq = 0;
  async function walkJump(k) {
    if (!walk) return;
    clearTimeout(walkTimer2);
    const chain = walk.chain;
    k = Math.max(0, Math.min(chain.stages.length - 1, k));
    const seq = ++walkJumpSeq;
    while (walkGroup.children.length) walkGroup.remove(walkGroup.children[0]);
    walkLit = new Map();
    for (const m of deepGroup.children) {
      if (!m.userData.deep) continue;
      m.visible = true;
      m.material.transparent = false;
      m.material.opacity = 1;
      m.material.depthWrite = true;
      m.material.needsUpdate = true;
    }
    deepGroup.visible = inside;
    for (let i = 0; i <= k; i++) {
      // eslint-disable-next-line no-await-in-loop
      await walkStage(i, true);
      if (seq !== walkJumpSeq || !walk) return;
    }
  }
  function syncWplay() {
    const b = walkLab.querySelector("[data-wplay]");
    if (!b) return;
    b.innerHTML = walkAuto ? "&#10074;&#10074;" : "&#9654;";
    b.setAttribute("aria-label",
      walkAuto ? "Pause the walk" : "Play the walk");
  }
  function stopWalk() {
    clearTimeout(walkTimer2);
    if (!walk) return;
    walk = null;
    walkLit = null;
    walkBar = null;
    mount.classList.remove("walking");
    walkLab.classList.remove("haswalk");
    while (walkGroup.children.length) walkGroup.remove(walkGroup.children[0]);
    walkGroup.visible = false;
    walkLab.hidden = true;
    syncConnLab();
    for (const m of deepGroup.children) {
      m.visible = true;
      m.material.transparent = false;
      m.material.opacity = 1;
      m.material.depthWrite = true;
      m.material.needsUpdate = true;
    }
    deepGroup.visible = inside;
    setGhost(inside ? 0.05 : (conn ? 0.25 : 0));
    if (!conn) { cancelAnimationFrame(connTicker); }
    resetTarget();
    syncBloom();
    const sw = el.querySelector("[data-swalkgo]");
    if (sw) sw.textContent = "Play";
    syncHudFade();
    paint();
  }
  async function startWalk(id) {
    stopWalk();
    if (!chainsData) {
      try {
        chainsData = await loadAllChains();
      } catch (e) { return; }
    }
    /* the measured hops need the tract atlas whatever route loaded the
       chains; the gallery preloads chainsData at boot, so this fetch
       must not hide behind that guard or every hop draws schematic */
    if (!tractsMeta) {
      try {
        tractsMeta = await fetch("tracts.json").then((r) => r.json());
      } catch (e) { /* walks still run, schematic only */ }
    }
    const chain = chainsData.chains.find((c) => c.id === id);
    if (!chain) return;
    picked = null;
    why = null;
    walk = { chain, stage: -1 };
    walkLit = new Map();
    walkGroup.visible = true;
    connLab.hidden = true;
    /* The walk chip: play or pause centred over a scifi-ui step rail, so
       the reader can pause the signal, scrub to any station, and step
       with the arrows; the label under it names the current station. */
    walkAuto = true;
    mount.classList.add("walking");
    walkLab.classList.add("haswalk");
    walkLab.hidden = false;
    walkLab.innerHTML = '<i class="tl"></i><i class="tr"></i>' +
      '<i class="bl"></i><i class="br"></i>' +
      '<button type="button" class="wplay" data-wplay ' +
      'aria-label="Pause the walk">&#10074;&#10074;</button>' +
      `<div class="holobar wbar" data-steps="${chain.stages.length}" ` +
      'data-step="1" aria-label="Walk stage"></div>' +
      '<span class="wmeta"></span>';
    walkBar = walkLab.querySelector(".wbar");
    if (window.holoBar) window.holoBar.build(walkBar);
    walkBar.addEventListener("holobar:change", (e) => {
      if (walkSyncing || !walk) return;
      walkAuto = false;
      clearTimeout(walkTimer2);
      syncWplay();
      walkJump(e.detail.step - 1);
    });
    walkLab.querySelector("[data-wplay]").addEventListener("click", () => {
      if (!walk) return;
      walkAuto = !walkAuto;
      syncWplay();
      clearTimeout(walkTimer2);
      if (!walkAuto) return;
      if (walk.stage + 1 < walk.chain.stages.length) {
        walkStage(walk.stage + 1);
      } else {
        /* play at the end starts the walk over */
        walkJump(0).then(() => {
          if (walk && walkAuto && walk.chain.stages.length > 1) {
            walkTimer2 = setTimeout(() => walkStage(1), REDUCED ? 60 : 2600);
          }
        });
      }
    });
    chipSweep(walkLab, false);
    setGhost(0.14);
    if (!REDUCED && !connTickerRunning()) {
      connTicker = requestAnimationFrame(connTick2);
    }
    const sw = el.querySelector("[data-swalkgo]");
    if (sw) sw.textContent = "Stop";
    syncBloom();
    walkStage(0);
  }
  /* the pulse ticker must run for walk bundles even when conn is off */
  function connTickerRunning() { return conn; }
  function connTick2() {
    if (!walk && !conn) return;
    const t = performance.now() / 1000;
    for (const m of connMats) m.uniforms.uTime.value = t;
    stage.loop.once();
    connTicker = requestAnimationFrame(connTick2);
  }

  /* The central sulcus, drawable on demand: the 4/3a frontier is the
     atlas's own line along the sulcal floor. It is a border between parcels
     drawn in 210 adults, not a trace of any individual's fold, and the
     on-canvas label says so. */
  const foldPair = [labelOf.L["4"], labelOf.L["3a"]];
  const foldLines = {};
  for (const h of ["L", "R"]) {
    foldLines[h] = boundaryLines(hemis[h], glasser[h], null,
      { opacity: 0.95, lift: 0.6, color: 0xffc46b, both: foldPair });
    foldLines[h].visible = false;
    hemis[h].obj.add(foldLines[h]);
  }
  /* The seasonal secret: type the word skull anywhere on the page (or
     arrive with ?skull=1) and the brain gets its case, real bone from
     BodyParts3D, approximately placed, opaque enough that the cables
     and pulses inside show only through the eye sockets and the nasal
     opening. Type it again to dispel. */
  let skullMesh = null, skullOn = false, skullLoading = false;
  const skullLab = document.createElement("div");
  skullLab.className = "foldlab skulllab";
  skullLab.hidden = true;
  dockB.appendChild(skullLab);
  async function setSkull(on) {
    skullOn = on;
    if (on && !skullMesh && !skullLoading) {
      skullLoading = true;
      try {
        const meta = await fetch("skull-cranium.json")
          .then((r) => r.json());
        const m = await loadGlb("cranium.glb");
        if (m.geometry.attributes.position.count !== meta.vertices) {
          throw new Error("skull mesh does not match its manifest");
        }
        m.material = new THREE.MeshStandardMaterial({
          color: 0xAFA290, roughness: 0.8, metalness: 0.03,
          emissive: 0x0a0806, side: THREE.DoubleSide });
        stage.scene.add(m);
        skullMesh = m;
      } catch (e) {
        skullLoading = false;
        skullOn = false;
        return;
      }
      skullLoading = false;
    }
    if (skullMesh) skullMesh.visible = skullOn;
    if (skullOn && skullMesh) {
      /* bone fades up rather than popping, and the camera steps back
         far enough to take in the whole head */
      const mat = skullMesh.material;
      mat.transparent = true;
      mat.opacity = 0;
      timeline({ onTick: () => stage.loop.once() })
        .to(mat, { opacity: 1 }, { dur: 0.7 })
        .call(() => { mat.transparent = false; mat.needsUpdate = true; })
        .play();
      const cam = stage.camera, tgt = stage.controls.target;
      const off = cam.position.clone().sub(tgt);
      if (off.length() < 430) {
        const from = off.length(), to = 445;
        timeline({ onTick: () => stage.loop.once() })
          .drive((k) => {
            const d = from + (to - from) * k;
            cam.position.copy(tgt).add(off.clone().setLength(d));
            stage.controls.update();
          }, { dur: 0.9 })
          .play();
      }
    }
    if (skullOn) {
      chipReveal(skullLab, "Ossa cranii &middot; BodyParts3D, CC BY-SA " +
        "&middot; one adult's bones, approximately placed &middot; " +
        "type skull to dispel");
    } else {
      skullLab.hidden = true;
    }
    syncAddress();
    stage.loop.once();
  }
  {
    let typed = "";
    document.addEventListener("keydown", (ev) => {
      const t = ev.target && ev.target.tagName;
      if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return;
      if (!ev.key || ev.key.length !== 1) return;
      typed = (typed + ev.key.toLowerCase()).slice(-5);
      if (typed === "skull") {
        typed = "";
        setSkull(!skullOn);
      }
    });
  }

  const foldLab = document.createElement("div");
  foldLab.className = "foldlab";
  foldLab.textContent = "central sulcus (atlas border, areas 4 and 3a)";
  foldLab.hidden = true;
  dockL.appendChild(foldLab);
  let foldOn = false;
  function setFold(on) {
    foldOn = on;
    for (const h of ["L", "R"]) foldLines[h].visible = on;
    foldLab.hidden = !on;
    if (on) stage.setView("top", null, true);
    stage.loop.once();
  }
  function focusCanvas() {
    mount.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth",
                           block: "center" });
  }

  /* Walk the strips: 3a, 3b, 1, 2 light up in order while the card
     narrates each one, so the reader sees the abstraction ladder laid on
     the geography. */
  let walkTimer = 0;
  const walkLab = document.createElement("div");
  walkLab.className = "foldlab walklab";
  walkLab.hidden = true;
  dockR.appendChild(walkLab);
  walkLab.addEventListener("click", (e) => {
    const sb = e.target.closest("[data-tourstep]");
    if (!sb || sb.disabled) return;
    tourStep(tourAt + Number(sb.dataset.tourstep));
  });
  function burstAt(code) {
    if (!window.holoScout || REDUCED) return;
    const num = labelOf.L[code];
    const pos = hemis.L.geo.attributes.position;
    const lab = glasser.L;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let i = 0; i < lab.length; i += 4) {
      if (lab[i] === num) {
        sx += pos.getX(i); sy += pos.getY(i); sz += pos.getZ(i); n += 1;
      }
    }
    if (!n) return;
    const p = new THREE.Vector3(sx / n, sy / n, sz / n)
      .applyMatrix4(hemis.L.obj.matrixWorld).project(stage.camera);
    const r = stage.renderer.domElement.getBoundingClientRect();
    window.holoScout.runParticleBurst(
      r.left + (p.x + 1) / 2 * r.width,
      r.top + (1 - p.y) / 2 * r.height);
  }
  function walkStrips() {
    clearTimeout(walkTimer);
    if (group === "every") { group = "all"; syncGroupTabs(); syncAllBtn(); }
    stage.setView("top", null, true);
    focusCanvas();
    const steps = [
      ["3a", "muscle stretch"], ["3b", "raw touch"],
      ["1", "texture and motion"], ["2", "shape and grasp"]];
    let i = 0;
    const step = () => {
      const [code, gloss] = steps[i];
      picked = { code, hemi: null };
      why = `Walking the strips, step ${i + 1} of 4: each strip further ` +
        `back builds something more assembled from the one before it.`;
      chipReveal(walkLab,
        `S1 walk ${i + 1}/4 &middot; area ${code}: ${gloss}`);
      paint();
      setTimeout(() => burstAt(code), i === 0 ? 900 : 60);
      i += 1;
      if (i < steps.length) walkTimer = setTimeout(step, 1700);
      else walkTimer = setTimeout(() => { walkLab.hidden = true; }, 2400);
    };
    step();
  }

  /* The prose drives the canvas: any .pv element with data-sel,
     data-selgroup, data-walk or data-fold is a live control, so the
     sentence about a place selects the place. */
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".pv");
    if (!b) return;
    if (walk) stopWalk();
    if (b.dataset.deeptour != null) { deepTour(); return; }
    if (b.dataset.gradient != null) { toggleGradient(); return; }
    if (b.dataset.walk != null) { walkStrips(); return; }
    if (b.dataset.fold != null) {
      setFold(!foldOn);
      if (foldOn) focusCanvas();
      return;
    }
    if (b.dataset.selgroup) {
      if (!GROUPS[b.dataset.selgroup]) return;
      group = b.dataset.selgroup;
      picked = null;
      why = b.dataset.why || null;
      if (b.dataset.show) { shown = b.dataset.show; syncTab("[data-shemi]", shown); }
      openMedial();
      syncGroupTabs();
      syncAllBtn();
      paint();
      focusCanvas();
      return;
    }
    if (b.dataset.sel) {
      const code = b.dataset.sel;
      if (labelOf.L[code] == null) return;
      why = b.dataset.why || null;
      if (group !== "every" && !PARCELS[code]) {
        group = "every";
      } else if (group !== "every" && group !== "all"
                 && PARCELS[code] && PARCELS[code].group !== group) {
        group = "all";
      }
      picked = { code, hemi: b.dataset.hemi || null };
      syncGroupTabs();
      syncAllBtn();
      if (conn) updateConn();
      paint();
      focusCanvas();
    }
  });

  tabs(el.querySelector("[data-smap]"),
       [["off", "Off"], ["winner", "Movement winner"],
        ["stability", "Stability"]],
       pickQ("map", ["off", "winner", "stability"], "off"),
       (k) => { setBodyView(k); });
  if (q0.get("map") === "winner" || q0.get("map") === "stability") {
    setBodyView(q0.get("map"));
  }

  const walkSel = el.querySelector("[data-swalk]");
  const walkGo = el.querySelector("[data-swalkgo]");
  if (walkSel && walkGo) {
    loadAllChains().then((d) => {
      chainsData = d;
      const byDomain = {};
      d.chains.forEach((c) => {
        (byDomain[c.domain] = byDomain[c.domain] || []).push(c);
      });
      walkSel.innerHTML = Object.entries(byDomain).map(([dom, cs]) =>
        `<optgroup label="${dom}">` +
        cs.map((c) => `<option value="${c.id}">${c.name}</option>`).join("") +
        `</optgroup>`).join("");
      const sec = document.querySelector("[data-circsec]");
      const gal = document.querySelector("[data-circgal]");
      const galTap = (e) => {
        const g = e.target.closest("[data-walkgal]");
        if (!g) return;
        walkSel.value = g.dataset.walkgal;
        startWalk(g.dataset.walkgal);
        focusCanvas();
      };
      if (sec && gal) {
        sec.hidden = false;
        gal.innerHTML = d.chains.map((c) =>
          `<button type="button" class="cg" data-walkgal="${c.id}">` +
          `<span>${c.domain}</span><b>${c.name}</b></button>`).join("");
        gal.addEventListener("click", galTap);
      }
      /* On a phone the gallery lives a long scroll below the brain, so a
         compact swipe strip of the same sixteen walks sits directly under
         the canvas; CSS hides it on wide screens where the gallery is
         near enough. */
      const cv0 = el.querySelector(".box .canvas");
      if (cv0) {
        const strip = document.createElement("div");
        strip.className = "circstrip";
        strip.innerHTML = d.chains.map((c) =>
          `<button type="button" class="cg" data-walkgal="${c.id}">` +
          `${c.name}</button>`).join("");
        strip.addEventListener("click", galTap);
        cv0.insertAdjacentElement("afterend", strip);
      }
      const w0 = q0.get("walk");
      if (w0 && d.chains.some((c) => c.id === w0)) {
        walkSel.value = w0;
        startWalk(w0);
      }
    }).catch(() => { walkSel.closest(".row").hidden = true; });
    walkGo.addEventListener("click", () => {
      if (walk) stopWalk(); else startWalk(walkSel.value);
    });
    walkSel.addEventListener("change", () => {
      if (walk) startWalk(walkSel.value);
    });
  }

  stage.setView(view);
  paint();
  if (q0.get("skull") === "1") setSkull(true);
  const bootModes = [];
  if (q0.get("conn") === "1") bootModes.push(setConn(true));
  if (q0.get("inside") === "1") {
    /* setInside clears the pick and defaults to the hippocampus; a
       shared link's own choice (?deep= or a cortical ?area=) must win
       over that default, so re-apply it once the meshes are in */
    const keep = picked;
    bootModes.push(setInside(true).then(() => {
      const d = q0.get("deep");
      if (d && DEEP[d.slice(0, -3)] && /-(lh|rh)$/.test(d)) {
        picked = { deep: d };
        if (conn) updateConn();
        renderCard();
      } else if (keep && keep.code) {
        picked = keep;
        why = null;
        if (conn) updateConn();
        renderCard();
        paint();
      }
    }));
  }
  {
    /* a shared link's fader position, applied once the mode restores
       above have set their own defaults, so the sender's opacity wins */
    const s0 = parseInt(q0.get("surf") || "", 10);
    if (!Number.isNaN(s0)) {
      Promise.all(bootModes).then(() => {
        const v = Math.min(100, Math.max(0, s0)) / 100;
        surfShare = Math.round(v * 100);
        applySurfOpacity(v);
        if (oslider) oslider.value = surfShare;
        syncHudFade();
        syncAddress();
      });
    }
  }
  if (status) status.textContent = "";
  /* The boot light: two beams draw the box into existence the moment the
     surface is ready, the particle-trace treatment from scifi-ui. No-ops
     under reduced motion inside the vendored module. */
  const box = el.querySelector(".box");
  /* Until the light bridge draws the frame, the box shows nothing but
     the loading chip: dropping .booting starts the contents' fade the
     same moment the beam starts, so the light always leads. */
  const boot = () => box && box.classList.remove("booting");
  if (box && window.holoScout) {
    /* the vendored canvas positions absolutely; the box must be its
       containing block or the light lands on the page instead */
    box.style.position = "relative";
    /* The beam draws the frame top to bottom, and each HUD element
       builds in the moment the light passes its height: the brains
       panel unzips from its brackets, the buttons materialize from
       particles, the bar sweep stays reserved for the holo label
       chips. Elements wait dark until their cue; a fallback fires
       everything if the trace is skipped. */
    const cue = [];
    if (!REDUCED) {
      const br = box.getBoundingClientRect();
      const put = (elm, fn) => {
        const r = elm.getBoundingClientRect();
        if (!r.height || !br.height) return;
        elm.classList.add("prebuild");
        cue.push({ at: (r.top + r.height / 2 - br.top) / br.height,
                   elm, fn });
      };
      put(brains, () => bracketReveal(brains));
      for (const b2 of btnStack.children) {
        if (b2.tagName === "BUTTON" && !b2.hidden) {
          put(b2, () => particleMaterialize(b2));
        }
      }
      cue.sort((x, y) => x.at - y.at);
    }
    const fire = (frac) => {
      while (cue.length && frac >= cue[0].at) {
        const c = cue.shift();
        c.elm.classList.remove("prebuild");
        c.fn();
      }
    };
    boot();
    window.holoScout.runPanelDraw(box, "down", fire);
    setTimeout(() => fire(1.01), 1500);
  } else {
    boot();
  }
  syncCaret();
  stage.loop.run();
  return { stage, hemis, paint, hudLedger: ledger,
           select: (code, hemi) => { picked = { code, hemi: hemi || null }; paint(); } };
}
