console.log("Message from inject.js")
import { useEffect, useState } from "react";

export default function Popup() {
  const [notes, setNotes] = useState([]);
  const [tabId, setTabId] = useState(null);
  const [urlKey, setUrlKey] = useState("");

  // Load current tab + notes for that page
  useEffect(() => {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      setTabId(tab.id);
      const u = new URL(tab.url || "https://example.com");
      const key = u.origin + u.pathname;
      setUrlKey(key);
      const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
      setNotes(snNotes[key] || []);
      // Ensure highlights are applied on the page
      chrome.runtime.sendMessage({ type: "SN_REAPPLY_ON_TAB", tabId: tab.id });
    })();
  }, []);

  const saveSelection = async () => {
    if (!tabId) return;
    await chrome.runtime.sendMessage({ type: "SN_SAVE_FROM_POPUP", tabId });
    // refresh notes
    const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
    setNotes(snNotes[urlKey] || []);
  };

  const jump = async (id) => {
    if (!tabId) return;
    chrome.runtime.sendMessage({ type: "SN_SCROLL_TO", tabId, id });
  };

  const remove = async (id) => {
    const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
    const list = (snNotes[urlKey] || []).filter(n => n.id !== id);
    snNotes[urlKey] = list;
    await chrome.storage.local.set({ snNotes });
    setNotes(list);
  };

  return (
    <main style={{ width: 340, padding: 12, fontFamily: "Inter, system-ui, sans-serif" }}>
      <h2 style={{ margin: "4px 0 8px" }}>Shadow Note</h2>

      <button onClick={saveSelection} style={{ padding: "8px 10px", width: "100%", cursor: "pointer" }}>
        Save current selection
      </button>

      <div style={{ marginTop: 10, fontSize: 12, color: "#555" }}>
        Page: <span title={urlKey}>{urlKey}</span>
      </div>

      <ul style={{ listStyle: "none", padding: 0, marginTop: 10, display: "grid", gap: 8 }}>
        {notes.length === 0 && <li style={{ color: "#777" }}>No notes on this page yet.</li>}
        {notes.map(n => (
          <li key={n.id} style={{ border: "1px solid #e5e5e5", borderRadius: 8, padding: 8 }}>
            <div style={{ fontSize: 12, color: "#333", marginBottom: 6, whiteSpace: "pre-wrap" }}>
              {n.text}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => jump(n.id)} style={{ padding: "6px 8px", cursor: "pointer" }}>
                Open & highlight
              </button>
              <button onClick={() => remove(n.id)} style={{ padding: "6px 8px", cursor: "pointer" }}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
