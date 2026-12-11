import assert from "node:assert/strict";
import test from "node:test";
import { calculate, sample, type Draft } from "../lib/meal.ts";

const only = (patch = {}): Draft => ({
  ...sample, ingredients: [{ name: "Rice", quantity: 500, unit: "g", package_quantity: 1, package_unit: "kg", package_price: 4, ...patch }],
});

test("scales servings, converts grams to kilograms and buys whole packages", () => {
  const result = calculate({ ...only(), target_servings: 10 }, "personal");
  assert.equal(result.rows[0].scaled, 1250);
  assert.equal(result.consumed, 5);
  assert.equal(result.shopping, 8);
  assert.equal(result.perServing, 0.5);
  assert.equal(result.budgetLeft, 17);
});

test("supports pounds, ounces, liters, milliliters, and count", () => {
  assert.equal(calculate(only({ quantity: 16, unit: "oz", package_unit: "lb" }), "personal").shopping, 4);
  assert.equal(calculate(only({ unit: "mL", package_unit: "L" }), "personal").consumed, 2);
  assert.equal(calculate(only({ quantity: 5, unit: "count", package_unit: "count", package_quantity: 2 }), "personal").shopping, 12);
  assert.equal(calculate(only({ quantity: 0.3, unit: "kg", package_quantity: 100, package_unit: "g" }), "personal").shopping, 12);
});

test("incompatible or incomplete pricing suppresses totals", () => {
  assert.equal(calculate(only({ package_unit: "L" }), "personal").shopping, null);
  assert.equal(calculate(only({ package_price: null }), "personal").perServing, null);
  assert.equal(calculate(only({ package_quantity: 0 }), "personal").consumed, null);
  assert.equal(calculate(only({ package_price: 0 }), "personal").consumed, 0);
});

test("servings outside 1 through 1000 cannot produce cost totals", () => {
  for (const value of [null, 0, 1.5, 1001]) {
    assert.equal(calculate({ ...only(), target_servings: value }, "personal").perServing, null);
  }
  assert.equal(calculate({ ...only(), target_servings: 1000 }, "personal").consumed, 500);
});

test("business price uses margin on sales, with cent rounding on the serving price", () => {
  const result = calculate({ ...only(), packaging: 2, labor: 2, overhead: 1, margin: 30 }, "business");
  assert.equal(result.total, 7);
  assert.equal(result.price, 10);
  assert.equal(result.revenue, 10);
  assert.equal(result.profit, 3);
  const rounded = calculate({ ...only(), packaging: 0, labor: 0, overhead: 0, margin: 30 }, "business");
  assert.equal(rounded.revenue, 2.88);
  assert.ok(Math.abs(rounded.profit! - 0.88) < 1e-12);
  assert.equal(calculate({ ...only(), margin: 100 }, "business").price, null);
});
