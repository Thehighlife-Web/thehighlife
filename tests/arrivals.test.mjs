import test from "node:test";
import assert from "node:assert/strict";
import { asArrival, rotateArrivals } from "../lib/arrivals.ts";
import { eligibleSellers } from "../lib/topSellers.ts";

const item = {
  id: 42, name: "House | Flower | 3.5g | Example", brand: "House", brandId: "23", categoryId: "8",
  imageUrl: "https://d3ilo4wq1uvg39.cloudfront.net/aBcD/+/X0=", inStock: 1, inventory: 3, price: "31.00",
};

test("only public display fields, no member prices, wholesale costs or quantities", () => {
  assert.deepEqual(asArrival({ ...item, customerPrice: 20, cost: 4, sku: "x", token: "private" }), {
    id: 42, brand: "House", title: "Example", details: "Flower · 3.5g", brandId: 23, photo: item.imageUrl, price: 31,
  });
  for (const bad of [{ id: 0 }, { id: NaN }, { imageUrl: "" }, { imageUrl: "https://not-the-store.example/abc" },
    { imageUrl: "http://d3ilo4wq1uvg39.cloudfront.net/a" }, { categoryId: 45 }, { hasCustomerPrice: true },
    { price: NaN }, { price: "" }, { price: 0.01 }, { salePrice: 0.01 }, { salePrice: "invalid" }]) {
    assert.equal(asArrival({ ...item, ...bad }), null);
  }
});

test("show public markdowns with cents, leaving regular and multi-buy prices alone", () => {
  for (const salePrice of ["", undefined, null, 0, "0.00", 31]) {
    const result = asArrival({ ...item, salePrice, coupons: [{ displayText: "B1G1" }] });
    assert.equal(result.price, 31);
    assert.equal(result.was, undefined);
  }
  const result = asArrival({ ...item, price: 10, salePrice: "7.75", coupons: [{ displayText: "2 for $12" }] });
  assert.equal(result.price, 7.75);
  assert.equal(result.was, 10);
});

test("each SKU points to the whole Proteus brand, even with missing categories or a series in the name", () => {
  const rows = [item, { ...item, id: 43, categoryId: "", brandId: 187, brand: "TheHighLife", name: "The High Life | Pink Certz | 1g | Rosin | Hybrid" }];
  const products = rows.map(asArrival);
  assert.equal(products[1].id, 43);
  assert.equal(products[1].brandId, 187);
  assert.equal(products[1].brand, "The High Life");
  assert.equal(products[1].title, "Pink Certz");
  assert.equal(products[1].details, "1g · Rosin · Hybrid");
  const series = asArrival({ ...item, brand: "Mfused", brandId: 68, name: "Mfused Super Fog | Northern Lights | 2g" });
  assert.equal(series.brand, "Mfused");
  assert.equal(series.details, "Super Fog · 2g");
  assert.equal(series.brandId, 68);
});

test("never link to an unfiltered menu or a guessed brand", () => {
  for (const brandId of [undefined, "", 0, -1, null, "15&pid=6", "x", 2.3]) {
    assert.equal(asArrival({ ...item, brandId }), null);
  }
  assert.equal(asArrival({ ...item, brand: "" }), null);
});

test("brand rotation keeps every unique photographed, available item", () => {
  const rows = [item, { ...item, id: 44 }, { ...item, id: 45, brand: "Desk", brandId: 28, name: "Desk | Example | 1g" },
    { ...item, id: 46, inStock: 0 }, { ...item, id: 47, price: 0.01 }, { ...item, id: 48, name: "PROMO | item" },
    { ...item, id: 45 }, { ...item, id: 49, imageUrl: "" }];
  const items = eligibleSellers(rows, Infinity).map(asArrival).filter(Boolean);
  assert.deepEqual(rotateArrivals([...items, items[2]]).map(x => x.id), [42, 45, 44]);
});
