import Landing from "./components/Landing.tsx";
import Logo from "./components/Logo.tsx";
import { Link } from "./components/ui.tsx";
import RoomPage from "./components/room/RoomPage.tsx";
import { roomCodeFromPath, usePath } from "./lib/router.ts";

export default function App() {
  const path = usePath();
  const code = roomCodeFromPath(path);

  return (
    <div className="app-shell isolate flex min-h-screen flex-col">
      <header className="site-header mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
        <Link to="/" className="brand-lockup flex items-center gap-3">
          <span className="brand-mark"><Logo className="h-7 w-7" /></span>
          <span className="font-display text-xl font-semibold">Crossed Wires</span>
        </Link>
        {code ? (
          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-semibold uppercase tracking-[.16em] text-ink-soft sm:inline">Team workspace</span>
            <Link to="/" className="nav-cta">Leave room</Link>
          </div>
        ) : (
          <nav aria-label="Main navigation" className="flex items-center gap-5">
            <a href="#how-it-works" className="nav-link hidden sm:inline">How it works</a>
            <a href="#start" className="nav-cta">Create a room <span aria-hidden="true">↗</span></a>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8">
        {code ? <RoomPage key={code} code={code} /> : <Landing />}
      </main>

      <footer className="site-footer mx-auto w-full max-w-6xl px-5 py-8 text-sm text-ink-soft sm:px-8">
        Crossed Wires is a hackathon project built on Netlify.
      </footer>
    </div>
  );
}
