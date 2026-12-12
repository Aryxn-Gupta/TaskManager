import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isValidEmail,
  parseOptionalDate,
  parsePositiveInt,
  sanitizeString
} from "../src/utils/validators.js";

describe("validators", () => {
  it("validates email addresses", () => {
    assert.equal(isValidEmail("user@example.com"), true);
    assert.equal(isValidEmail("bad-email"), false);
    assert.equal(isValidEmail(null), false);
  });

  it("parses positive integers", () => {
    assert.equal(parsePositiveInt("5"), 5);
    assert.equal(parsePositiveInt(12), 12);
    assert.equal(parsePositiveInt("0"), null);
    assert.equal(parsePositiveInt("-3"), null);
    assert.equal(parsePositiveInt("abc"), null);
  });

  it("parses optional dates", () => {
    assert.equal(parseOptionalDate(""), null);
    assert.equal(parseOptionalDate(null), null);
    assert.ok(parseOptionalDate("2026-01-15") instanceof Date);
    assert.equal(parseOptionalDate("not-a-date"), "INVALID");
  });

  it("sanitizes strings", () => {
    assert.equal(sanitizeString("  hello  "), "hello");
    assert.equal(sanitizeString(123), "");
  });
});
