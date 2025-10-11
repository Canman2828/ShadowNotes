console.log('Shadow Notes content script loaded');

// Add highlighting styles
const style = document.createElement('style');
style.textContent = `
  .sn-highlight {
    background-color: #ffeb3b !important;
    padding: 2px 4px !important;
    border-radius: 3px !important;
    cursor: pointer !important;
    transition: all 0.2s ease !important;
  }
  .sn-highlight:hover {
    background-color: #ffc107 !important;
  }
  .sn-highlight.sn-active {
    background-color: #ff5722 !important;
    animation: glow 2s ease-in-out !important;
  }
  @keyframes glow {
    0%, 100% { box-shadow: 0 0 5px rgba(255,87,34,0.6); }
    50% { box-shadow: 0 0 20px rgba(255,87,34,0.8); }
  }
`;
document.head.appendChild(style);

// Check if extension context is valid
function isExtensionValid() {
  try {
    return chrome.runtime && chrome.runtime.id;
  } catch (error) {
    return false;
  }
}

// Simple function to save highlighted text
async function saveHighlight() {
  console.log('saveHighlight called');
  
  if (!isExtensionValid()) {
    console.log('Extension context invalid, skipping save');
    return;
  }
  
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
    urlKey: location.hostname + location.pathname,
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
    console.log('Saved to storage successfully. Total notes:', pageNotes.length);
    
    // Apply highlight to page
    const span = document.createElement('span');
    span.className = 'sn-highlight';
    span.dataset.snId = highlightData.id;
    span.title = 'Shadow Note highlight - Click to jump';
    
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
      console.log('Could not notify popup (extension may be reloading)');
    }
    
  } catch (error) {
    console.error('Error saving highlight:', error);
  }
}

// Jump to highlight with visual feedback
function jumpToHighlight(element) {
  console.log('Jumping to highlight:', element.dataset.snId);
  
  // Remove active from all
  document.querySelectorAll('.sn-highlight.sn-active').forEach(el => {
    el.classList.remove('sn-active');
  });
  
  // Add active and scroll
  element.classList.add('sn-active');
  element.scrollIntoView({ 
    behavior: 'smooth', 
    block: 'center' 
  });
  
  // Remove active after 3 seconds
  setTimeout(() => {
    element.classList.remove('sn-active');
  }, 3000);
}

// Load existing highlights
async function loadHighlights() {
  if (!isExtensionValid()) {
    console.log('Extension context invalid, skipping load');
    return;
  }
  
  const urlKey = location.hostname + location.pathname;
  console.log('Loading highlights for:', urlKey);
  
  try {
    const result = await chrome.storage.local.get(['snNotes']);
    const snNotes = result.snNotes || {};
    const pageNotes = snNotes[urlKey] || [];
    
    console.log('Found highlights:', pageNotes.length);
    
    pageNotes.forEach(note => {
      if (note.type === 'highlight' && !document.querySelector(`[data-sn-id="${note.id}"]`)) {
        console.log('Applying existing highlight:', note.text.substring(0, 30));
        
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
              span.title = 'Shadow Note highlight - Click to jump';
              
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
    if (error.message.includes('Extension context invalidated')) {
      console.log('Extension was reloaded, stopping highlight loading');
    } else {
      console.error('Error loading highlights:', error);
    }
  }
}

// Message listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Message received:', message);
  
  if (!isExtensionValid()) {
    console.log('Extension context invalid, ignoring message');
    return;
  }
  
  switch (message.type) {
    case 'SN_SAVE_FROM_CONTEXT':
      console.log('Saving from context menu');
      saveHighlight().then(() => {
        sendResponse({ success: true });
      }).catch(error => {
        console.error('Error saving:', error);
        sendResponse({ success: false });
      });
      return true;
      
    case 'SN_SCROLL_TO':
      if (message.id) {
        console.log('Scrolling to:', message.id);
        const element = document.querySelector(`[data-sn-id="${message.id}"]`);
        if (element) {
          jumpToHighlight(element);
        } else {
          console.warn('Element not found:', message.id);
        }
        sendResponse({ success: true });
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
          console.log('Removed highlight:', message.id);
        }
        sendResponse({ success: true });
      }
      break;
  }
});

// Initialize
console.log('Initializing Shadow Notes on:', location.hostname + location.pathname);
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', loadHighlights);
} else {
  loadHighlights();
}