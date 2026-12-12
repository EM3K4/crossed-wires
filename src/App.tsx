import Landing from "./components/Landing.tsx";
import Logo from "./components/Logo.tsx";
import { Link } from "./components/ui.tsx";
import RoomPage from "./components/room/RoomPage.tsx";
import { roomCodeFromPath, usePath } from "./lib/router.ts";

export default function App() {
  const path = usePath();
  const code = roomCodeFromPath(path);

  return (
    <div className="isolate flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="font-display text-xl font-semibold tracking-tight">Crossed Wires</span>
        </Link>
        <span className="text-sm text-ink-soft">Built on Netlify</span>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8">
        {code ? <RoomPage key={code} code={code} /> : <Landing />}
      </main>

      <footer className="mx-auto w-full max-w-6xl px-5 py-8 text-sm text-ink-soft sm:px-8">
        Crossed Wires is a hackathon project built on Netlify.
      </footer>
    </div>
  );
}
