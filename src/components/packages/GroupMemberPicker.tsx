import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Search, UserPlus, X } from "lucide-react";
import { GROUP as c } from "@/components/packages/copy";
import { Strip, type Place } from "@/components/packages/Strip";
import { searchUsersForGroup } from "@/lib/packages.functions";

export type GroupMember = { id: string; username: string; full_name: string; email: string };

export function GroupMemberPicker({
  needed,
  totalSeats,
  value,
  onChange,
}: {
  needed?: number;
  totalSeats?: number;
  value: GroupMember[];
  onChange: (next: GroupMember[]) => void;
}) {
  const neededCount = needed ?? Math.max(1, (totalSeats ?? 2) - 1);
  const search = useServerFn(searchUsersForGroup);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (!query || query.trim().length < 2) {
      setResults([]);
      return;
    }
    debounceRef.current = window.setTimeout(async () => {
      setLoading(true);
      try {
        const rows = await search({ data: { query: query.trim() } });
        const picked = new Set(value.map((v) => v.id));
        setResults(rows.filter((r) => !picked.has(r.id)));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [query, value, search]);

  function add(m: GroupMember) {
    if (value.length >= neededCount) return;
    onChange([...value, m]);
    setQuery("");
    setResults([]);
    setOpen(false);
  }

  function remove(id: string) {
    onChange(value.filter((m) => m.id !== id));
  }

  const full = value.length >= neededCount;
  const places: Place[] = [
    { kind: "tablet", words: c.you },
    ...Array.from({ length: neededCount }, (_, i): Place => {
      const m = value[i];
      return m ? { kind: "tablet", words: initials(m) } : { kind: "blank" };
    }),
  ];

  return (
    <div className="pk-group">
      <Strip places={places} columns={Math.min(places.length, 6)} />

      {value.length > 0 && (
        <ul className="pk-people">
          {value.map((m) => (
            <li key={m.id}>
              <span>
                <b>{m.full_name || m.username}</b>
                <small>{m.username}</small>
              </span>
              <button
                type="button"
                className="pk-x"
                onClick={() => remove(m.id)}
                aria-label={c.remove(m.username)}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {full ? (
        <p className="pk-none">{c.full}</p>
      ) : (
        <label className="pk-find" aria-busy={loading}>
          <Search size={20} aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder={c.find}
            aria-label={c.label}
          />
        </label>
      )}
      {open && results.length > 0 && (
        <ul className="pk-people">
          {results.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => add(m)}>
                <span>
                  <b>{m.full_name || m.username}</b>
                  <small>
                    {m.username}, {m.email}
                  </small>
                </span>
                <UserPlus size={20} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && query.trim().length >= 2 && !loading && results.length === 0 && (
        <p className="pk-none">{c.none}</p>
      )}
    </div>
  );
}

function initials(m: GroupMember) {
  const words = (m.full_name || m.username).trim().split(/\s+/);
  return (words[0]?.[0] ?? "") + (words.length > 1 ? (words[words.length - 1][0] ?? "") : "");
}
