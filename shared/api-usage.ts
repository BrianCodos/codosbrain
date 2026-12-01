export interface TokenUsage { attempts: number; inputTokens: number; outputTokens: number }
export interface PricedUsage extends TokenUsage { estimatedUsd: string }

// Standard text pricing, verified 2026-12-01. All current app calls use this model.
// Estimates use recorded tokens; provider discounts, taxes and external usage are excluded.
export const geminiPricing = {
  model: 'gemini-3.1-flash-lite', currency: 'USD', checkedAt: '2026-12-01',
  inputPerMillion: '0.25', outputPerMillion: '1.50',
  inputNanoUsdPerToken: 250, outputNanoUsdPerToken: 1500,
  source: 'https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite',
} as const;

export function priceUsage(usage: TokenUsage): PricedUsage {
  const nano = BigInt(usage.inputTokens) * BigInt(geminiPricing.inputNanoUsdPerToken)
    + BigInt(usage.outputTokens) * BigInt(geminiPricing.outputNanoUsdPerToken);
  return {...usage, estimatedUsd: `${nano / 1_000_000_000n}.${(nano % 1_000_000_000n).toString().padStart(9, '0')}`};
}

export interface ApiUsageSummary {
  model: string; day: string; month: string; timeZone: string; updatedAt: string;
  dailyLimit: number; today: PricedUsage; monthToDate: PricedUsage;
  pricing: typeof geminiPricing;
}
