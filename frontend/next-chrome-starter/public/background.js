// Create a right-click option to save highlighted text
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "sn-save-selection",
    title: "Save selection to Shadow Note",
    contexts: ["selection"]
  });
});

// Handle action button click to open side panel or detached window
chrome.action.onClicked.addListener(async (tab) => {
  // Try side panel first (Chrome 114+)
  try {
    await chrome.sidePanel.open({ tabId: tab.id });
  } catch (error) {
    // Fallback: create detached popup window
    chrome.windows.create({
      url: chrome.runtime.getURL('index.html'),
      type: 'popup',
      width: 400,
      height: 600,
      focused: true
    });
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "sn-save-selection" || !tab?.id) return;

  // Ask the content script to save current selection with error handling
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "SN_SAVE_FROM_CONTEXT" });
  } catch (error) {
    console.error('Failed to send message to content script:', error);
    // Try to inject content script if it's not loaded
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      // Retry sending message
      await chrome.tabs.sendMessage(tab.id, { type: "SN_SAVE_FROM_CONTEXT" });
    } catch (injectionError) {
      console.error('Failed to inject content script:', injectionError);
    }
  }
});

// Handle keyboard shortcut
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === "save-highlight" && tab?.id) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: "SN_SAVE_FROM_CONTEXT" });
    } catch (error) {
      console.error('Failed to send keyboard shortcut message:', error);
    }
  }
});

// Relay from popup to content script with error handling
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const handleMessage = async () => {
    try {
      if (msg?.type === "SN_REAPPLY_ON_TAB" && msg.tabId) {
        await chrome.tabs.sendMessage(msg.tabId, { type: "SN_REAPPLY", id: msg.id });
      }
      if (msg?.type === "SN_SCROLL_TO" && msg.tabId) {
        await chrome.tabs.sendMessage(msg.tabId, { type: "SN_SCROLL_TO", id: msg.id });
      }
      if (msg?.type === "SN_SAVE_FROM_POPUP" && msg.tabId) {
        await chrome.tabs.sendMessage(msg.tabId, { type: "SN_SAVE_FROM_POPUP" });
      }
      sendResponse({ ok: true });
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ ok: false, error: error.message });
    }
  };

  handleMessage();
  return true; // Keep message channel open for async response
});