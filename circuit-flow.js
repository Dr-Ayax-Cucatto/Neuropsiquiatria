/* Signal flowing through the circuit schematics on the region pages.
 *
 * The schematics ship as SVG files loaded in an <img>, which seals them
 * off from script. This module fetches them, inlines them, and sets
 * every connector flowing in the direction its own arrowhead already
 * points, so the loop reads as a circuit running rather than a diagram
 * sitting still.
 *
 * The honesty, which matters more than the motion: these are teaching
 * cartoons, drawn after a named paper and already labelled schematic.
 * The flow inherits that class. It says nothing about conduction time,
 * ordering or rate, so nothing here is timed, staged or paced to imply
 * a measurement. Where a leg of a loop does have a measured bundle in
 * the site's tract atlas, the page points at the 3D view that draws it
 * rather than dressing the cartoon up as data.
 */

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

export async function mountCircuitFlow(fig, src, alt) {
  let svg;
  try {
    const text = await fetch(src).then((r) => {
      if (!r.ok) throw new Error("schematic missing");
      return r.text();
    });
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    svg = doc.querySelector("svg");
    if (!svg || doc.querySelector("parsererror")) throw new Error("bad svg");
  } catch (e) {
    fig.hidden = true;
    return null;
  }

  svg.setAttribute("role", "img");
  if (alt) svg.setAttribute("aria-label", alt);
  svg.classList.add("circflow");
  fig.textContent = "";
  fig.appendChild(svg);

  /* every connector is a line or path carrying an arrowhead or a bar;
     the boxes and the legend keys are left alone */
  const edges = [...svg.querySelectorAll("line, path")].filter((el) =>
    el.getAttribute("marker-end") || el.getAttribute("marker-start"));
  let n = 0;
  for (const el of edges) {
    let len = 0;
    try { len = el.getTotalLength(); } catch (err) { continue; }
    if (!len || !isFinite(len)) continue;
    /* a dash pattern the length of the edge itself, so one bright
       segment travels it end to end however long it is */
    const seg = Math.max(9, Math.min(26, len * 0.22));
    const flow = el.cloneNode(false);
    flow.removeAttribute("marker-end");
    flow.removeAttribute("marker-start");
    flow.setAttribute("class", "cf-flow");
    flow.setAttribute("stroke", "#7ec0ff");
    flow.setAttribute("stroke-width", "2.2");
    flow.setAttribute("fill", "none");
    flow.setAttribute("stroke-linecap", "round");
    flow.setAttribute("stroke-dasharray", `${seg} ${len}`);
    flow.setAttribute("stroke-dashoffset", String(len + seg));
    flow.style.setProperty("--cf-len", `${len + seg}`);
    flow.style.setProperty("--cf-dur", `${(len / 90 + 0.9).toFixed(2)}s`);
    /* a small stagger so the loop reads as traffic rather than a pulse
       fired from a single starting gun */
    flow.style.setProperty("--cf-delay", `${(n * 0.17).toFixed(2)}s`);
    el.parentNode.insertBefore(flow, el.nextSibling);
    n++;
  }
  if (!n) return null;

  const bar = document.createElement("div");
  bar.className = "cf-bar";
  bar.innerHTML =
    '<button type="button" class="cf-play" data-cf-play ' +
    'aria-pressed="' + (REDUCED ? "false" : "true") + '">' +
    (REDUCED ? "Run the circuit" : "Pause the circuit") + "</button>" +
    '<span class="cf-note">Flow follows the arrows the schematic already ' +
    "draws. It is a teaching cartoon, so nothing here is timed: no " +
    "conduction speed, no order of firing, no rate.</span>";
  fig.appendChild(bar);

  const btn = bar.querySelector("[data-cf-play]");
  let running = !REDUCED;
  svg.classList.toggle("cf-running", running);
  btn.addEventListener("click", () => {
    running = !running;
    svg.classList.toggle("cf-running", running);
    btn.setAttribute("aria-pressed", String(running));
    btn.textContent = running ? "Pause the circuit" : "Run the circuit";
  });

  return { svg, edges: n };
}
