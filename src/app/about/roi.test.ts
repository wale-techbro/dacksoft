import { describe, expect, it } from "vitest";
import { calculateSupportRoi } from "./roi";

describe("support ROI estimate", () => {
  it("estimates assisted cases, capacity hours and one-naira prompt costs", () => {
    expect(calculateSupportRoi({ conversationsPerMonth: 1000, handlingMinutes: 8, hourlyCostNgn: 2500, assistSharePercent: 30, promptsPerAssistedConversation: 10 })).toEqual({
      assistedConversations: 300,
      hoursFreed: 40,
      laborCapacityNgn: 100000,
      estimatedAiCostNgn: 3000,
      estimatedNetCapacityNgn: 97000,
    });
  });
});
