/**
 * A title as a web address: "L'IA à l'école" gives "lia-a-lecole". Accented
 * letters lose the accent (they used to be dropped whole), and a title with no
 * Latin letters gets `fallback` instead of an empty address nobody can open.
 */
export function slugify(title: string, fallback = "", max = 80): string {
  return (
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/[\s-]+/g, "-")
      .slice(0, max)
      .replace(/^-+|-+$/g, "") || fallback
  );
}
