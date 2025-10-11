// --- Simple highlighter styles
const SN_STYLE_ID = "__sn_style__";
(function ensureStyle() {
  if (document.getElementById(SN_STYLE_ID)) return;
  const s = document.createElement("style");
  s.id = SN_STYLE_ID;
  s.textContent = `
    .sn-highlight {
      background-color: yellow;
      padding: 0 .05em;
      border-radius: .1em;
      box-shadow: 0 0 0 2px rgba(255,255,0,.35);
      transition: background-color .6s ease;
    }
    .sn-pulse {
      animation: snPulse 1.2s ease-in-out 2;
    }
    @keyframes snPulse {
      0% { background-color: #fff59d; }
      50% { background-color: #ffeb3b; }
      100% { background-color: #fff59d; }
    }
  `;
  document.documentElement.appendChild(s);
})();

// --- Utilities to serialize/deserialize a Range
function xpathForNode(node) {
  // robust-ish absolute XPath
  const parts = [];
  while (node && node.nodeType === Node.ELEMENT_NODE && node !== document.body && node !== document.documentElement) {
    let ix = 1;
    let sib = node.previousSibling;
    while (sib) { if (sib.nodeType === 1 && sib.nodeName === node.nodeName) ix++; sib = sib.previousSibling; }
    parts.unshift(node.nodeName + "[" + ix + "]");
    node = node.parentNode;
  }
  return "/" + (node?.nodeName || "HTML") + "/" + parts.join("/");
}

function nodeFromXPath(xpath) {
  try {
    const r = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
    return r.singleNodeValue || null;
  } catch {
    return null;
  }
}

function getSelectionPayload() {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);

  // capture anchor container and offsets within its text node
  const preRange = range.cloneRange();
  preRange.collapse(true);
  const startContainer = preRange.startContainer;
  const endContainer = range.endContainer;

  // Walk up to element nodes for XPath
  const startElem = startContainer.nodeType === 3 ? startContainer.parentElement : startContainer;
  const endElem = endContainer.nodeType === 3 ? endContainer.parentElement : endContainer;

  const payload = {
    urlKey: location.origin + location.pathname, // per-page key (ignores hash/query)
    text: range.toString(),
    contextBefore: (range.startContainer.textContent || "").slice(Math.max(0, range.startOffset - 40), range.startOffset),
    contextAfter: (range.endContainer.textContent || "").slice(range.endOffset, range.endOffset + 40),
    startXPath: xpathForNode(startElem),
    endXPath: xpathForNode(endElem),
    startOffset: range.startOffset,
    endOffset: range.endOffset,
    createdAt: Date.now(),
    id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)
  };
  return payload;
}

function applyHighlightFromPayload(p) {
  // Try to rebuild range via XPath + offsets; fallback to text search
  let startEl = nodeFromXPath(p.startXPath);
  let endEl = nodeFromXPath(p.endXPath);
  if (!startEl || !endEl) return null;

  // Choose text nodes inside those elements
  function firstTextNodeIn(node) {
    if (!node) return null;
    if (node.nodeType === 3 && node.textContent?.length) return node;
    for (const c of node.childNodes) {
      const n = firstTextNodeIn(c);
      if (n) return n;
    }
    return null;
  }
  const startText = firstTextNodeIn(startEl);
  const endText = firstTextNodeIn(endEl);
  if (!startText || !endText) return null;

  const r = document.createRange();
  try {
    r.setStart(startText, Math.min(p.startOffset, startText.textContent.length));
    r.setEnd(endText, Math.min(p.endOffset, endText.textContent.length));
  } catch {
    return null;
  }

  // Wrap with a span
  const span = document.createElement("span");
  span.className = "sn-highlight sn-pulse";
  r.surroundContents(span);
  span.dataset.snId = p.id;

  // Scroll into view nicely
  span.scrollIntoView({ block: "center", behavior: "smooth" });
  return span;
}

async function loadNotesForPage() {
  const urlKey = location.origin + location.pathname;
  const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
  const list = snNotes[urlKey] || [];
  // Re-highlight all on load, idempotent: only wrap if not already
  list.forEach(p => {
    if (!document.querySelector(`.sn-highlight[data-sn-id="${p.id}"]`)) {
      // Use a live range; if it fails, attempt a simple text search fallback
      const node = applyHighlightFromPayload(p);
      if (!node) {
        // naive fallback: search text and wrap first occurrence
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let done = false;
        while (walker.nextNode() && !done) {
          const t = walker.currentNode;
          const idx = t.nodeValue?.indexOf(p.text);
          if (idx >= 0) {
            const r = document.createRange();
            r.setStart(t, idx);
            r.setEnd(t, idx + p.text.length);
            const span = document.createElement("span");
            span.className = "sn-highlight";
            span.dataset.snId = p.id;
            r.surroundContents(span);
            done = true;
          }
        }
      }
    }
  });
}

// Save current selection to storage and re-apply highlight
async function saveCurrentSelection() {
  const payload = getSelectionPayload();
  if (!payload || !payload.text?.trim()) return;
  const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
  const list = snNotes[payload.urlKey] || [];
  list.push(payload);
  snNotes[payload.urlKey] = list;
  await chrome.storage.local.set({ snNotes });
  applyHighlightFromPayload(payload);
}

// Jump to a specific note id
async function jumpTo(id) {
  const urlKey = location.origin + location.pathname;
  const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
  const note = (snNotes[urlKey] || []).find(n => n.id === id);
  if (!note) return;
  // If already highlighted, pulse & scroll; else re-apply
  const existing = document.querySelector(`.sn-highlight[data-sn-id="${id}"]`);
  if (existing) {
    existing.classList.add("sn-pulse");
    existing.scrollIntoView({ block: "center", behavior: "smooth" });
    setTimeout(() => existing.classList.remove("sn-pulse"), 1300);
  } else {
    const span = applyHighlightFromPayload(note);
    if (span) setTimeout(() => span.classList.remove("sn-pulse"), 1300);
  }
}

// messages from background/popup
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (msg?.type === "SN_SAVE_FROM_CONTEXT" || msg?.type === "SN_SAVE_FROM_POPUP") {
      await saveCurrentSelection();
      sendResponse?.({ ok: true });
      return;
    }
    if (msg?.type === "SN_REAPPLY") {
      await loadNotesForPage();
      sendResponse?.({ ok: true });
      return;
    }
    if (msg?.type === "SN_SCROLL_TO" && msg.id) {
      await jumpTo(msg.id);
      sendResponse?.({ ok: true });
      return;
    }
  })();
  return true; // keep channel open for async
});

// Reapply on load
document.addEventListener("DOMContentLoaded", loadNotesForPage);
window.addEventListener("load", loadNotesForPage);
