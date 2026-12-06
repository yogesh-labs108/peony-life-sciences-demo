import { createParticles } from "./particles.js";

const { gsap, ScrollTrigger, Lenis } = window;
const html = document.documentElement;
const params = new URLSearchParams(location.search);
const QA = params.has("qa");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const animate = !QA && !reduceMotion;

if (QA) html.classList.add("qa");
gsap.registerPlugin(ScrollTrigger);

/* ---------------- WebGL ---------------- */
let particles = null;
const canvas = document.querySelector(".webgl");
if (canvas) {
  try {
    particles = createParticles(canvas);
    const initial = document.body.dataset.scene || "hero";
    particles.setScene(initial);
  } catch (err) {
    html.classList.add("no-webgl");
    canvas.remove();
  }
}

/* ---------------- smooth scroll ---------------- */
let lenis = null;
if (animate) {
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  window.__lenis = lenis;
}

function scrollToTarget(target) {
  if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.4 });
  else {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    el && el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
  }
}

/* ---------------- split text ---------------- */
function splitWords(el) {
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(" "));
          } else {
            const w = document.createElement("span");
            w.className = "w";
            const wi = document.createElement("span");
            wi.className = "wi";
            wi.textContent = part;
            w.appendChild(wi);
            frag.appendChild(w);
          }
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== "BR") {
        walk(child);
      }
    });
  };
  walk(el);
  return el.querySelectorAll(".wi");
}

document.querySelectorAll("[data-split]").forEach((el) => {
  el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
  splitWords(el);
});

/* ---------------- hero brand chars ---------------- */
const brand = document.querySelector(".hero__brand");
if (brand) {
  const text = brand.dataset.text || brand.textContent.trim();
  brand.setAttribute("aria-label", text);
  brand.innerHTML = [...text]
    .map((c) => `<span class="ch${c === "." ? " dot" : ""}" aria-hidden="true">${c}</span>`)
    .join("");
}

/* ---------------- preloader + intro ---------------- */
const preloader = document.querySelector(".preloader");

function heroIntro() {
  const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
  const add = (sel, vars, at) => {
    const els = typeof sel === "string" ? document.querySelectorAll(sel) : sel;
    if (els && els.length) tl.from(els, vars, at);
  };
  if (brand) add(brand.querySelectorAll(".ch"), { yPercent: 110, duration: 1.4, stagger: 0.06 }, 0);
  add(".hero [data-split] .wi", { yPercent: 110, duration: 1.2, stagger: 0.025 }, 0.25);
  add(".hero [data-intro]", { y: 30, autoAlpha: 0, duration: 1.1, stagger: 0.08 }, 0.45);
  add(".hero__can", { scale: 0.86, autoAlpha: 0, filter: "blur(18px)", duration: 1.6 }, 0.1);
  add(".hero .chip-card", { x: -30, autoAlpha: 0, duration: 1.1, stagger: 0.12 }, 0.7);
  add(".site-header .nav", { y: -30, autoAlpha: 0, duration: 1.1 }, 0.3);
  add(".page-hero [data-split] .wi", { yPercent: 110, duration: 1.2, stagger: 0.03 }, 0.1);
  add(".page-hero [data-intro]", { y: 30, autoAlpha: 0, duration: 1, stagger: 0.08 }, 0.35);
  return tl;
}

function runPreloader() {
  if (!preloader) return Promise.resolve();
  if (!animate) {
    preloader.remove();
    html.classList.remove("is-loading");
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const counter = preloader.querySelector("[data-count-load]");
    const bar = preloader.querySelector(".preloader__bar i");
    const letters = preloader.querySelectorAll(".preloader__word span");
    const prog = { v: 0 };
    let loaded = document.readyState === "complete";
    window.addEventListener("load", () => (loaded = true), { once: true });

    gsap.to(letters, { yPercent: 0, y: 0, duration: 1, stagger: 0.05, ease: "expo.out", startAt: { yPercent: 110 } });

    const tween = gsap.to(prog, {
      v: 100,
      duration: 1.8,
      ease: "power2.inOut",
      onUpdate: () => {
        if (counter) counter.textContent = String(Math.round(prog.v)).padStart(3, "0");
        if (bar) bar.style.transform = `scaleX(${prog.v / 100})`;
      },
      onComplete: () => {
        const finish = () => {
          const out = gsap.timeline({
            onComplete: () => {
              preloader.remove();
              html.classList.remove("is-loading");
            },
          });
          out.to(letters, { yPercent: -110, duration: 0.7, stagger: 0.03, ease: "expo.in" });
          out.call(resolve, null, 0.55);
          out.to(preloader, { clipPath: "inset(0 0 100% 0)", duration: 1, ease: "expo.inOut" }, 0.5);
        };
        if (loaded) finish();
        else window.addEventListener("load", finish, { once: true });
      },
    });
    tween.play();
  });
}

runPreloader().then(() => {
  if (animate) heroIntro();
  ScrollTrigger.refresh();
});

/* ---------------- reveals ---------------- */
if (animate) {
  document.querySelectorAll("[data-split]").forEach((el) => {
    if (el.closest(".hero, .page-hero")) return;
    gsap.from(el.querySelectorAll(".wi"), {
      yPercent: 110,
      duration: 1.2,
      ease: "expo.out",
      stagger: 0.03,
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
    });
  });

  document.querySelectorAll("[data-reveal]").forEach((el) => {
    if (el.closest(".hero, .page-hero")) return;
    gsap.from(el, {
      y: 50,
      autoAlpha: 0,
      duration: 1.2,
      ease: "expo.out",
      delay: parseFloat(el.dataset.delay || 0),
      scrollTrigger: { trigger: el, start: "top 90%", once: true },
    });
  });
}

/* ---------------- counters ---------------- */
document.querySelectorAll("[data-count]").forEach((el) => {
  const end = parseFloat(el.dataset.count);
  const suffix = el.dataset.suffix || "";
  const fmt = (v) => Math.round(v).toLocaleString("en-IN") + suffix;
  if (!animate) {
    el.textContent = fmt(end);
    return;
  }
  const obj = { v: 0 };
  el.textContent = fmt(0);
  gsap.to(obj, {
    v: end,
    duration: 2.2,
    ease: "power3.out",
    onUpdate: () => (el.textContent = fmt(obj.v)),
    scrollTrigger: { trigger: el, start: "top 90%", once: true },
  });
});

/* ---------------- marquee ---------------- */
document.querySelectorAll(".marquee__track").forEach((track) => {
  if (!animate) return;
  const tween = gsap.to(track, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
  if (lenis) {
    let dir = 1;
    lenis.on("scroll", ({ velocity }) => {
      if (velocity > 0.1) dir = 1;
      if (velocity < -0.1) dir = -1;
      gsap.to(tween, { timeScale: dir * (1 + Math.min(Math.abs(velocity) * 0.35, 5)), duration: 0.3, overwrite: true });
    });
  }
});

/* ---------------- responsive scroll scenes ---------------- */
const mm = gsap.matchMedia();

mm.add("(min-width: 1024px) and (min-height: 600px)", () => {
  if (!animate) return;

  const pd = document.querySelector(".pd");
  if (pd) {
    const tl = gsap.timeline({
      scrollTrigger: { trigger: pd, start: "top top", end: "+=220%", scrub: 1, pin: true, anticipatePin: 1 },
    });
    tl.fromTo(".pd__giant", { xPercent: 6 }, { xPercent: -42, ease: "none", duration: 1 }, 0);
    tl.from(".pd__can .tilt", { scale: 0.78, rotate: -12, y: 80, ease: "power2.out", duration: 0.4 }, 0);
    tl.from(".pd__glow", { scale: 0.4, autoAlpha: 0, duration: 0.4 }, 0);
    tl.from(".pd__copy > *", { y: 40, autoAlpha: 0, stagger: 0.05, duration: 0.25 }, 0.05);
    gsap.utils.toArray(".pd .callout").forEach((c, i) => {
      tl.from(c, { x: 60, autoAlpha: 0, duration: 0.18, ease: "power2.out" }, 0.3 + i * 0.13);
    });
    tl.to(".pd__can .tilt", { rotate: 4, duration: 0.4, ease: "none" }, 0.45);
  }

  const partners = document.querySelector(".partners");
  const track = document.querySelector(".partners__track");
  if (partners && track) {
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
    gsap.to(track, {
      x: () => -distance(),
      ease: "none",
      scrollTrigger: {
        trigger: partners,
        start: "top top",
        end: () => "+=" + distance(),
        scrub: 1,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });
  }
});

/* ---------------- founder quote scrub ---------------- */
const quote = document.querySelector(".founder__quote");
if (quote) {
  const text = quote.textContent.trim();
  quote.setAttribute("aria-label", text);
  quote.innerHTML = text
    .split(" ")
    .map((w) => `<span class="qw" aria-hidden="true">${w} </span>`)
    .join("");
  if (animate) {
    gsap.fromTo(
      quote.querySelectorAll(".qw"),
      { opacity: 0.14 },
      {
        opacity: 1,
        stagger: 0.1,
        ease: "none",
        scrollTrigger: { trigger: quote, start: "top 80%", end: "bottom 45%", scrub: true },
      }
    );
  }
}

/* ---------------- particle scenes ---------------- */
if (particles) {
  document.querySelectorAll("[data-scene]").forEach((el) => {
    if (el === document.body) return;
    ScrollTrigger.create({
      trigger: el,
      start: "top 55%",
      end: "bottom 45%",
      onToggle: (self) => self.isActive && particles.setScene(el.dataset.scene),
    });
  });
}

/* ---------------- header ---------------- */
const header = document.querySelector(".site-header");
const progress = document.querySelector(".scroll-progress");
let lastY = 0;
function onScroll(y) {
  if (header) {
    header.classList.toggle("is-scrolled", y > 30);
    const hide = y > lastY && y > 400 && !html.classList.contains("menu-open");
    header.classList.toggle("is-hidden", hide);
  }
  if (progress) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  }
  lastY = y;
}
if (lenis) lenis.on("scroll", ({ scroll }) => onScroll(scroll));
else window.addEventListener("scroll", () => onScroll(window.scrollY), { passive: true });
onScroll(window.scrollY);

/* ---------------- menu ---------------- */
const burger = document.querySelector(".burger");
const menu = document.querySelector(".menu");
if (burger && menu) {
  menu.inert = true;
  burger.addEventListener("click", () => {
    const open = html.classList.toggle("menu-open");
    burger.setAttribute("aria-expanded", String(open));
    menu.inert = !open;
    if (lenis) open ? lenis.stop() : lenis.start();
  });
  menu.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => {
      html.classList.remove("menu-open");
      burger.setAttribute("aria-expanded", "false");
      menu.inert = true;
      if (lenis) lenis.start();
    })
  );
}

/* ---------------- anchors ---------------- */
document.querySelectorAll('a[href^="#"], a[href*=".html#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const href = a.getAttribute("href");
    const [path, hash] = href.split("#");
    if (!hash) return;
    const here = !path || location.pathname.endsWith(path) || (path === "index.html" && /\/$/.test(location.pathname));
    if (!here) return;
    const target = document.getElementById(hash);
    if (!target) return;
    e.preventDefault();
    scrollToTarget(target);
  });
});

/* ---------------- cursor ---------------- */
if (finePointer && !QA) {
  html.classList.add("has-cursor");
  const dot = document.querySelector(".cursor__dot");
  const ring = document.querySelector(".cursor__ring");
  const label = document.querySelector(".cursor__label");
  const pos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const ringPos = { ...pos };
  window.addEventListener(
    "pointermove",
    (e) => {
      pos.x = e.clientX;
      pos.y = e.clientY;
      dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    },
    { passive: true }
  );
  gsap.ticker.add(() => {
    ringPos.x += (pos.x - ringPos.x) * 0.18;
    ringPos.y += (pos.y - ringPos.y) * 0.18;
    ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
  });
  document.querySelectorAll("a, button, input, textarea, select, [data-cursor]").forEach((el) => {
    el.addEventListener("pointerenter", () => {
      const kind = el.dataset.cursor;
      if (kind) {
        html.classList.add("cursor-view");
        label.textContent = kind;
      } else html.classList.add("cursor-hover");
    });
    el.addEventListener("pointerleave", () => html.classList.remove("cursor-hover", "cursor-view"));
  });
}

/* ---------------- magnetic ---------------- */
if (finePointer && animate) {
  document.querySelectorAll(".magnetic").forEach((wrap) => {
    const inner = wrap.firstElementChild;
    const xTo = gsap.quickTo(wrap, "x", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
    const yTo = gsap.quickTo(wrap, "y", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
    const ixTo = inner ? gsap.quickTo(inner, "x", { duration: 0.6, ease: "elastic.out(1, 0.4)" }) : null;
    const iyTo = inner ? gsap.quickTo(inner, "y", { duration: 0.6, ease: "elastic.out(1, 0.4)" }) : null;
    wrap.addEventListener("pointermove", (e) => {
      const r = wrap.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      xTo(dx * 0.28);
      yTo(dy * 0.38);
      ixTo && ixTo(dx * 0.1);
      iyTo && iyTo(dy * 0.1);
    });
    wrap.addEventListener("pointerleave", () => {
      xTo(0);
      yTo(0);
      ixTo && ixTo(0);
      iyTo && iyTo(0);
    });
  });
}

/* ---------------- 3D tilt ---------------- */
if (finePointer && animate) {
  document.querySelectorAll("[data-tilt-zone]").forEach((zone) => {
    const el = zone.querySelector(".tilt");
    if (!el) return;
    gsap.set(el, { transformPerspective: 900 });
    const rx = gsap.quickTo(el, "rotationX", { duration: 0.8, ease: "power3.out" });
    const ry = gsap.quickTo(el, "rotationY", { duration: 0.8, ease: "power3.out" });
    zone.addEventListener("pointermove", (e) => {
      const r = zone.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      ry(px * 22);
      rx(-py * 14);
    });
    zone.addEventListener("pointerleave", () => {
      rx(0);
      ry(0);
    });
  });
}

/* ---------------- card spotlight ---------------- */
document.querySelectorAll(".card").forEach((card) => {
  card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
});

/* ---------------- form ---------------- */
document.querySelectorAll("form[data-demo]").forEach((form) => {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const note = form.querySelector(".form__note");
    if (note) {
      note.textContent = "Thank you — this is a demo, so no message was sent. On the live site this goes to marketing@peonylifesciences.com.";
      note.classList.add("is-success");
    }
    form.reset();
  });
});

/* ---------------- year ---------------- */
document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

window.addEventListener("load", () => ScrollTrigger.refresh());
