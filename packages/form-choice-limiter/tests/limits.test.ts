import { describe, it, expect, beforeEach } from "vitest";
import { createMockStorage } from "@extend-addons/shared";
import type { StorageAdapter } from "@extend-addons/shared";
import {
  getFormLimits,
  setChoiceLimit,
  processSubmission,
  getRemainingSpots,
} from "../src/server/limits";

describe("limits", () => {
  let storage: StorageAdapter;
  const formId = "test-form-123";

  beforeEach(() => {
    storage = createMockStorage();
  });

  describe("getFormLimits", () => {
    it("returns empty limits for new form", () => {
      const result = getFormLimits(storage, formId);
      expect(result).toEqual({ formId, limits: [] });
    });
  });

  describe("setChoiceLimit", () => {
    it("adds a new limit", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      const result = getFormLimits(storage, formId);
      expect(result.limits).toHaveLength(1);
      expect(result.limits[0]).toEqual({
        itemId: 1,
        choiceValue: "Option A",
        limit: 10,
        current: 0,
      });
    });

    it("updates existing limit", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      setChoiceLimit(storage, formId, 1, "Option A", 20);
      const result = getFormLimits(storage, formId);
      expect(result.limits).toHaveLength(1);
      expect(result.limits[0].limit).toBe(20);
    });

    it("handles multiple choices independently", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      setChoiceLimit(storage, formId, 1, "Option B", 5);
      setChoiceLimit(storage, formId, 2, "Yes", 50);
      const result = getFormLimits(storage, formId);
      expect(result.limits).toHaveLength(3);
    });
  });

  describe("processSubmission", () => {
    it("increments count for tracked choices", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const result = getFormLimits(storage, formId);
      expect(result.limits[0].current).toBe(1);
    });

    it("returns allowed when under limit", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      const result = processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      expect(result.allowed).toBe(true);
      expect(result.exceeded).toHaveLength(0);
    });

    it("returns exceeded when over limit", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 1);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const result = processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      expect(result.allowed).toBe(false);
      expect(result.exceeded).toHaveLength(1);
      expect(result.exceeded[0].choiceValue).toBe("Option A");
    });

    it("ignores untracked choices", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      const result = processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option B" },
      ]);
      expect(result.allowed).toBe(true);
    });
  });

  describe("getRemainingSpots", () => {
    it("returns remaining spots for all limits", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const spots = getRemainingSpots(storage, formId);
      expect(spots).toHaveLength(1);
      expect(spots[0].remaining).toBe(8);
    });

    it("returns 0 when limit reached", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 1);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const spots = getRemainingSpots(storage, formId);
      expect(spots[0].remaining).toBe(0);
    });

    it("never returns negative remaining", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 1);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const spots = getRemainingSpots(storage, formId);
      expect(spots[0].remaining).toBe(0);
    });
  });
});
