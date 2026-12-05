"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Activity, ChartNoAxesCombined, Database, LogOut } from "lucide-react";
import { Brand, Login, post, request } from "./AdminAccess";

export type Namespace = {
  name: string;
  access: "metadata" | "read" | "preview" | "manage";
};
type Catalog = { database: string; collections: Namespace[] };
const Session = createContext<{ catalog: Catalog; expire: () => void } | null>(
  null,
);
export function useOperations() {
  const session = useContext(Session);
  if (!session) throw new Error("Missing operations session");
  return session;
}
const links = [
  { href: "/admin", label: "Overview", icon: ChartNoAxesCombined },
  { href: "/admin/database", label: "Database", icon: Database },
  { href: "/admin/events", label: "Events", icon: Activity },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const section =
    links.find(
      (link) =>
        link.href === pathname ||
        (link.href !== "/admin" && pathname.startsWith(link.href + "/")),
    ) ?? links[0];
  const [loaded, setLoaded] = useState<{
    catalog: Catalog;
    section: string;
  } | null>(null);
  const [login, setLogin] = useState(false),
    [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const expire = useCallback(() => {
    active.current?.abort();
    setLoaded(null);
    setLogin(true);
    setError("");
  }, []);
  const load = useCallback(async () => {
    active.current?.abort();
    const ctrl = new AbortController();
    active.current = ctrl;
    try {
      const data = await request<Catalog>("namespaces", {
        signal: ctrl.signal,
      });
      if (!ctrl.signal.aborted) {
        setLoaded({ catalog: data, section: section.href });
        setLogin(false);
        setError("");
      }
    } catch (e) {
      if (!ctrl.signal.aborted) {
        if ((e as { status?: number }).status === 401) expire();
        else setError((e as Error).message);
      }
    }
  }, [expire, section.href]);
  useEffect(() => {
    const job = setTimeout(load, 0);
    return () => {
      clearTimeout(job);
      active.current?.abort();
    };
  }, [load]);
  async function signout() {
    try {
      await post("logout", {});
      expire();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (login)
    return (
      <Login
        onSuccess={() => {
          setLogin(false);
          void load();
        }}
      />
    );
  if (!loaded)
    return (
      <main className="ops ops-gate">
        <div className="ops-login">
          <Brand />
          <p role="status">{error || "Opening operations…"}</p>
          {error && (
            <button className="ops-link" onClick={load}>
              Retry connection
            </button>
          )}
        </div>
      </main>
    );
  return (
    <Session.Provider value={{ catalog: loaded.catalog, expire }}>
      <div className="ops ops-shell">
        <header className="ops-topbar">
          <Link
            href="/admin"
            className="ops-home"
            aria-label="PATANGBAAAZ operations"
          >
            <Brand />
          </Link>
          <nav className="ops-sections" aria-label="Operations">
            {links.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={section.href === href ? "page" : undefined}
              >
                <Icon />
                {label}
              </Link>
            ))}
          </nav>
          <button className="ops-logout" onClick={signout}>
            <LogOut />
            Sign out
          </button>
        </header>
        {error && (
          <p role="alert" className="ops-error">
            {error}
          </p>
        )}
        <main className="ops-main">
          {loaded.section === section.href ? (
            children
          ) : (
            <div className="ops-content ops-pending">
              {error ? (
                <button className="ops-link" onClick={load}>
                  Retry connection
                </button>
              ) : (
                <p role="status">Opening {section.label.toLowerCase()}…</p>
              )}
            </div>
          )}
        </main>
      </div>
    </Session.Provider>
  );
}
