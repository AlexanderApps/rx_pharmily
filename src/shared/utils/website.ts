/** The address as it can be opened, null when it isn't one. People leave out the "https://". */
export function websiteOf(text: string): string | null {
  const typed = text.trim();
  if (!typed || /\s/.test(typed)) return null;
  const address = /^[a-z][a-z\d+.-]*:/i.test(typed) && !/^[^/]+:\d+/.test(typed) ? typed : `https://${typed}`;
  return /^https?:\/\/[^/\s.]+(\.[^/\s.]+)+([/:?#]\S*)?$/i.test(address) ? address : null;
}
