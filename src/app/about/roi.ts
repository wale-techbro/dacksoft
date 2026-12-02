export type RoiInputs = {
  conversationsPerMonth: number;
  handlingMinutes: number;
  hourlyCostNgn: number;
  assistSharePercent: number;
  promptsPerAssistedConversation: number;
};

export function calculateSupportRoi(inputs: RoiInputs) {
  const assistedConversations = inputs.conversationsPerMonth * inputs.assistSharePercent / 100;
  const hoursFreed = assistedConversations * inputs.handlingMinutes / 60;
  const laborCapacityNgn = hoursFreed * inputs.hourlyCostNgn;
  const estimatedAiCostNgn = assistedConversations * inputs.promptsPerAssistedConversation;
  return {
    assistedConversations,
    hoursFreed,
    laborCapacityNgn,
    estimatedAiCostNgn,
    estimatedNetCapacityNgn: laborCapacityNgn - estimatedAiCostNgn,
  };
}
