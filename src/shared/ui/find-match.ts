export interface TextPart {
  text: string;
  isMatch: boolean;
}

/** Cuts a title where the search text appears in it, so that part can be marked. */
export function findMatch(title: string, search: string): TextPart[] {
  const wanted = search.trim().toLowerCase();
  const at = wanted ? title.toLowerCase().indexOf(wanted) : -1;
  if (at < 0) return [{ text: title, isMatch: false }];
  const end = at + wanted.length;
  return [
    { text: title.slice(0, at), isMatch: false },
    { text: title.slice(at, end), isMatch: true },
    { text: title.slice(end), isMatch: false },
  ].filter((part) => part.text);
}
