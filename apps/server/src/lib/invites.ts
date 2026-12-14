// No 0/O/1/I/l so codes survive being read aloud or retyped.
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";

export function newInviteCode(length = 10) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  // 256 % 55 bias is negligible for invite codes.
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export type InviteStatus = "active" | "expired" | "used_up";

export function inviteStatus(
  i: { expiresAt: Date | null; maxUses: number | null; uses: number },
  now = new Date(),
): InviteStatus {
  if (i.expiresAt && i.expiresAt <= now) return "expired";
  if (i.maxUses !== null && i.uses >= i.maxUses) return "used_up";
  return "active";
}
