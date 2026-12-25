// The three hidden flags: a small Capture The Flag game that runs only in this browser. Pure, so `node --test` can run it.
export const FLAGS = [
  { id: "flag-1", node: "flag_1", label: "Something small on the server rack", text: "flag{deny_by_default}", hint: "Look behind you, on top of the server rack." },
  { id: "flag-2", node: "flag_2", label: "Something small on the window sill", text: "flag{keep_the_evidence}", hint: "Look at the window sill." },
  { id: "flag-3", node: "flag_3", label: "Something small on the floor by the desk", text: "flag{check_the_input}", hint: "Look down, between the desk and the workbench." },
] as const;

export const flagById = (id: string) => FLAGS.find((f) => f.id === id);

/** What localStorage holds is untrusted: keep only known ids, each once. */
export function parseFlags(raw: string | null): string[] {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list) ? FLAGS.map((f) => f.id as string).filter((id) => list.includes(id)) : [];
  } catch {
    return [];
  }
}

export const ALL_FOUND = `All ${FLAGS.length} flags found. You check the corners other people skip. Nice work, and thanks for playing.`;
