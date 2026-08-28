"""Check data/psychiatry-chains.json before anything renders from it.

The file is curated by hand, and hand-curated relay chains drift in exactly
the ways a stage renderer cannot see: a parcel code that is not in the
shipped atlas, a deep structure that is not one of the seven meshes, a hop
labelled measured whose bundle is not in the tract atlas, a hop index that
points past the last stage, a marker sphere with no source, a chain with no
citation. Every one of those failures would draw as something confident on
the page, so every one fails here instead.

Run: python scripts/validate_relay_chains.py
"""

import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def p(*a):
    return os.path.join(ROOT, *a)


def fail(msg):
    print(f"  [FAIL] {msg}")
    fail.count += 1


fail.count = 0


def ok(msg):
    print(f"  [ok  ] {msg}")


DEEP = {"THA", "CAU", "PUT", "GP", "HIP", "AMY", "NAc"}
DOMAINS = {"psychiatry"}
EVIDENCE = {"association", "schematic", "measured"}
ASSET_KINDS = {"parcel", "deep", "marker", "cerebellum"}


def main():
    path = p("data", "psychiatry-chains.json")
    data = json.load(open(path, encoding="utf-8"))
    surf = json.load(open(p("data", "surface.json"), encoding="utf-8"))
    tracts = json.load(open(p("data", "tracts.json"), encoding="utf-8"))

    glasser = surf["sets"]["glasser"]["regions"]
    bundle_list = tracts.get("meta", {}).get("bundles") or tracts["bundles"]
    bundles = {b["id"] for b in bundle_list}
    ok(f"tract atlas provides {len(bundles)} bundle ids")

    for key in ("citation_note", "generated_by", "chains"):
        if key not in data:
            fail(f"top level: missing {key}; a curated file must say where it "
                 f"came from and how to check it")
    if "validate_psychiatry_chains" not in data.get("generated_by", ""):
        fail("generated_by must name this validator so the next curator "
             "knows the file is checked, not trusted")

    chains = data.get("chains", [])
    if not 1 <= len(chains) <= 8:
        fail(f"{len(chains)} chains; the psychiatry set is specified as 1 to 8")

    seen_ids = set()
    n_stages = n_measured = n_markers = 0
    cerebellum_total = 0

    for c in chains:
        cid = c.get("id", "<missing id>")
        if cid in seen_ids:
            fail(f"duplicate chain id {cid}")
        seen_ids.add(cid)

        for key in ("id", "name", "name_en", "story", "story_en", "domain",
                    "stages", "hops", "citations", "never"):
            if key not in c:
                fail(f"chain {cid}: missing {key}")
        if c.get("domain") not in DOMAINS:
            fail(f"chain {cid}: unknown domain {c.get('domain')}")
        if not c.get("citations"):
            fail(f"chain {cid}: at least one citation is required; an "
                 f"unsourced relay chain is a rumor")
        for cit in c.get("citations", []):
            if not cit.get("ref") or not cit.get("doi"):
                fail(f"chain {cid}: every citation needs both ref and doi")
        if not c.get("never"):
            fail(f"chain {cid}: the never list is empty; a chain without "
                 f"stated non-claims will be over-read")

        stages = c.get("stages", [])
        if len(stages) < 2:
            fail(f"chain {cid}: fewer than two stages is not a relay")
        cerebellum_stages = 0
        for si, s in enumerate(stages):
            n_stages += 1
            if not s.get("label"):
                fail(f"chain {cid} stage {si}: missing label")
            if not s.get("label_en"):
                fail(f"chain {cid} stage {si}: missing label_en; the Spanish "
                     f"page renders label, the upstream English pages render "
                     f"label_en, and a chain missing one renders blank there")
            assets = s.get("assets", [])
            if not assets:
                fail(f"chain {cid} stage {si}: a stage with no asset cannot "
                     f"be lit; drop the stage or give it a marker")
            stage_has_cerebellum = False
            for a in assets:
                kind = a.get("kind")
                if kind not in ASSET_KINDS:
                    fail(f"chain {cid} stage {si}: unknown asset kind {kind}")
                elif kind == "parcel":
                    code = a.get("code", "")
                    for h in "LR":
                        if f"{h}_{code}_ROI" not in glasser[h].values():
                            fail(f"chain {cid} stage {si}: parcel {code} "
                                 f"missing from hemisphere {h} of the "
                                 f"shipped atlas")
                elif kind == "deep":
                    if a.get("code") not in DEEP:
                        fail(f"chain {cid} stage {si}: deep code "
                             f"{a.get('code')} is not one of the seven "
                             f"Melbourne S1 meshes {sorted(DEEP)}")
                elif kind == "marker":
                    n_markers += 1
                    mni = a.get("mni")
                    if (not isinstance(mni, list) or len(mni) != 3
                            or not all(isinstance(v, (int, float))
                                       for v in mni)):
                        fail(f"chain {cid} stage {si}: marker needs a "
                             f"numeric [x, y, z] MNI triple, got {mni}")
                    elif not (-90 < mni[0] < 90 and -130 < mni[1] < 95
                              and -100 < mni[2] < 110):
                        fail(f"chain {cid} stage {si}: MNI coordinate out "
                             f"of plausible range {mni}")
                    if not a.get("source"):
                        fail(f"chain {cid} stage {si}: a marker with no "
                             f"source is a dot someone made up; name where "
                             f"the coordinate comes from")
                    if "bilateral" not in a:
                        fail(f"chain {cid} stage {si}: marker must state "
                             f"bilateral true or false explicitly")
                elif kind == "cerebellum":
                    stage_has_cerebellum = True
            if stage_has_cerebellum:
                cerebellum_stages += 1
        if cerebellum_stages > 1:
            fail(f"chain {cid}: at most one cerebellum stage is allowed; "
                 f"the site has a single cerebellum mesh")
        cerebellum_total += cerebellum_stages

        for hi, h in enumerate(c.get("hops", [])):
            frm, to = h.get("from"), h.get("to")
            for name, v in (("from", frm), ("to", to)):
                if not isinstance(v, int) or not 0 <= v < len(stages):
                    fail(f"chain {cid} hop {hi}: {name} index {v} is not a "
                         f"stage index in range 0..{len(stages) - 1}")
            if frm == to:
                fail(f"chain {cid} hop {hi}: a hop from a stage to itself "
                     f"draws nothing")
            ev = h.get("evidence")
            if ev not in EVIDENCE:
                fail(f"chain {cid} hop {hi}: unknown evidence {ev}")
            if ev == "measured":
                n_measured += 1
                b = h.get("bundle")
                if not b:
                    fail(f"chain {cid} hop {hi}: evidence 'measured' with "
                         f"no bundle id; a measured hop must name the "
                         f"geometry it rides, or be relabelled association")
                elif b not in bundles:
                    fail(f"chain {cid} hop {hi}: bundle {b} is not in the "
                         f"shipped tract atlas; nearby geometry must be "
                         f"labelled schematic, not measured")
            elif "bundle" in h:
                fail(f"chain {cid} hop {hi}: only a measured hop may carry "
                     f"a bundle; an {ev} hop naming a bundle will be read "
                     f"as measurement")

    ok(f"{len(chains)} chains, ids unique, all domains known")
    ok(f"{n_stages} stages, every parcel present in both hemispheres, "
       f"every deep code a Melbourne mesh, every marker sourced")
    ok(f"{n_measured} measured hops, every bundle in the tract atlas")

    text = open(path, encoding="utf-8").read()
    for ch, name in (("\\u2014", "em dash"), ("\\u2013", "en dash")):
        if ch in text:
            fail(f"prose contains an {name}, which the house style forbids")
    ok("no em or en dashes anywhere in the file")

    if fail.count:
        raise SystemExit(f"{fail.count} problems; nothing should render "
                         f"from this file until they are fixed")
    print("psychiatry-chains.json is internally consistent and atlas-consistent")
    print(f"summary: {len(chains)} chains, {n_stages} stages, "
          f"{n_measured} measured hops, {n_markers} markers")


if __name__ == "__main__":
    main()
