// The letters on the profile circle: first letter of the first name and of the last name
// ("Mustafa Göktaş" -> "MG"), one letter for a single name, and "K" (Kaydırak) for guests.
export const initialsOf = (name: string | null | undefined): string => {
  const words = (name ?? "")
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+/u, ""))
    .filter(Boolean);
  if (words.length === 0) return "K";
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
  return (first + last).toLocaleUpperCase("tr-TR");
};
