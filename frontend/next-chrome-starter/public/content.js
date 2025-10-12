console.log('Shadow Notes content script loaded');

// Check if extension context is valid
function isExtensionContextValid() {
 try {
  return chrome.runtime && chrome.runtime.id;
 } catch (error) {
  return false;
 }
}

// Add highlighting styles with different colors for public/private
const style = document.createElement('style');
style.textContent = `
 .sn-highlight {
  padding: 2px 4px !important;
  border-radius: 3px !important;
  cursor: pointer !important;
  transition: all 0.2s ease !important;
  position: relative !important;
 }
 .sn-highlight.sn-private {
  background-color: #fff3cd !important;
  border-left: 3px solid #6c757d !important;
 }
 .sn-highlight.sn-public {
  background-color: #d4edda !important;
  border-left: 3px solid #28a745 !important;
 }
 .sn-highlight:hover {
  opacity: 0.8 !important;
  transform: scale(1.02) !important;
 }
 .sn-highlight.sn-active {
  animation: glow 2s ease-in-out !important;
 }
 .sn-highlight.sn-private.sn-active {
  background-color: #ffeaa7 !important;
  box-shadow: 0 0 10px rgba(108,117,125,0.5) !important;
 }
 .sn-highlight.sn-public.sn-active {
  background-color: #b8e6c1 !important;
  box-shadow: 0 0 10px rgba(40,167,69,0.5) !important;
 }
 @keyframes glow {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
 }
`;
document.head.appendChild(style);

// Enhanced function to save highlighted text as public or private
async function saveHighlight(isPublic = false) {
 if (!isExtensionContextValid()) {
  console.warn('Extension context invalidated, cannot save highlight');
  return;
 }

 console.log('saveHighlight called, isPublic:', isPublic);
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
  type: 'highlight',
  isPublic: isPublic,
  userNote: '',
  hasUserNote: false
 };

 console.log('Highlight data:', highlightData);

 try {
  if (isPublic) {
   // Save to MongoDB via API
   try {
    const response = await fetch('https://your-mongodb-api.herokuapp.com/api/notes', {
     method: 'POST',
     headers: { 
      'Content-Type': 'application/json',
      'Accept': 'application/json'
     },
     body: JSON.stringify({
      ...highlightData,
      url: highlightData.urlKey,
      createdAt: new Date().toISOString()
     })
    });
    
    if (response.ok) {
     const savedNote = await response.json();
     highlightData.id = savedNote._id || savedNote.id || highlightData.id;
     console.log('Saved public note to MongoDB');
    } else {
     console.error('Failed to save public note, falling back to local storage');
     isPublic = false; // Fallback to private
    }
   } catch (error) {
    console.error('MongoDB API not available, saving as private note:', error);
    isPublic = false; // Fallback to private
    highlightData.isPublic = false;
   }
  }
  
  if (!isPublic) {
   // Save to local storage
   const result = await chrome.storage.local.get(['snNotes']);
   const snNotes = result.snNotes || {};
   const pageNotes = snNotes[highlightData.urlKey] || [];
   pageNotes.push(highlightData);
   snNotes[highlightData.urlKey] = pageNotes;
   await chrome.storage.local.set({ snNotes });
   console.log('Saved to local storage successfully');
  }

  // Apply highlight to page with appropriate styling
  const span = document.createElement('span');
  span.className = isPublic ? 'sn-highlight sn-public' : 'sn-highlight sn-private';
  span.dataset.snId = highlightData.id;
  span.dataset.snPublic = isPublic.toString();
  span.title = isPublic ? 'Public Shadow Note highlight' : 'Private Shadow Note highlight';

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
   chrome.runtime.sendMessage({ 
    type: 'SN_HIGHLIGHT_SAVED',
    isPublic: isPublic
   });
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

// Load existing highlights from both local storage and MongoDB
async function loadHighlights() {
 if (!isExtensionContextValid()) {
  console.warn('Extension context invalidated, skipping loadHighlights');
  return;
 }

 const urlKey = location.hostname + location.pathname;
 console.log('Loading highlights for:', urlKey);

 try {
  // Load private notes from local storage
  const result = await chrome.storage.local.get(['snNotes']);
  const snNotes = result.snNotes || {};
  const privateNotes = snNotes[urlKey] || [];
  console.log('Found private highlights:', privateNotes.length);

  // Load public notes from MongoDB
  let publicNotes = [];
  try {
   const response = await fetch(`https://your-mongodb-api.herokuapp.com/api/notes?url=${encodeURIComponent(urlKey)}`, {
    method: 'GET',
    headers: {
     'Accept': 'application/json'
    }
   });
   
   if (response.ok) {
    const data = await response.json();
    publicNotes = Array.isArray(data) ? data : data.notes || [];
    console.log('Found public highlights:', publicNotes.length);
   }
  } catch (error) {
   console.warn('Could not load public notes:', error);
  }

  // Apply all highlights to the page
  const allNotes = [
   ...privateNotes.map(note => ({...note, isPublic: false})),
   ...publicNotes.map(note => ({...note, isPublic: true}))
  ];

  allNotes.forEach(note => {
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
       span.className = note.isPublic ? 'sn-highlight sn-public' : 'sn-highlight sn-private';
       span.dataset.snId = note.id;
       span.dataset.snPublic = note.isPublic.toString();
       span.title = note.isPublic ? 'Public Shadow Note highlight' : 'Private Shadow Note highlight';
       span.addEventListener('click', function() {
        jumpToHighlight(span);
       });
       range.surroundContents(span);
       console.log('Applied existing highlight:', note.id, 'isPublic:', note.isPublic);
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
   saveHighlight(message.isPublic || false).then(() => {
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