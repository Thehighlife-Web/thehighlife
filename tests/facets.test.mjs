import test from "node:test";
import assert from "node:assert/strict";
import {
  countFacets, facetLabel, facetsOf, facetValue, joinSorted, matches, parseFacets, splitIds, terpeneOf, toggle,
} from "../lib/facets.ts";

const of = (name, rest = {}) => facetsOf({ name, dominance: "", ...rest }).join();

test("strain type: the name first, then Proteus's field, then the short description", () => {
  assert.equal(of("Munchies | Edible | 100MG | Cherry Charge | Sativa", { dominance: "Hybrid", thc: "98" }), "sativa,thc");
  assert.equal(of("1937 | Flower | 3.5g | Blue Star", { dominance: "Hybrid", thc: "23.8" }), "hybrid,thc");
  assert.equal(of("Off hours | Euphoric | 100mg", { shortDescription: "Hyprid" }), "hybrid,thc");
  assert.equal(of("Black Label | Gotham Og | 1g | 510 Cart (indica)"), "indica,thc");
  assert.equal(of("Some Flower | 3.5g", { dominance: "Sativa Leaning" }), "sativa,thc");
  assert.equal(of("Runtz | Flower | Sativa-Hybrid"), "sativa,hybrid,thc");
});

test("a trace of CBD does not make a CBD product", () => {
  assert.equal(of("Nick's | Flower | 3.5g", { thc: "24.77", cbd: "0.2668" }), "thc");
  assert.equal(of("Nerd Bar | Mangonade | 2g | AIO", { thc: "87.336", cbd: "1.873" }), "thc");
  assert.equal(of("PAX | Sweet Berry Sleep | 1g", { thc: "39.23", cbd: "31.3" }), "thc,cbd");
  assert.equal(of("Off hours | Offline. (sleep) | .5G", { thc: "73.66", cbd: "7.77" }), "thc,cbd");
  assert.equal(of("OP 6| Cooling Cream | CBD"), "cbd");
});

test("a description never decides: many claim CBD the lab didn't find", () => {
  assert.equal(of("WYLD | Marionberry | 100mg", { thc: "99", cbd: "0", description: "100mg of hemp-derived CBD, CBN" }), "thc");
});

test("cannabinoids written in the name, however they are joined", () => {
  assert.equal(of("WYLD | Boysenberry | 1:1:1 THC:CBD:CBN", { thc: "110", cbd: "101" }), "thc,cbd,cbn");
  assert.equal(of("Ayrloom | Sunny Days | 2:1 THC CBC"), "thc,cbc");
  assert.equal(of("Camino | 2:1 THC:THCV"), "thc,thcv");
  assert.equal(of("Mr. Moxey's | Peppermint | 3:1 CBG:THC"), "thc,cbg");
  assert.equal(of("BIC | Lighter"), "");
});

test("the choice survives the page address, and JSCart's own strain ids are left alone", () => {
  assert.equal(facetValue(["cbn", "sativa"]), "sativa.cbn");
  assert.deepEqual(parseFacets("cbn.sativa"), ["sativa", "cbn"]);
  for (const other of ["", null, undefined, "1367", "sativa.1367", "purple"]) assert.equal(parseFacets(other), null);
  assert.equal(facetLabel(["sativa", "hybrid", "thc", "cbn"]), "Sativa & Hybrid, THC + CBN");
  assert.deepEqual(toggle(["cbn"], "sativa"), ["sativa", "cbn"]);
  assert.deepEqual(toggle(["sativa", "cbn"], "sativa"), ["cbn"]);
});

test("strain types widen, cannabinoids narrow, and the counts say what a tap will show", () => {
  assert.ok(matches(["hybrid", "thc"], ["sativa", "hybrid"]));
  assert.ok(!matches(["sativa", "thc"], ["thc", "cbn"]));
  const list = [["sativa", "thc"], ["sativa", "thc", "cbn"], ["indica", "thc", "cbn"], ["thc", "cbd"], []];
  const { sativa, indica, hybrid, thc, cbd, cbn, cbg, cbc, thcv } = countFacets(list, []);
  assert.deepEqual({ sativa, indica, hybrid, thc, cbd, cbn, cbg, cbc, thcv }, { sativa: 2, indica: 1, hybrid: 0, thc: 4, cbd: 1, cbn: 2, cbg: 0, cbc: 0, thcv: 0 });
  const next = countFacets(list, ["sativa"]);
  assert.equal(next.cbn, 1);
  assert.equal(next.indica, 1); // "or Indica": that many more
  assert.equal(countFacets(list, ["cbn"]).sativa, 1);
});

test("long id lists are cut to fit Proteus's address limit, losing none", () => {
  const ids = Array.from({ length: 1100 }, (_, i) => 1000 + i * 3);
  const parts = splitIds(ids, 1900);
  assert.ok(parts.length === 3 && parts.every((p) => p.length <= 1900));
  assert.deepEqual(parts.join(",").split(",").map(Number), ids);
  assert.deepEqual(splitIds([], 1900), []);
});

test("the pieces of a long list are put back in one order", () => {
  const a = [{ id: 9, thc: "30" }, { id: 2, thc: "10" }];
  const b = [{ id: 7, thc: 25 }];
  assert.deepEqual(joinSorted([a, b], "THC_hightolow").map((p) => p.id), [9, 7, 2]);
  assert.deepEqual(joinSorted([a, b], "newest").map((p) => p.id), [9, 7, 2]);
  assert.deepEqual(joinSorted([a, b], "popular").map((p) => p.id), [9, 7, 2]);
  assert.deepEqual(joinSorted([a], "popular"), a);
  assert.deepEqual(joinSorted([], "popular"), []);
});

test("terpenes: however the lab writes them, and only the eight on the menu", () => {
  assert.equal(terpeneOf("Beta-caryophyllene"), "caryophyllene");
  assert.equal(terpeneOf("alpha-Pinene"), "pinene");
  assert.equal(terpeneOf("Beta-Myrcene"), "myrcene");
  assert.equal(terpeneOf("Terpinolene"), "terpinolene");
  for (const other of ["Terpinene", "Guaiol", "Caryophyllene Oxide", ""]) assert.equal(terpeneOf(other), null);
  assert.equal(facetValue(["myrcene", "limonene", "indica"]), "indica.limonene.myrcene");
  assert.deepEqual(parseFacets("indica.limonene.myrcene"), ["indica", "limonene", "myrcene"]);
  assert.equal(facetLabel(["indica", "cbd", "limonene"]), "Indica, CBD + Limonene");
  assert.ok(matches(["indica", "thc", "limonene", "myrcene"], ["indica", "limonene", "myrcene"]));
  assert.ok(!matches(["indica", "thc", "limonene"], ["limonene", "myrcene"]));
});
