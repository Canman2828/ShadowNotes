console.log('Shadow Notes content script loaded');

// Check if extension context is valid
function isExtensionContextValid() {
  try {
    return chrome.runtime && chrome.runtime.id;
  } catch (error) {
    return false;
  }
}

// Add highlighting styles with softer colors
const style = document.createElement('style');
style.textContent = `
  .sn-highlight {
    background-color: #fff3cd !important;
    padding: 2px 4px !important;
    border-radius: 3px !important;
    cursor: pointer !important;
    transition: all 0.2s ease !important;
    border-left: 3px solid #f0c674 !important;
  }
  .sn-highlight:hover {
    background-color: #ffeaa7 !important;
  }
  .sn-highlight.sn-active {
    background-color: #fdcb6e !important;
    animation: glow 2s ease-in-out !important;
  }
  @keyframes glow {
    0%, 100% { box-shadow: 0 0 5px rgba(240,198,116,0.4); }
    50% { box-shadow: 0 0 15px rgba(240,198,116,0.6); }
  }
`;
document.head.appendChild(style);

// Simple function to save highlighted text
async function saveHighlight() {
  if (!isExtensionContextValid()) {
    console.warn('Extension context invalidated, cannot save highlight');
    return;
  }

  console.log('saveHighlight called');
  const selection = window.getSelection();
  if (!selection.rangeCount || selection.isCollapsed) {
    console.log('No selection found');
    return;
  }

  const range = selection.getRangeAt(0);
  const text = range.toString().trim();
  if (!text) {
    console.log('No text in selection');
    return;
  }

  console.log('Selected text:', text);

  // Create highlight data
  const highlightData = {
    id: 'sn_' + Date.now(),
    text: text,
    urlKey: location.host + location.pathname,
    createdAt: Date.now(),
    type: 'highlight'
  };

  console.log('Highlight data:', highlightData);

  try {
    // Save to storage
    const result = await chrome.storage.local.get(['snNotes']);
    const snNotes = result.snNotes || {};
    const pageNotes = snNotes[highlightData.urlKey] || [];
    pageNotes.push(highlightData);
    snNotes[highlightData.urlKey] = pageNotes;
    await chrome.storage.local.set({ snNotes });
    console.log('Saved to storage successfully');

    // Apply highlight to page
    const span = document.createElement('span');
    span.className = 'sn-highlight';
    span.dataset.snId = highlightData.id;
    span.title = 'Shadow Note highlight';

    // Add click handler
    span.addEventListener('click', function() {
      jumpToHighlight(span);
    });

    range.surroundContents(span);
    console.log('Applied highlight to page');

    // Clear selection
    window.getSelection().removeAllRanges();

    // Notify popup to refresh (with error handling)
    try {
      chrome.runtime.sendMessage({ type: 'SN_HIGHLIGHT_SAVED' });
    } catch (error) {
      console.warn('Could not send message to background script:', error);
    }
  } catch (error) {
    console.error('Error saving highlight:', error);
  }
}

// Jump to highlight with visual feedback
function jumpToHighlight(element) {
  // Remove active from all
  document.querySelectorAll('.sn-highlight.sn-active').forEach(el => {
    el.classList.remove('sn-active');
  });

  // Add active and scroll
  element.classList.add('sn-active');
  element.scrollIntoView({ behavior: 'smooth', block: 'center' });

  // Remove active after 3 seconds
  setTimeout(() => {
    element.classList.remove('sn-active');
  }, 3000);
}

// Load existing highlights with error handling
async function loadHighlights() {
  if (!isExtensionContextValid()) {
    console.warn('Extension context invalidated, skipping loadHighlights');
    return;
  }

  const urlKey = location.host + location.pathname;
  console.log('Loading highlights for:', urlKey);

  try {
    const result = await chrome.storage.local.get(['snNotes']);
    const snNotes = result.snNotes || {};
    const pageNotes = snNotes[urlKey] || [];
    console.log('Found highlights:', pageNotes.length);

    pageNotes.forEach(note => {
      if (note.type === 'highlight' && !document.querySelector(`[data-sn-id="${note.id}"]`)) {
        // Simple text search and highlight
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT
        );
        let textNode;
        while (textNode = walker.nextNode()) {
          const text = textNode.textContent;
          const index = text.indexOf(note.text);
          if (index !== -1) {
            try {
              const range = document.createRange();
              range.setStart(textNode, index);
              range.setEnd(textNode, index + note.text.length);
              const span = document.createElement('span');
              span.className = 'sn-highlight';
              span.dataset.snId = note.id;
              span.title = 'Shadow Note highlight';
              span.addEventListener('click', function() {
                jumpToHighlight(span);
              });
              range.surroundContents(span);
              console.log('Applied existing highlight:', note.id);
              break;
            } catch (error) {
              console.warn('Could not apply highlight:', error);
            }
          }
        }
      }
    });
  } catch (error) {
    console.error('Error loading highlights:', error);
  }
}

// Message listener with error handling
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!isExtensionContextValid()) {
    console.warn('Extension context invalidated, ignoring message');
    sendResponse({ success: false, error: 'Extension context invalidated' });
    return;
  }

  console.log('Message received:', message);
  
  switch (message.type) {
    case 'SN_SAVE_FROM_CONTEXT':
      saveHighlight().then(() => {
        sendResponse({ success: true });
      }).catch(error => {
        console.error('Error in saveHighlight:', error);
        sendResponse({ success: false, error: error.message });
      });
      return true; // Keep message channel open for async response

    case 'SN_SCROLL_TO':
      if (message.id) {
        const element = document.querySelector(`[data-sn-id="${message.id}"]`);
        if (element) {
          jumpToHighlight(element);
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'Element not found' });
        }
      }
      break;

    case 'SN_REMOVE_HIGHLIGHT':
      if (message.id) {
        const element = document.querySelector(`[data-sn-id="${message.id}"]`);
        if (element) {
          const parent = element.parentNode;
          const textNode = document.createTextNode(element.textContent);
          parent.replaceChild(textNode, element);
          parent.normalize();
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'Element not found' });
        }
      }
      break;

    default:
      sendResponse({ success: false, error: 'Unknown message type' });
  }
});

// Initialize with retry mechanism
console.log('Initializing Shadow Notes');

function initializeWithRetry(retries = 3) {
  if (!isExtensionContextValid()) {
    if (retries > 0) {
      console.log(`Extension context not ready, retrying in 1s (${retries} attempts left)`);
      setTimeout(() => initializeWithRetry(retries - 1), 1000);
    } else {
      console.error('Failed to initialize: Extension context never became valid');
    }
    return;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadHighlights);
  } else {
    loadHighlights();
  }
}

// Start initialization
initializeWithRetry();