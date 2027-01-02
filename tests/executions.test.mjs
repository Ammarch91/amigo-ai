import { test, expect } from "bun:test";
import { formatDuration } from "../src/lib/executions.ts";

test("formatDuration renders milliseconds, seconds and minutes", () => {
  expect(formatDuration(0)).toBe("—");
  expect(formatDuration(-5)).toBe("—");
  expect(formatDuration(420)).toBe("420 ms");
  expect(formatDuration(1234)).toBe("1.23 s");
  expect(formatDuration(45678)).toBe("45.7 s");
  expect(formatDuration(125000)).toBe("2m 5s");
});
