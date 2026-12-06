(() => {
  const SKIP = ".site-header, .demo-tag, .menu, .cursor, .preloader, [aria-hidden='true']";
  const BLOCK = "h1,h2,h3,h4,p,li,blockquote,a,button,label,.pill,.chip-card,.callout,.stat,.mini-stat,.field";
  const vw = document.documentElement.clientWidth;

  const visible = (el) => {
    let n = el;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.05) return false;
      n = n.parentElement;
    }
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  };

  const all = [...document.querySelectorAll("body *")].filter((el) => !el.closest(SKIP));
  const leaves = all.filter(
    (el) =>
      (el.tagName === "IMG" || el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA" ||
        [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) && visible(el)
  );

  const rects = leaves.map((el) => {
    const r = el.getBoundingClientRect();
    return { el, r, block: el.closest(BLOCK) || el };
  });

  const overlaps = [];
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (a.block === b.block) continue;
      if (a.block.contains(b.el) || b.block.contains(a.el)) continue;
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 3 && y > 3) {
        const name = (e) => (e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "") + " «" + (e.textContent || e.alt || "").trim().slice(0, 28) + "»");
        overlaps.push(`${name(a.el)}  ×  ${name(b.el)}  [${Math.round(x)}x${Math.round(y)}]`);
      }
    }
  }

  const overflowX = [];
  all.forEach((el) => {
    if (!visible(el)) return;
    if (el.closest(".marquee, .partners__track, .pd__giant, .footer__giant")) return;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 || r.left < -1) overflowX.push(el.tagName.toLowerCase() + "." + String(el.className).split(" ")[0] + ` (${Math.round(r.left)}→${Math.round(r.right)})`);
  });

  const clipped = [];
  document.querySelectorAll("h1,h2,h3,p,a,button,span,strong").forEach((el) => {
    if (el.closest(SKIP) || !visible(el)) return;
    if (el.classList.contains("w") || el.classList.contains("wi")) return;
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== "visible") clipped.push(el.tagName + " «" + el.textContent.trim().slice(0, 30) + "»");
  });

  return JSON.stringify({
    viewport: innerWidth + "x" + innerHeight,
    docScrollWidth: document.documentElement.scrollWidth,
    horizontalScroll: document.documentElement.scrollWidth > vw,
    checked: rects.length,
    overlaps: overlaps.slice(0, 40),
    overlapCount: overlaps.length,
    overflowX: [...new Set(overflowX)].slice(0, 20),
    clipped: clipped.slice(0, 20),
    brokenImages: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
    errors: window.__errs || [],
  });
})();
