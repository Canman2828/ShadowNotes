// --- Simple highlighter styles
const SN_STYLE_ID = "__sn_style__";
(function ensureStyle() { 
  if (document.getElementById(SN_STYLE_ID)) return; 
  const s = document.createElement("style"); 
  s.id = SN_STYLE_ID; 
  s.textContent = ` 
    .sn-highlight { 
      background-color: #fff59d; 
      padding: 0 .05em; 
      border-radius: .2em; 
      box-shadow: 0 0 0 2px rgba(255,235,59,.4); 
      transition: all .3s ease; 
      cursor: pointer;
    } 
    .sn-highlight:hover {
      background-color: #ffeb3b;
      box-shadow: 0 0 0 3px rgba(255,235,59,.6);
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
  const parts = []; 
  while (node && node.nodeType === Node.ELEMENT_NODE && node !== document.body && node !== document.documentElement) { 
    let ix = 1; 
    let sib = node.previousSibling; 
    while (sib) { 
      if (sib.nodeType === 1 && sib.nodeName === node.nodeName) ix++; 
      sib = sib.previousSibling; 
    } 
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
  
  const preRange = range.cloneRange(); 
  preRange.collapse(true); 
  const startContainer = preRange.startContainer; 
  const endContainer = range.endContainer; 
  
  const startElem = startContainer.nodeType === 3 ? startContainer.parentElement : startContainer; 
  const endElem = endContainer.nodeType === 3 ? endContainer.parentElement : endContainer; 
  
  const payload = { 
    urlKey: location.hostname + location.pathname,
    text: range.toString(), 
    contextBefore: (range.startContainer.textContent || "").slice(Math.max(0, range.startOffset - 40), range.startOffset), 
    contextAfter: (range.endContainer.textContent || "").slice(range.endOffset, range.endOffset + 40), 
    startXPath: xpathForNode(startElem), 
    endXPath: xpathForNode(endElem), 
    startOffset: range.startOffset, 
    endOffset: range.endOffset, 
    createdAt: Date.now(), 
    type: 'highlight',
    id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2) 
  }; 
  return payload;
}

function applyHighlightFromPayload(p) { 
  // Skip if not a highlight type (manual notes don't get highlighted)
  if (p.type !== 'highlight') return null;
  
  let startEl = nodeFromXPath(p.startXPath); 
  let endEl = nodeFromXPath(p.endXPath); 
  if (!startEl || !endEl) return null; 
  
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
  
  const span = document.createElement("span"); 
  span.className = "sn-highlight sn-pulse"; 
  r.surroundContents(span); 
  span.dataset.snId = p.id; 
  
  span.scrollIntoView({ block: "center", behavior: "smooth" }); 
  return span;
}

async function loadNotesForPage() { 
  const urlKey = location.hostname + location.pathname; 
  const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]); 
  const list = snNotes[urlKey] || []; 
  
  // Only re-highlight highlight-type notes, not manual notes
  list.forEach(p => { 
    if (p.type === 'highlight' && !document.querySelector(`.sn-highlight[data-sn-id="${p.id}"]`)) { 
      const node = applyHighlightFromPayload(p); 
      if (!node) { 
        // Fallback: search text and wrap first occurrence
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

async function jumpTo(id) { 
  const urlKey = location.hostname + location.pathname; 
  const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]); 
  const note = (snNotes[urlKey] || []).find(n => n.id === id); 
  if (!note) return; 
  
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

// Messages from background/popup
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
  return true;
});

// Reapply on load
document.addEventListener("DOMContentLoaded", loadNotesForPage);
window.addEventListener("load", loadNotesForPage);