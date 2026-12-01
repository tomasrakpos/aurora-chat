/**
 * Usage estimation. Cost figures are ONLY produced for models with a known
 * list price and ONLY when the provider reported token counts. Otherwise we
 * say "not reported" — we never fabricate usage.
 */

interface ModelPrice {
  inputPer1M: number;
  outputPer1M: number;
}

const PRICES: Record<string, ModelPrice> = {
  'gpt-4o': { inputPer1M: 2.5, outputPer1M: 10 },
  'gpt-4o-mini': { inputPer1M: 0.15, outputPer1M: 0.6 },
  'gpt-4.1': { inputPer1M: 2.0, outputPer1M: 8.0 },
  'gpt-4.1-mini': { inputPer1M: 0.4, outputPer1M: 1.6 },
  'o3-mini': { inputPer1M: 1.1, outputPer1M: 4.4 },
  'deepseek-chat': { inputPer1M: 0.28, outputPer1M: 0.42 },
  'deepseek-reasoner': { inputPer1M: 0.55, outputPer1M: 2.19 },
  'mistral-large-latest': { inputPer1M: 2.0, outputPer1M: 6.0 },
  'mistral-small-latest': { inputPer1M: 0.1, outputPer1M: 0.3 },
  'codestral-latest': { inputPer1M: 0.3, outputPer1M: 0.9 },
  'llama-3.3-70b-versatile': { inputPer1M: 0.59, outputPer1M: 0.79 },
  'llama-3.1-8b-instant': { inputPer1M: 0.05, outputPer1M: 0.08 },
  'gemma2-9b-it': { inputPer1M: 0.2, outputPer1M: 0.2 }
};

/** Prefix match so openrouter-style "vendor/model" ids resolve too. */
function lookupPrice(model?: string | null): ModelPrice | null {
  if (!model) return null;
  const normalized = model.toLowerCase();
  if (PRICES[normalized]) return PRICES[normalized];
  const tail = normalized.split('/').pop() ?? normalized;
  if (PRICES[tail]) return PRICES[tail];
  return null;
}

export function estimateCostUsd(
  model: string | null | undefined,
  usage?: { promptTokens?: number; completionTokens?: number }
): number | null {
  if (!usage || (usage.promptTokens === undefined && usage.completionTokens === undefined)) return null;
  const price = lookupPrice(model);
  if (!price) return null;
  const inTok = usage.promptTokens ?? 0;
  const outTok = usage.completionTokens ?? 0;
  const cost = (inTok / 1_000_000) * price.inputPer1M + (outTok / 1_000_000) * price.outputPer1M;
  return Math.round(cost * 1e6) / 1e6;
}
