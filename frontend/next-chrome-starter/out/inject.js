import { useEffect, useState } from "react";

const box = {
  card: {
    width: 360,
    padding: 14,
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto",
    color: "#1f2937",
  },
  header: {
    fontSize: 18,
    fontWeight: 700,
    letterSpacing: 0.2,
    marginBottom: 4,
  },
  sub: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 12,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  textarea: {
    width: "100%",
    minHeight: 80,
    resize: "vertical",
    padding: 10,
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    outline: "none",
    fontSize: 13,
  },
  row: { display: "flex", gap: 8, marginTop: 10 },
  btn: {
    padding: "8px 10px",
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    background: "#111827",
    color: "white",
    fontSize: 13,
    cursor: "pointer",
  },
  btnGhost: {
    padding: "8px 10px",
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    background: "#ffffff",
    color: "#111827",
    fontSize: 13,
    cursor: "pointer",
  },
  list: { display: "grid", gap: 8, marginTop: 12, padding: 0, listStyle: "none" },
  noteItem: {
    border: "1px solid #e5e7eb",
    borderRadius: 10,
    padding: 10,
    background: "#fff",
  },
  noteText: { fontSize: 12, whiteSpace: "pre-wrap", marginBottom: 8 },
  noteRow: { display: "flex", gap: 8, justifyContent: "flex-end" },
  pill: {
    display: "inline-block",
    fontSize: 10,
    color: "#6b7280",
    background: "#f3f4f6",
    padding: "2px 8px",
    borderRadius: 999,
    marginLeft: 6,
  },
};

export default function Popup() {
  const [tabId, setTabId] = useState(null);
  const [hostname, setHostname] = useState("");
  const [urlKey, setUrlKey] = useState("");
  const [notes, setNotes] = useState([]);
  const [draft, setDraft] = useState("");

  // Load current tab + page’s notes
  useEffect(() => {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) return;
      setTabId(tab.id);
      const u = new URL(tab.url || "https://example.com");
      setHostname(u.hostname);
      const key = u.origin + u.pathname;
      setUrlKey(key);

      const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
      setNotes(snNotes[key] || []);

      // Ask the page to re-apply existing highlights
      chrome.runtime.sendMessage({ type: "SN_REAPPLY_ON_TAB", tabId: tab.id });
    })();
  }, []);

  const saveSelection = async () => {
    if (!tabId) return;
    // Tell content script to capture current selection on the page
    await chrome.runtime.sendMessage({ type: "SN_SAVE_FROM_POPUP", tabId });
    // Refresh notes list
    const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
    setNotes(snNotes[urlKey] || []);
  };

  const saveTypedNote = async () => {
    if (!draft.trim()) return;
    const id = crypto?.randomUUID ? crypto.randomUUID() : String(Date.now());
    const entry = {
      id,
      text: draft.trim(),
      // typed notes won’t auto-locate on page; we store them anyway
      createdAt: Date.now(),
      startXPath: null,
      endXPath: null,
      startOffset: 0,
      endOffset: 0,
      typed: true,
    };
    const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
    const list = snNotes[urlKey] || [];
    list.push(entry);
    snNotes[urlKey] = list;
    await chrome.storage.local.set({ snNotes });
    setNotes(list);
    setDraft("");
  };

  const openNote = async (id) => {
    if (!tabId) return;
    chrome.runtime.sendMessage({ type: "SN_SCROLL_TO", tabId, id });
  };

  const deleteNote = async (id) => {
    const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
    const list = (snNotes[urlKey] || []).filter((n) => n.id !== id);
    snNotes[urlKey] = list;
    await chrome.storage.local.set({ snNotes });
    setNotes(list);
  };

  return (
    <main style={box.card}>
      {/* Header */}
      <div style={box.header}>
        Shadow Notes
        {hostname && <span style={box.pill}>{hostname}</span>}
      </div>
      <div style={box.sub}>
        Highlight text on the page → click “Save selection”, or write a note below.
      </div>

      {/* Action buttons */}
      <div style={box.row}>
        <button style={box.btn} onClick={saveSelection}>Save selection</button>
        <button
          style={box.btnGhost}
          onClick={() =>
            chrome.tabs.create({ url: urlKey }) // open the page if popup used elsewhere
          }
        >
          Open site
        </button>
      </div>

      {/* Typed note area */}
      <div style={{ marginTop: 12 }}>
        <textarea
          style={box.textarea}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a quick note for this site…"
        />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
          <button style={box.btn} onClick={saveTypedNote}>Add note</button>
        </div>
      </div>

      {/* Notes list */}
      <ul style={box.list}>
        {notes.length === 0 && (
          <li style={{ color: "#9ca3af", fontSize: 12 }}>No notes saved for this page yet.</li>
        )}
        {notes.map((n) => (
          <li key={n.id} style={box.noteItem}>
            <div style={box.noteText}>{n.text}</div>
            <div style={box.noteRow}>
              {!n.typed && (
                <button style={box.btnGhost} onClick={() => openNote(n.id)}>
                  Open & highlight
                </button>
              )}
              <button style={box.btnGhost} onClick={() => deleteNote(n.id)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
