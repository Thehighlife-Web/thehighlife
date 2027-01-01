import test from "node:test";
import assert from "node:assert/strict";
import { arrivalDay, inArrivalWindow, asArrival, rotateArrivals, creationField, currentCreationDays } from "../lib/arrivals.ts";
import { eligibleSellers } from "../lib/topSellers.ts";

const now = new Date("2027-01-02T02:30:00Z"); // still January 1 in West Babylon
test("catalog dates can use SQL, US or ColdFusion format, and never come from stock changes", () => {
  for (const key of ["created", "created_at", "productDateCreated", "CREATION_DATE", "createdOn"]) {
    assert.ok(creationField(key));
  }
  for (const key of ["received", "last_updated", "last_sale", "package_created", "createdby", "release_date"]) {
    assert.ok(!creationField(key));
  }
  for (const value of ["2026-11-13 15:09:52.467", "November, 13 2026 10:12:00", "11/13/2026", "Nov 13, 2026 20:00:00 -0500"]) {
    assert.equal(arrivalDay(value), arrivalDay("2026-11-13"));
  }
});
test("New York date range is 50 days including today, spanning the new year", () => {
  for (const [date,expected] of [["2026-11-12",false],["2026-11-13",true],["2027-01-01 00:00:00.000",true],["2027-01-02",false],["2027-01-02T02:29:00Z",true]]) {
    assert.equal(inArrivalWindow(arrivalDay(date), now),expected, date);
  }
  assert.equal(arrivalDay("2026-11-13T02:00:00Z"),arrivalDay("2026-11-12"));
  assert.equal(arrivalDay("2026-11-01") - arrivalDay("2026-10-31"), 1);
  for (const bad of [null,undefined,"","2027-02-29","2026-12-07 67:00:00",123]) assert.equal(arrivalDay(bad),null);
});
const item={id:42,name:"House | Flower | 3.5g | Example",brand:"House",imageUrl:"https://d3ilo4wq1uvg39.cloudfront.net/aBcD/+/X0=",stock:2,inStock:true,inventory:3,price:31};
test("only public display fields, no credentials, wholesale or quantities",()=>{
  assert.deepEqual(asArrival({...item,cost:4, sku:"x", token:"private"},8),{id:42,brand:"House",title:"Example",details:"Flower · 3.5g",category:8,photo:item.imageUrl});
  for (const bad of [{id:0},{id:NaN},{imageUrl:""},{imageUrl:"https://not-the-store.example/abc"},{imageUrl:"http://d3ilo4wq1uvg39.cloudfront.net/a"},{categoryId:45}]) assert.equal(asArrival({...item,...bad}),null);
});
test("brand rotation keeps every unique photographed, available item",()=>{
  const rows=[item,{...item,id:44},{...item,id:45,name:"Desk | Example | 1g"},{...item,id:46,inStock:0},{...item,id:47,price:0.01},{...item,id:48,name:"PROMO | item"},{...item,id:45}];
  const a=eligibleSellers(rows,Infinity).map(p=>asArrival(p));
  assert.deepEqual(rotateArrivals([...a,a[2]]).map(x=>x.id),[42,45,44]);
});

test("two-column import keeps the exact 50-day window and ignores restocks or ambiguous product IDs", () => {
  const csv = '\uFEFF"id","created"\r\n---,---\r\n"12","2026-11-13 15:09:52.467"\r\n13,2026-11-12\r\n14,2027-01-01\r\n15,2027-01-02\r\n16,2026-11-15\r\n16,2026-12-30\r\n17,bad';
  assert.deepEqual([...currentCreationDays(csv, now).keys()], [12, 14]);
  assert.deepEqual([...currentCreationDays(csv, new Date("2027-01-02T05:00:00Z")).keys()], [14, 15]);
  assert.deepEqual([...currentCreationDays('Created At,Product ID\n"December, 24 2026 12:03:04",23', now).keys()], [23]);
  assert.equal(currentCreationDays("id\tcreated\n25\t12/22/2026", now).size, 1);
  assert.deepEqual([...currentCreationDays("id,created\\n25,2026-12-22\\n30,2026-11-12", now).keys()], [25]);
  for (const input of [undefined, "", "id,updated\n1,2026-12-01", "id,created,cost\n12,2026-12-31,10", "id,created\n3,2026-12-31,3"]) {
    assert.equal(currentCreationDays(input, now).size, 0);
  }
});
