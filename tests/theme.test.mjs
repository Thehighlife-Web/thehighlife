import assert from "node:assert/strict";
import test from "node:test";
import { THEME_KEY, restoreTheme, toggleTheme } from "../lib/theme.ts";

function setup(t, store) {
  const dataset = {};
  for (const [name, value] of Object.entries({ document: { documentElement: { dataset } }, localStorage: store })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  return dataset;
}

test("dark by default, saved light on revisit, back to dark without changing other keys", t => {
  const stored = new Map([["other", "kept"]]);
  const data = setup(t, {
    getItem: key => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
    removeItem: key => stored.delete(key),
  });
  restoreTheme();
  assert.equal(data.theme, undefined);
  toggleTheme();
  assert.equal(data.theme, "light");
  assert.equal(stored.get(THEME_KEY), "light");
  delete data.theme;
  restoreTheme();
  assert.equal(data.theme, "light");
  toggleTheme();
  assert.equal(data.theme, undefined);
  assert.deepEqual([...stored], [["other", "kept"]]);
  stored.set(THEME_KEY, "invalid");
  restoreTheme();
  assert.equal(data.theme, undefined);
});

test("blocked storage still allows both themes in this document", t => {
  function blocked() { throw new Error("Storage unavailable"); }
  const data = setup(t, { getItem: blocked, setItem: blocked, removeItem: blocked });
  restoreTheme();
  assert.equal(data.theme, undefined);
  toggleTheme();
  restoreTheme();
  assert.equal(data.theme, "light");
  toggleTheme();
  assert.equal(data.theme, undefined);
});
