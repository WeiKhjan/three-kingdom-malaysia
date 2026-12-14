// Guided tour: a spotlight that glides from one part of the screen to the next, with a card that explains it.
// A step can wait for the player to do something (the spotlight lets clicks through to the highlighted element),
// or do it for them. The engine knows nothing about the game; the steps are written in app.js.
//
//   const tour = new Tour({ isBusy, still });
//   tour.run(steps, { onEnd(completed) {} });
//
// A step: {
//   target: () => Element | DOMRect-like {left, top, width, height} | null   (null: a card in the middle of the screen)
//   title, body: HTML strings (already translated)
//   enter: () => void | Promise      run when the step opens
//   leave: () => void                run when the step closes, whichever way
//   skip: () => boolean              leave the step out when this is true as the step is reached
//   never: () => boolean             known in advance that the step will be left out (for the step count)
//   alt: true                        shown instead of the step before it (when that one is skipped); they share one place
//   wait: () => boolean              go on by itself once this becomes true (the player did the thing)
//   doIt: () => void, doLabel        a button that does the thing for the player
//   tap: true                        show the bobbing hand on the target and let clicks through to it
//   pad: number                      room around the target, in px
//   wide: true                       a bigger card (for the opening and closing steps)
//   intro / outro: true              the opening and closing cards, left out of the step count
//   sub: true                        a follow-up screen of the step before it, sharing its number
// }
import { t } from "../i18n.js";

const $ = (s, el = document) => el.querySelector(s);

export class Tour {
  constructor({ isBusy = () => false, still = () => false } = {}) {
    this.isBusy = isBusy; this.still = still;
    this.active = false;
  }

  run(steps, { onEnd } = {}) {
    if (this.active) this.end(false);
    this.steps = steps; this.i = -1; this.seen = new Set(); this.onEnd = onEnd; this.active = true; this.dir = 1;
    this.build();
    this.go(0);
    const loop = () => { if (!this.active) return; this.frame(); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }

  build() {
    const root = document.createElement("div");
    root.id = "tour"; root.className = `tour${this.still() ? " still" : ""}`;
    root.innerHTML = `<div class="tour-shade" data-s="t"></div><div class="tour-shade" data-s="b"></div><div class="tour-shade" data-s="l"></div><div class="tour-shade" data-s="r"></div>
      <div class="tour-block"></div><div class="tour-ring"></div><div class="tour-hand" aria-hidden="true">👆</div>
      <div class="tour-card panel" role="dialog" aria-live="polite"></div>`;
    document.body.appendChild(root);
    this.root = root; this.card = $(".tour-card", root); this.ring = $(".tour-ring", root); this.hand = $(".tour-hand", root);
    this.block = $(".tour-block", root);
    this.shades = Object.fromEntries([...root.querySelectorAll(".tour-shade")].map((el) => [el.dataset.s, el]));
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tour]");
      e.stopPropagation();
      if (!b) return;
      const k = b.dataset.tour;
      if (k === "next") this.go(this.i + 1);
      else if (k === "back") this.go(this.i - 1, -1);
      else if (k === "skip" || k === "done") this.end(k === "done");
      else if (k === "do") this.cur?.doIt?.();
    });
    this.key = (e) => {
      if (!this.active || e.target.matches?.("input,textarea")) return;
      if (e.key === "e" || e.key === "E") { e.stopImmediatePropagation(); return; }   // no ending the month mid-tour
      if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); this.end(false); }
      else if ((e.key === "Enter" || e.key === "ArrowRight") && !this.cur?.wait && !this.isBusy()) { e.stopImmediatePropagation(); e.preventDefault(); this.go(this.i + 1); }
      else if (e.key === "ArrowLeft" && this.i > 0 && !this.isBusy()) { e.stopImmediatePropagation(); e.preventDefault(); this.go(this.i - 1, -1); }
    };
    document.addEventListener("keydown", this.key, true);
  }

  async go(i, dir = 1) {
    if (!this.active) return;
    this.cur?.leave?.();
    // going back never lands on a "your turn" step: its condition is already met and it would bounce forward again
    const leaveOut = (k) => this.steps[k].skip?.() || (dir < 0 && this.steps[k].wait);
    while (i >= 0 && i < this.steps.length && leaveOut(i)) i += dir;
    if (i < 0) { i = 0; while (i < this.steps.length && this.steps[i].skip?.()) i++; }
    if (i >= this.steps.length) return this.end(true);
    this.i = i; this.cur = this.steps[i]; this.dir = dir; this.waiting = false;
    const s = this.cur, token = (this.token = {});
    this.card.classList.add("swap-out");
    try { await s.enter?.(); } catch (e) { console.warn("tour step", e); }
    if (token !== this.token || !this.active) return;
    this.render();
    this.place(true);
  }

  render() {
    const s = this.cur, n = this.steps.length;
    this.seen.add(this.i);
    // steps already passed count as they were shown; steps ahead count unless never() rules them out now (skip() often
    // depends on screens not open yet). An alt step stands in for the step before it, so the pair takes one place.
    const ahead = (x) => !x.alt && !x.never?.();
    const shown = this.steps.filter((x, k) => (k <= this.i ? this.seen.has(k) : ahead(x, k)));
    const last = this.i === n - 1 || this.steps.slice(this.i + 1).every((x) => x.skip?.());
    // follow-up screens of one step (sub: true) share its number, so the count does not jump as they appear
    const counted = shown.filter((x) => !x.intro && !x.outro && !x.sub);
    let ci = counted.indexOf(s);
    if (ci < 0 && s.sub) for (let k = this.i - 1; k >= 0 && ci < 0; k--) ci = counted.indexOf(this.steps[k]);
    this.card.className = `tour-card panel${s.wide ? " wide" : ""}${this.dir < 0 ? " from-left" : ""}`;
    this.card.innerHTML = `<div class="tour-top"><span class="kicker">${ci >= 0 && counted.length > 1 ? t("Step {n} of {total}", { n: ci + 1, total: counted.length }) : t("Guided tour")}</span>
        ${last ? "" : `<button class="tour-skip" data-tour="skip">${t("Skip tour")}</button>`}</div>
      ${s.art || ""}
      <h3>${s.title}</h3><div class="tour-body">${s.body}</div>
      ${s.wait ? `<div class="tour-wait"><i></i>${s.waitText || t("Your turn: try it.")}</div>` : ""}
      <div class="tour-foot"><span class="tour-dots">${counted.map((x, k) => `<i class="${k === ci ? "on" : k < ci ? "done" : ""}"></i>`).join("")}</span>
        <span class="tour-btns">${this.i > 0 && !last ? `<button class="btn small" data-tour="back">${t("Back")}</button>` : ""}
        ${s.doIt ? `<button class="btn small" data-tour="do">${s.doLabel || t("Show me")}</button>` : ""}
        ${s.wait ? "" : last ? `<button class="btn gold" data-tour="done">${s.doneLabel || t("Play")}</button>` : `<button class="btn gold small" data-tour="next">${s.intro ? t("Start the tour") : t("Next")}</button>`}</span></div>`;
    this.root.classList.toggle("tap", !!s.tap);
    this.card.style.animation = "none"; void this.card.offsetWidth; this.card.style.animation = "";
  }

  rect() {
    const s = this.cur;
    let r = null;
    try { r = s.target?.(); } catch { r = null; }
    if (r && typeof r.getBoundingClientRect === "function") {
      if (!r.isConnected || r.closest("[hidden]")) return null;
      r = r.getBoundingClientRect();
    }
    if (!r || !(r.width > 0) || !(r.height > 0)) return null;
    const pad = s.pad ?? 6, W = window.innerWidth, H = window.innerHeight;
    const left = Math.max(2, r.left - pad), top = Math.max(2, r.top - pad);
    return { left, top, width: Math.min(W - 2, r.left + r.width + pad) - left, height: Math.min(H - 2, r.top + r.height + pad) - top };
  }

  // every frame: follow the target as panels slide and the map moves; hide while an animation plays
  frame() {
    const busy = this.isBusy();
    this.root.classList.toggle("paused", busy);
    if (busy || !this.cur) return;
    if (this.cur.wait && !this.waiting && this.cur.wait()) {
      this.waiting = true;
      const at = this.i;
      this.card.querySelector(".tour-wait")?.classList.add("done");
      setTimeout(() => { if (this.active && this.i === at) this.go(at + 1); }, this.still() ? 0 : 450);
    }
    this.place(false);
  }

  place(force) {
    const r = this.rect(), W = window.innerWidth, H = window.innerHeight;
    const key = r ? `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}` : "none";
    if (!force && key === this.lastKey && W === this.lastW && H === this.lastH) return;
    this.lastKey = key; this.lastW = W; this.lastH = H;
    const h = r || { left: W / 2, top: H / 2, width: 0, height: 0 };
    const S = this.shades;
    Object.assign(S.t.style, { left: "0px", top: "0px", width: `${W}px`, height: `${h.top}px` });
    Object.assign(S.b.style, { left: "0px", top: `${h.top + h.height}px`, width: `${W}px`, height: `${Math.max(0, H - h.top - h.height)}px` });
    Object.assign(S.l.style, { left: "0px", top: `${h.top}px`, width: `${h.left}px`, height: `${h.height}px` });
    Object.assign(S.r.style, { left: `${h.left + h.width}px`, top: `${h.top}px`, width: `${Math.max(0, W - h.left - h.width)}px`, height: `${h.height}px` });
    const box = { left: `${h.left}px`, top: `${h.top}px`, width: `${h.width}px`, height: `${h.height}px` };
    Object.assign(this.ring.style, box); Object.assign(this.block.style, box);
    this.ring.hidden = !r;
    this.block.hidden = !!this.cur?.tap;            // clicks reach the highlighted element only when the step asks for it
    this.hand.hidden = !r || !this.cur?.tap;
    if (r) Object.assign(this.hand.style, { left: `${r.left + r.width / 2 - 14}px`, top: `${r.top + r.height - Math.min(18, r.height / 3)}px` });
    this.placeCard(r, W, H);
  }

  placeCard(r, W, H) {
    const c = this.card, phone = W <= 900, m = 12;
    c.style.maxWidth = "";
    const cw = Math.min(c.offsetWidth || 380, W - 2 * m), ch = c.offsetHeight || 200;
    let x, y;
    if (!r) { x = (W - cw) / 2; y = Math.max(m, (H - ch) / 2); }
    else if (phone) {
      x = (W - cw) / 2;
      const roomAbove = r.top - m, roomBelow = H - (r.top + r.height) - m;
      y = roomBelow >= ch + 10 ? r.top + r.height + 10 : roomAbove >= ch + 10 ? r.top - ch - 10 : roomBelow > roomAbove ? H - ch - m : m;
    } else {
      const opts = [
        [r.left + r.width / 2 - cw / 2, r.top + r.height + 14, H - (r.top + r.height) - 14 >= ch],
        [r.left + r.width / 2 - cw / 2, r.top - ch - 14, r.top - 14 >= ch],
        [r.left - cw - 16, r.top + r.height / 2 - ch / 2, r.left - 16 >= cw],
        [r.left + r.width + 16, r.top + r.height / 2 - ch / 2, W - (r.left + r.width) - 16 >= cw],
      ];
      const ok = opts.find((o) => o[2]) || [W - cw - m, H - ch - m];
      [x, y] = ok;
    }
    x = Math.max(m, Math.min(W - cw - m, x)); y = Math.max(m, Math.min(H - ch - m, y));
    c.style.left = `${Math.round(x)}px`; c.style.top = `${Math.round(y)}px`;
    c.classList.remove("swap-out");
  }

  end(completed) {
    if (!this.active) return;
    this.active = false;
    cancelAnimationFrame(this.raf);
    document.removeEventListener("keydown", this.key, true);
    try { this.cur?.leave?.(); } catch { /* ignore */ }
    const root = this.root;
    root.classList.add("closing");
    setTimeout(() => root.remove(), this.still() ? 0 : 260);
    this.onEnd?.(completed);
  }
}
