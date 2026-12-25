// node --experimental-strip-types tests/leituras/regras.mts
import assert from "node:assert/strict";
import { leituraAmbigua, primeiroMes } from "../../src/lib/formato.ts";
for (const [h, m] of [["2026-12-24", "2027-01-01"], ["2026-12-15", "2026-12-01"], ["2027-01-05", "2027-01-01"], ["2027-01-15", "2027-01-01"], ["2027-01-16", "2027-02-01"]]) assert.equal(primeiroMes(h), m, h);
for (const t of ["123.456", "1.5", "1.234.567"]) assert.equal(leituraAmbigua(t), true, t);
for (const t of ["123456", "123,5", "1.234,5", "0"]) assert.equal(leituraAmbigua(t), false, t);
console.log("12 de 12");
