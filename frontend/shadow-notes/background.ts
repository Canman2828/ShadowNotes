// Create a right-click option to save highlighted text
chrome.runtime.onInstalled.addListener(() => { 
  chrome.contextMenus.create({ 
    id: "sn-save-selection", 
    title: "Save selection to Shadow Note", 
    contexts: ["selection"] 
  }); 
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => { 
  if (info.menuItemId !== "sn-save-selection" || !tab?.id) return; 
  // Ask the content script to save current selection 
  chrome.tabs.sendMessage(tab.id, { type: "SN_SAVE_FROM_CONTEXT" }); 
}); 

// Handle keyboard shortcut
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === "save-highlight" && tab?.id) {
    chrome.tabs.sendMessage(tab.id, { type: "SN_SAVE_FROM_CONTEXT" });
  }
});

// Relay from popup to content script 
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => { 
  if (msg?.type === "SN_REAPPLY_ON_TAB" && msg.tabId) { 
    chrome.tabs.sendMessage(msg.tabId, { type: "SN_REAPPLY", id: msg.id }); 
  } 
  if (msg?.type === "SN_SCROLL_TO" && msg.tabId) { 
    chrome.tabs.sendMessage(msg.tabId, { type: "SN_SCROLL_TO", id: msg.id }); 
  } 
  if (msg?.type === "SN_SAVE_FROM_POPUP" && msg.tabId) { 
    chrome.tabs.sendMessage(msg.tabId, { type: "SN_SAVE_FROM_POPUP" }); 
  } 
  sendResponse?.({ ok: true });
  return true
});
