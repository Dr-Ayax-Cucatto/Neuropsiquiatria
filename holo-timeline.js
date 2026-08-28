/* A timeline, so sequences are authored rather than hand-timed.
 *
 * Every staged sequence on the site so far (the strip walk, the deep tour,
 * the relay chains) has been a chain of setTimeout calls, which means the
 * choreography lives scattered through the handlers that fire it. This
 * module is the missing layer: one place to say "over the next second,
 * these opacities crossfade while the camera glides there, then this
 * fires". It is shaped like the seek-and-tween core of GSAP, small enough
 * to read in one sitting, and carries no dependency.
 *
 * Rules it enforces:
 * - Reduced motion collapses the whole timeline to its final state in one
 *   step. A sequence must therefore be authored so its end state is the
 *   truth; the motion is presentation only.
 * - Nothing renders by itself. The caller passes onTick, normally the
 *   panel's loop.once, so a stopped render loop still shows every frame
 *   of a playing timeline and shows nothing when idle.
 */

const EASES = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};

const REDUCED =
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function timeline(opts = {}) {
  const items = [];
  let dur = 0, raf = 0, t0 = 0, playing = false;

  function span(o, fallback) {
    const at = o.at == null ? dur : o.at;
    const d = o.dur == null ? fallback : o.dur;
    dur = Math.max(dur, at + d);
    return { at, d };
  }

  const tl = {
    /* Tween the named numeric properties of obj to the values in props.
       o: { at (s, default: append), dur (s), ease, onUpdate }. Start
       values are read when the tween first runs, not when it is authored,
       so tweens sequence naturally. */
    to(obj, props, o = {}) {
      const { at, d } = span(o, 0.6);
      const ease = EASES[o.ease] || EASES.inOut;
      let from = null;
      items.push({ at, d, apply(k) {
        if (!from) {
          from = {};
          for (const p in props) from[p] = obj[p];
        }
        const e = ease(k);
        for (const p in props) obj[p] = from[p] + (props[p] - from[p]) * e;
        if (o.onUpdate) o.onUpdate(e);
      } });
      return tl;
    },
    /* Drive a function with eased progress 0..1 over a span, for anything
       that is not a plain property (uniforms, colours, DOM). */
    drive(fn, o = {}) {
      const { at, d } = span(o, 0.6);
      const ease = EASES[o.ease] || EASES.inOut;
      items.push({ at, d, apply: (k) => fn(ease(k)) });
      return tl;
    },
    /* Fire once at a point in time (default: after everything so far). */
    call(fn, at) {
      const p = at == null ? dur : at;
      dur = Math.max(dur, p);
      items.push({ at: p, d: 0, fire: fn, fired: false });
      return tl;
    },
    /* A pure gap, so the next appended item starts later. */
    wait(d) { dur += d; return tl; },
    duration() { return dur; },

    play() {
      tl.stop();
      if (REDUCED) { tl.seek(dur); if (opts.onDone) opts.onDone(); return tl; }
      playing = true;
      t0 = performance.now() / 1000;
      const step = () => {
        if (!playing) return;
        const t = performance.now() / 1000 - t0;
        tl.seek(t);
        if (t >= dur) {
          playing = false;
          if (opts.onDone) opts.onDone();
          return;
        }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      return tl;
    },
    /* Apply the state of the timeline at time t. Tweens clamp; calls fire
       once when passed. Seeking to dur is the complete end state. */
    seek(t) {
      for (const it of items) {
        if (it.fire) {
          if (!it.fired && t >= it.at) { it.fired = true; it.fire(); }
        } else if (t >= it.at) {
          it.apply(Math.min(1, it.d ? (t - it.at) / it.d : 1));
        }
      }
      if (opts.onTick) opts.onTick();
      return tl;
    },
    stop() {
      playing = false;
      cancelAnimationFrame(raf);
      raf = 0;
      return tl;
    },
  };
  return tl;
}
