export const X_MAX_LENGTH = 280;

/** Length as X counts it: links are 23, emoji and most non-Latin characters 2. */
export function xLength(text: string): number {
  let length = 0;
  const withoutLinks = text.replace(/https?:\/\/\S+/g, () => {
    length += 23;
    return "";
  });
  for (const { segment } of new Intl.Segmenter().segment(withoutLinks)) {
    if (/\p{Extended_Pictographic}/u.test(segment)) {
      length += 2;
      continue;
    }
    for (const char of segment) {
      const code = char.codePointAt(0)!;
      const single =
        code <= 0x10ff ||
        (code >= 0x2000 && code <= 0x200d) ||
        (code >= 0x2010 && code <= 0x201f) ||
        (code >= 0x2032 && code <= 0x2037);
      length += single ? 1 : 2;
    }
  }
  return length;
}

/** Accepts a post link or a bare ID. */
export function parsePostId(input: string): string | null {
  const value = input.trim();
  if (/^\d{1,19}$/.test(value)) return value;
  return (
    value.match(
      /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:\w+|i\/web|i)\/status\/(\d{1,19})(?:[/?#]|$)/
    )?.[1] ?? null
  );
}

export const postUrl = (id: string) => `https://x.com/i/status/${id}`;

/** X's own compose window, filled in. X doesn't let apps send these directly. */
export function composeUrl(
  kind: "reply" | "quote",
  text: string,
  targetId: string
): string {
  const params = new URLSearchParams({ text });
  if (kind === "reply") params.set("in_reply_to", targetId);
  else params.set("url", postUrl(targetId));
  return `https://x.com/intent/post?${params}`;
}
