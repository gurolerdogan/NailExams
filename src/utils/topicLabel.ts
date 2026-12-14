import { TOPIC_CHIP_LABELS } from '../data/topicChipLabels';

/** "P3: Differentiation — chain, …" → { head: "Differentiation", tail: "chain, …" } */
function split(name: string): { head: string; tail: string | null } {
  const body = name.replace(/^[^:—]{1,24}:\s*/, '').trim() || name.trim();
  const i = body.indexOf(' — ');
  if (i < 0) return { head: body, tail: null };
  return { head: body.slice(0, i).trim(), tail: body.slice(i + 3).trim() || null };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Chip labels for a list of topics shown together (one paper): the part before the dash
 * ("Moments"), or the part after it when two topics share the first part ("Chain, product and
 * quotient rules"). Overrides in data/topicChipLabels.ts win. Show the full name on long-press.
 */
export function topicChipLabels(
  topics: { id: string; name: string }[],
  overrides: Record<string, string> = TOPIC_CHIP_LABELS,
): Map<string, string> {
  const parts = topics.map((t) => ({ t, ...split(t.name) }));
  const heads = new Map<string, number>();
  for (const p of parts) heads.set(p.head, (heads.get(p.head) ?? 0) + 1);
  return new Map(
    parts.map(({ t, head, tail }) => [
      t.id,
      overrides[t.name] ?? capital(tail && (heads.get(head) ?? 0) > 1 ? tail : head),
    ]),
  );
}
