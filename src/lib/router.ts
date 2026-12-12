import { useEffect, useState } from "react";

// A tiny router: just "/" and "/r/CODE". netlify.toml sends every other path to index.html.

export function navigate(to: string): void {
  if (to === window.location.pathname) return;
  window.history.pushState({}, "", to);
  window.dispatchEvent(new Event("cw:navigate"));
  window.scrollTo(0, 0);
}

export function usePath(): string {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const update = () => setPath(window.location.pathname);
    window.addEventListener("popstate", update);
    window.addEventListener("cw:navigate", update);
    return () => {
      window.removeEventListener("popstate", update);
      window.removeEventListener("cw:navigate", update);
    };
  }, []);
  return path;
}

export function roomCodeFromPath(path: string): string | null {
  const match = /^\/r\/([A-Za-z0-9]{6})\/?$/.exec(path);
  return match ? match[1].toUpperCase() : null;
}
