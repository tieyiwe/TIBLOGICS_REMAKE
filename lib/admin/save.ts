"use client";

/**
 * A change sent from an admin screen. Answers whether it was saved, and says
 * so on screen when it was not: screens that updated themselves without
 * looking at the answer showed changes that never happened.
 */
export async function adminSave(url: string, init?: RequestInit): Promise<boolean> {
  let why = "No answer from the server. Check your connection.";
  try {
    const res = await fetch(url, init);
    if (res.ok) return true;
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
    why = typeof body?.error === "string" && body.error ? body.error : `The server refused it (${res.status}).`;
  } catch {
    /* no answer */
  }
  window.alert(`Not saved. ${why}`);
  return false;
}
