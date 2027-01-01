import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("printful checkout order recording", () => {
  it("includes the required amount columns in the immediate paid order insert", () => {
    const source = readFileSync("supabase/functions/printful-checkout/index.ts", "utf8");
    const rowStart = source.indexOf("const baseRow");
    const insertStart = source.indexOf(".insert(baseRow)");
    expect(rowStart).toBeGreaterThanOrEqual(0);
    expect(insertStart).toBeGreaterThan(rowStart);

    const initialRow = source.slice(rowStart, insertStart);
    expect(initialRow).toContain("subtotal_cents: 0");
    expect(initialRow).toContain("shipping_cents: 0");
    expect(initialRow).toContain("total_cents: payment.paidCents");
  });
});
