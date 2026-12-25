import { expect, test } from "vitest";
import { binarySearchSteps } from "./searchRace";

test("binary search finds every position within log2(n) steps", () => {
  for (const size of [1, 2, 7, 230]) {
    for (let target = 0; target < size; target++) {
      const steps = binarySearchSteps(size, target);
      expect(steps.at(-1)).toBe(target);
      expect(steps.length).toBeLessThanOrEqual(Math.floor(Math.log2(size)) + 1);
    }
  }
});
