// Create right-click options to save highlighted text
chrome.runtime.onInstalled.addListener(() => { 
 chrome.contextMenus.create({ 
 id: "sn-save-selection-private", 
 title: "Save selection as Private Note", 
 contexts: ["selection"] 
 }); 
 chrome.contextMenus.create({ 
 id: "sn-save-selection-public", 
 title: "Save selection as Public Note", 
 contexts: ["selection"] 
 }); 
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => { 
 if (!tab?.id) return;
 
 if (info.menuItemId === "sn-save-selection-private") {
 // Ask the content script to save current selection as private
 chrome.tabs.sendMessage(tab.id, { type: "SN_SAVE_FROM_CONTEXT", isPublic: false }); 
 } else if (info.menuItemId === "sn-save-selection-public") {
 // Ask the content script to save current selection as public
 chrome.tabs.sendMessage(tab.id, { type: "SN_SAVE_FROM_CONTEXT", isPublic: true }); 
 }
}); 

// Handle keyboard shortcut
chrome.commands.onCommand.addListener(async (command, tab) => {
 if (command === "save-highlight" && tab?.id) {
 chrome.tabs.sendMessage(tab.id, { type: "SN_SAVE_FROM_CONTEXT", isPublic: false });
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
 chrome.tabs.sendMessage(msg.tabId, { type: "SN_SAVE_FROM_POPUP", isPublic: msg.isPublic || false }); 
 } 
 sendResponse?.({ ok: true });
 return true
});