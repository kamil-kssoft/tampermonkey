const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function setup(desktop = false) {
  const source = fs.readFileSync("medium-summarizer.js", "utf8");
  const code = source.slice(source.indexOf("    const fab = panel.querySelector"), source.indexOf("    const btnApiKey ="));
  function element() {
    const listeners = {};
    const classes = new Set();
    return {
      listeners, style: {},
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
        toggle(c, force) {
          const value = force === undefined ? !classes.has(c) : force;
          if (value) classes.add(c); else classes.delete(c);
          return value;
        },
      },
      addEventListener(type, fn) { listeners[type] = fn; },
      fire(type, props = {}) {
        listeners[type]({ type, pointerId: 1, button: 0, clientX: 120, clientY: 120,
          stopPropagation() {}, preventDefault() {}, ...props });
      },
      getBoundingClientRect: () => ({ left: 100, top: 100, width: 48, height: 48 }),
      setPointerCapture() {},
      contains: (target) => target === fab,
    };
  }
  const fab = element();
  const panel = element();
  panel.querySelector = () => fab;
  const box = element();
  const media = { matches: desktop, addEventListener(type, fn) { this.change = fn; } };
  const document = { addEventListener(type, fn) { this[type] = fn; }, getElementById: () => box };
  vm.runInNewContext(code, { panel, document, window: { matchMedia: () => media, innerWidth: 400, innerHeight: 600 }, setTimeout });
  return { fab, panel, box, media, document };
}

test("mobile tap and outside click; mode changes", () => {
  const { fab, panel, media, document } = setup();
  fab.fire("click");
  assert.ok(panel.classList.contains("summaryPanel--expanded"));
  document.click({ target: {} });
  assert.ok(!panel.classList.contains("summaryPanel--expanded"));
  media.matches = true;
  media.change();
  assert.ok(panel.classList.contains("summaryPanel--desktop"));
});

test("drag moves without opening and anchors near the edge", () => {
  const { fab, panel } = setup(true);
  fab.fire("pointerdown");
  fab.fire("pointermove", { clientX: 350, clientY: 500 });
  fab.fire("pointerup", { clientX: 350, clientY: 500 });
  fab.fire("click");
  assert.equal(panel.style.right, "22px");
  assert.equal(panel.style.bottom, "72px");
  assert.ok(!panel.classList.contains("summaryPanel--expanded"));
});

for (const [x, y] of [[-1, 120], [400, 120], [120, -1], [120, 600]]) {
  test(`drag outside ${x},${y} hides both elements`, () => {
    const { fab, panel, box } = setup();
    fab.fire("pointerdown");
    fab.fire("pointermove", { clientX: x, clientY: y });
    fab.fire("pointerup", { clientX: x, clientY: y });
    assert.equal(panel.style.display, "none");
    assert.equal(box.style.display, "none");
  });
}
