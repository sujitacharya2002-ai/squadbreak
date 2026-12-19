/** Seat label that never renders "You (You)" when the saved name is already You. */
export function formatManagerLabel(displayName: string | null | undefined, isMe: boolean): string {
  const name = (displayName ?? '').trim();
  if (!isMe) return name || 'Manager';
  if (!name || /^you$/i.test(name)) return 'You';
  if (/\(\s*you\s*\)$/i.test(name)) return name;
  return `${name} (You)`;
}
