import type { AgentRecord, FileRecord } from '@/types/domain';

export interface BuiltInToolDefinition {
  key: string;
  name: string;
  nameFa: string;
  description: string;
  descriptionFa: string;
}

export const BUILT_IN_TOOLS: BuiltInToolDefinition[] = [
  {
    key: 'workspace_knowledge',
    name: 'Knowledge Base Retriever',
    nameFa: 'بازیابی پایگاه دانش',
    description: 'Searches and injects attached agent knowledge notes and workspace documents.',
    descriptionFa: 'جستجو و تزریق منابع دانش عامل و اسناد فضای کاری.',
  },
  {
    key: 'document_inspector',
    name: 'Document Structure Inspector',
    nameFa: 'تحلیلگر ساختار اسناد',
    description: 'Extracts word counts, headings, tables, and numerical figures from files.',
    descriptionFa: 'استخراج آمار کلمات، سرفصل‌ها، جداول و اعداد کلیدی از فایل‌ها.',
  },
  {
    key: 'math_evaluator',
    name: 'Deterministic Calculator',
    nameFa: 'محاسبه‌گر دقیق ریاضی و آماری',
    description: 'Safely evaluates arithmetic, percentages, and financial formulas found in tasks.',
    descriptionFa: 'محاسبه امن و دقیق عبارات ریاضی، درصدها و فرمول‌های مالی.',
  },
  {
    key: 'json_validator',
    name: 'JSON Schema & Payload Inspector',
    nameFa: 'اعتبارسنج ساختار JSON',
    description: 'Parses and validates JSON blocks in prompts or attached data files.',
    descriptionFa: 'بررسی صحت نحوی و ساختار داده‌های JSON در متن یا فایل‌ها.',
  },
  {
    key: 'temporal_context',
    name: 'Temporal & Locale Clock',
    nameFa: 'ساعت و تقویم دقیق سیستم',
    description: 'Provides authoritative UTC date, ISO timestamps, and scheduling anchor.',
    descriptionFa: 'ارائه تاریخ و زمان دقیق استاندارد جهانی برای برنامه‌ریزی.',
  },
];

/**
 * Safe recursive-descent arithmetic parser (zero eval / Function).
 */
export function safeEvaluateMathExpression(expr: string): number | null {
  const cleaned = expr.replace(/,/g, '').trim();
  if (!/^[0-9+\-*/().%\s]+$/.test(cleaned) || !/[0-9]/.test(cleaned)) {
    return null;
  }
  let pos = 0;
  const s = cleaned.replace(/\s+/g, '');

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < s.length && (s[pos] === '+' || s[pos] === '-')) {
      const op = s[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parseFactor();
    while (pos < s.length && (s[pos] === '*' || s[pos] === '/' || s[pos] === '%')) {
      const op = s[pos++];
      const right = parseFactor();
      if ((op === '/' || op === '%') && right === 0) return NaN;
      val = op === '*' ? val * right : op === '/' ? val / right : val % right;
    }
    return val;
  }

  function parseFactor(): number {
    if (s[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (s[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (s[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (s[pos] === ')') pos++;
      return val;
    }
    const start = pos;
    while (pos < s.length && ((s[pos]! >= '0' && s[pos]! <= '9') || s[pos] === '.')) {
      pos++;
    }
    if (start === pos) return NaN;
    return Number.parseFloat(s.slice(start, pos));
  }

  const result = parseExpression();
  if (pos !== s.length || !Number.isFinite(result)) return null;
  return Number(result.toFixed(6));
}

export function executeEnabledAgentTools(
  toolKeys: string[],
  context: {
    task: string;
    agent: AgentRecord;
    files: FileRecord[];
  },
): Array<{ toolKey: string; toolName: string; summary: string; output: string }> {
  const results: Array<{ toolKey: string; toolName: string; summary: string; output: string }> = [];

  for (const key of toolKeys) {
    const def = BUILT_IN_TOOLS.find((t) => t.key === key);
    if (!def) continue;

    if (key === 'workspace_knowledge') {
      const notes = context.agent.knowledge ?? [];
      if (notes.length > 0) {
        const compiled = notes
          .map((n, i) => `[Knowledge #${i + 1}: ${n.name}]\n${n.content ?? '(reference attached)'}`)
          .join('\n\n');
        results.push({
          toolKey: key,
          toolName: def.name,
          summary: `Loaded ${notes.length} knowledge source(s).`,
          output: compiled,
        });
      } else {
        results.push({
          toolKey: key,
          toolName: def.name,
          summary: 'Checked agent knowledge store (0 custom snippets attached).',
          output: 'No custom static knowledge notes attached to agent.',
        });
      }
    }

    if (key === 'document_inspector' && context.files.length > 0) {
      const inspection = context.files.map((f) => {
        const text = f.extracted_text ?? '';
        const headings = text
          .split(/\r?\n/)
          .filter((l) => /^#{1,4}\s+|^[A-Z0-9][A-Za-z0-9\s]{2,50}:$/.test(l.trim()))
          .slice(0, 10);
        const numbers = (text.match(/\$?\b\d+(?:,\d{3})*(?:\.\d+)?%?\b/g) ?? []).slice(0, 15);
        return `File: ${f.name} (${f.mime_type}, ${f.size_bytes} bytes)\nHeadings detected: ${headings.join(' | ') || 'None'}\nSample numeric values: ${numbers.join(', ') || 'None'}`;
      });
      results.push({
        toolKey: key,
        toolName: def.name,
        summary: `Inspected structure of ${context.files.length} attached file(s).`,
        output: inspection.join('\n\n'),
      });
    }

    if (key === 'math_evaluator') {
      const matches = context.task.match(/\b\d+(?:\.\d+)?\s*[+\-*/%]\s*\d+(?:[+\-*/%().\s\d]*)/g) ?? [];
      const evaluated: string[] = [];
      for (const expr of matches.slice(0, 5)) {
        const val = safeEvaluateMathExpression(expr);
        if (val !== null) {
          evaluated.push(`${expr.trim()} = ${val}`);
        }
      }
      if (evaluated.length > 0) {
        results.push({
          toolKey: key,
          toolName: def.name,
          summary: `Verified ${evaluated.length} arithmetic expression(s).`,
          output: evaluated.join('\n'),
        });
      }
    }

    if (key === 'json_validator') {
      const jsonBlockMatch = context.task.match(/```json\s*([\s\S]*?)```|(\{[\s\S]{10,}\})/);
      const candidate = jsonBlockMatch?.[1] ?? jsonBlockMatch?.[2];
      if (candidate) {
        try {
          const parsed = JSON.parse(candidate) as Record<string, unknown>;
          results.push({
            toolKey: key,
            toolName: def.name,
            summary: `Valid JSON object detected (${Object.keys(parsed).length} top-level keys).`,
            output: `Top-level keys: ${Object.keys(parsed).join(', ')}`,
          });
        } catch (err) {
          results.push({
            toolKey: key,
            toolName: def.name,
            summary: 'Invalid JSON syntax detected in input.',
            output: `JSON Parse Error: ${err instanceof Error ? err.message : 'Invalid JSON'}`,
          });
        }
      }
    }

    if (key === 'temporal_context') {
      const nowIso = new Date().toISOString();
      results.push({
        toolKey: key,
        toolName: def.name,
        summary: `Current UTC timestamp resolved (${nowIso}).`,
        output: `Current UTC ISO Timestamp: ${nowIso}`,
      });
    }
  }

  return results;
}
