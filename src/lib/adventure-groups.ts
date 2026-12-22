// An adventure record groups its fields so the editor's Outline shows them:
//   card     what the adventure card shows: tag (pretitle), headline, detail, image
//   booking  the call to action and the booking URL
// layout, alert and order stay at the top. Records written before the groups keep the
// fields flat; both shapes read the same. Pure, so it is unit-tested (tests/adventure-groups.test.ts).

export const ADVENTURE_GROUPS = {
  card: ['pretitle', 'headline', 'detail', 'image'],
  booking: ['callToAction', 'ctaUrl'],
} as const;

type Group = keyof typeof ADVENTURE_GROUPS;

const isPlainObject = (value: unknown): value is Record<string, unknown> => (
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)
);

/** An adventure's data with its groups' fields lifted to the top. Flat data comes back as is. */
export function ungroup(data: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const { card, booking, ...rest } = data;
  return {
    ...rest,
    ...(isPlainObject(card) ? card : {}),
    ...(isPlainObject(booking) ? booking : {}),
  };
}

/** Flat adventure data regrouped into card and booking; other fields stay at the top. */
export function regroup(data: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const flat = ungroup(data);
  const out: Record<string, unknown> = {};
  (Object.keys(ADVENTURE_GROUPS) as Group[]).forEach((group) => {
    const fields = Object.fromEntries(ADVENTURE_GROUPS[group]
      .filter((f) => flat[f] !== undefined)
      .map((f) => [f, flat[f]]));
    if (Object.keys(fields).length) out[group] = fields;
  });
  const grouped = new Set<string>(Object.values(ADVENTURE_GROUPS).flat());
  Object.entries(flat).forEach(([key, value]) => { if (!grouped.has(key)) out[key] = value; });
  return out;
}

/** Whether a record path is an adventure: <root>/adventures/<name>. */
export const isAdventurePath = (path: string): boolean => /\/adventures\/[^/]+$/.test(path);

/** The group an adventure field belongs to, or undefined for a top-level field. */
export function groupOf(field: string): Group | undefined {
  return (Object.keys(ADVENTURE_GROUPS) as Group[])
    .find((group) => (ADVENTURE_GROUPS[group] as readonly string[]).includes(field));
}
