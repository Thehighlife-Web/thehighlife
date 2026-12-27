import test from "node:test";
import assert from "node:assert/strict";
import { eligibleSellers, loadTopSellers, MENU_API, topSellersRequest } from "../lib/topSellers.ts";

const grid = MENU_API + "?action=products&cat=0&sortby=popular&page=1&limit=20&accountId=1204&locationId=1";
const product = (id, overrides = {}) => ({ id, name: "Product " + id, price: 30, inStock: true, inventory: 3, ...overrides });

test("only the public unfiltered Best Sellers grid is replaced", () => {
  for (const path of ["/", "/menu", "/menu/"]) assert.ok(topSellersRequest(path, grid));
  for (const path of ["/deals", "/kiosk", "/shop"]) assert.equal(topSellersRequest(path, grid), null);
  for (const extra of ["brand", "strain", "filterID", "search", "coupon", "startswith", "onsale", "whatsnew", "ids", "cat"]) {
    assert.equal(topSellersRequest("/menu", grid + "&" + extra + "=1"), null);
  }
  for (const [from, to] of [["products", "product"], ["cat=0", "cat=8"], ["page=1", "page=2"], ["popular", "name"],
    ["accountId=1204", "accountId=1"], ["locationId=1", "locationId=2"], ["highlife", "other"]]) {
    assert.equal(topSellersRequest("/", grid.replace(from, to)), null);
  }
  assert.equal(topSellersRequest("/", grid, { method: "POST" }), null);
  assert.equal(topSellersRequest("/", new Request(grid, { method: "POST" })), null);
});

test("take unique eligible products in Proteus order, skipping register-only and sold-out rows", () => {
  const invalid = [
    { name: "PROMO | Product" }, { name: "OCM TEST" }, { name: "Debit Fee" }, { websiteName: "Sample | Product" },
    { inventory: 0 }, { inStock: "0" }, { price: 0.01 }, { medicalOnly: true }, { subsOnly: true }, { id: -1 },
  ];
  const rows = [...invalid.map((fields, i) => product(i + 1, fields)), product(24), product("24"), product(19), product(37)];
  assert.deepEqual(eligibleSellers(rows, 2).map(p => p.id), [24, 19]);
});

test("rank only public candidates and preserve customer prices, login settings and deal fields", async () => {
  const ids = Array.from({ length: 14 }, (_, i) => i + 1);
  const member = product(12, { hasCustomerPrice: true, customerPrice: 20, coupons: [{ id: 7 }] });
  const ranked = [product(999), product(13, { inventory: 0 }), member, product("12"), ...ids.map(id => product(id))];
  const request = topSellersRequest("/menu", grid, { headers: { "X-Auth-Token": "fixture" } });
  const result = await loadTopSellers(request, async (input, init) => {
    if (input === "/api/deal-map") {
      assert.equal(init.headers, undefined);
      return Response.json({ bestSellerCandidates: ids });
    }
    const url = new URL(input.url);
    assert.equal(url.origin + url.pathname, MENU_API);
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      action: "products", sortby: "popular", accountId: "1204", locationId: "1", ids: ids.join(","),
    });
    assert.equal(input.headers.get("X-Auth-Token"), "fixture");
    assert.equal(init.redirect, "error");
    return Response.json({ success: true, products: ranked, loginRequired: true, pagination: { hasMore: true } });
  });
  assert.deepEqual(result.data.products.map(p => p.id), [12, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(result.data.products[0], member);
  assert.equal(result.data.loginRequired, true);
  assert.deepEqual(result.data.pagination, { page: 1, totalCount: 10, totalPages: 1, hasMore: false });
});

test("an incomplete or invalid candidate map cannot trigger an unrestricted product lookup", async () => {
  for (const bestSellerCandidates of [undefined, [], [1, -2], ["123&cat=8"]]) {
    const result = await loadTopSellers(topSellersRequest("/", grid), async input => {
      assert.equal(input, "/api/deal-map");
      return Response.json({ bestSellerCandidates });
    });
    assert.equal(result, null);
  }
});
