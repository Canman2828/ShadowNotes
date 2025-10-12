// Enhanced content script with public/private note support and semantic search highlighting

// --- Enhanced highlighter styles with public/private distinction
const SN_STYLE_ID = "__sn_style__";
(function ensureStyle() { 
 if (document.getElementById(SN_STYLE_ID)) return; 
 const s = document.createElement("style"); 
 s.id = SN_STYLE_ID; 
 s.textContent = ` 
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
  .sn-highlight.sn-search-result {
   background-color: #ffeaa7 !important;
   border-left: 3px solid #fdcb6e !important;
   animation: searchPulse 2s ease-in-out !important;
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
  .sn-pulse { 
   animation: snPulse 1s ease-in-out 3 !important; 
  } 
  @keyframes snPulse { 
   0%, 100% { transform: scale(1); } 
   50% { transform: scale(1.05); } 
  }
  @keyframes glow {
   0%, 100% { transform: scale(1); }
   50% { transform: scale(1.05); }
  }
  @keyframes searchPulse {
   0%, 100% { opacity: 1; }
   50% { opacity: 0.7; }
  }
 `; 
 document.head.appendChild(s);
})();

// Simple XPath utilities
function getXPath(element: Element): string {
 if (element.id !== '') {
  return 'id("' + element.id + '")';
 }
 if (element === document.body) {
  return '/html/body';
 }
 
 let ix = 0;
 const siblings = element.parentNode!.childNodes;
 for (let i = 0; i < siblings.length; i++) {
  const sibling = siblings[i];
  if (sibling === element) {
   return getXPath(element.parentElement!) + '/' + element.tagName.toLowerCase() + '[' + (ix + 1) + ']';
  }
  if (sibling.nodeType === 1 && (sibling as Element).tagName === element.tagName) {
   ix++;
  }
 }
 return '';
}

function getElementByXPath(path: string): Element | null {
 return document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue as Element;
}

// Enhanced selection data with public/private support
function getSelectionData(isPublic: boolean = false) {
 const selection = window.getSelection();
 if (!selection?.rangeCount || selection.isCollapsed) return null;
 
 const range = selection.getRangeAt(0);
 const selectedText = range.toString().trim();
 if (!selectedText) return null;
 
 // Get the container element
 let container = range.commonAncestorContainer;
 if (container.nodeType === Node.TEXT_NODE) {
  container = container.parentElement!;
 }
 
 // Create unique identifier
 const id = 'sn_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
 
 const data = {
  id: id,
  text: selectedText,
  urlKey: location.hostname + location.pathname,
  xpath: getXPath(container as Element),
  containerText: container.textContent || '',
  startOffset: range.startOffset,
  endOffset: range.endOffset,
  createdAt: Date.now(),
  type: 'highlight',
  isPublic: isPublic,
  userNote: '',
  hasUserNote: false
 };
 
 console.log('Created highlight data:', data);
 return data;
}

// Enhanced highlight application with public/private styling
function applyHighlight(data: any) {
 try {
  // Find the container element
  const container = getElementByXPath(data.xpath);
  if (!container) {
   console.warn('Container not found for highlight:', data.id);
   return fallbackHighlight(data);
  }
  
  // Find the text in the container
  const containerText = container.textContent || '';
  const textIndex = containerText.indexOf(data.text);
  
  if (textIndex === -1) {
   console.warn('Text not found in container for highlight:', data.id);
   return fallbackHighlight(data);
  }
  
  // Create a text walker to find the exact text node
  const walker = document.createTreeWalker(
   container,
   NodeFilter.SHOW_TEXT,
   null,
   false
  );
  
  let currentOffset = 0;
  let textNode = null;
  let startOffset = 0;
  
  while (walker.nextNode()) {
   const node = walker.currentNode;
   const nodeLength = node.textContent?.length || 0;
   
   if (currentOffset + nodeLength > textIndex) {
    textNode = node;
    startOffset = textIndex - currentOffset;
    break;
   }
   currentOffset += nodeLength;
  }
  
  if (!textNode) {
   console.warn('Text node not found for highlight:', data.id);
   return fallbackHighlight(data);
  }
  
  // Create the highlight span with appropriate styling
  const range = document.createRange();
  range.setStart(textNode, startOffset);
  range.setEnd(textNode, startOffset + data.text.length);
  
  const span = document.createElement('span');
  span.className = data.isPublic ? 'sn-highlight sn-public' : 'sn-highlight sn-private';
  span.dataset.snId = data.id;
  span.dataset.snPublic = data.isPublic?.toString() || 'false';
  span.title = data.isPublic ? 'Public Shadow Note highlight' : 'Private Shadow Note highlight';
  
  // Add click handler
  span.addEventListener('click', function(e) {
   e.preventDefault();
   jumpToHighlight(span);
  });
  
  range.surroundContents(span);
  console.log('Applied highlight successfully:', data.id, 'isPublic:', data.isPublic);
  return span;
  
 } catch (error) {
  console.error('Error applying highlight:', error);
  return fallbackHighlight(data);
 }
}

// Enhanced fallback method with public/private support
function fallbackHighlight(data: any) {
 console.log('Using fallback highlight method for:', data.id);
 
 const walker = document.createTreeWalker(
  document.body,
  NodeFilter.SHOW_TEXT,
  null,
  false
 );
 
 let textNode;
 while (textNode = walker.nextNode()) {
  const text = textNode.textContent || '';
  const index = text.indexOf(data.text);
  
  if (index !== -1) {
   try {
    const range = document.createRange();
    range.setStart(textNode, index);
    range.setEnd(textNode, index + data.text.length);
    
    const span = document.createElement('span');
    span.className = data.isPublic ? 'sn-highlight sn-public' : 'sn-highlight sn-private';
    span.dataset.snId = data.id;
    span.dataset.snPublic = data.isPublic?.toString() || 'false';
    span.title = data.isPublic ? 'Public Shadow Note highlight' : 'Private Shadow Note highlight';
    
    span.addEventListener('click', function(e) {
     e.preventDefault();
     jumpToHighlight(span);
    });
    
    range.surroundContents(span);
    console.log('Applied fallback highlight successfully:', data.id, 'isPublic:', data.isPublic);
    return span;
   } catch (error) {
    console.warn('Fallback highlight failed:', error);
    continue;
   }
  }
 }
 
 console.error('Could not apply highlight:', data.id);
 return null;
}

// Jump to a specific highlight with visual feedback
function jumpToHighlight(element: Element) {
 // Remove active class from all highlights
 document.querySelectorAll('.sn-highlight.sn-active').forEach(el => {
  el.classList.remove('sn-active');
 });
 
 // Add active class and scroll to element
 element.classList.add('sn-active');
 element.scrollIntoView({ 
  behavior: 'smooth', 
  block: 'center',
  inline: 'nearest'
 });
 
 // Remove active class after animation
 setTimeout(() => {
  element.classList.remove('sn-active');
 }, 3000);
 
 console.log('Jumped to highlight:', (element as HTMLElement).dataset.snId);
}

// Enhanced save selection with public/private support
async function saveSelection(isPublic: boolean = false) {
 console.log('saveSelection called, isPublic:', isPublic);
 const data = getSelectionData(isPublic);
 if (!data) {
  console.log('No valid selection to save');
  return;
 }
 
 try {
  console.log('Saving highlight data:', data);
  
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
      ...data,
      url: data.urlKey,
      createdAt: new Date().toISOString()
     })
    });
    
    if (response.ok) {
     const savedNote = await response.json();
     data.id = savedNote._id || savedNote.id || data.id;
     console.log('Saved public note to MongoDB');
    } else {
     console.error('Failed to save public note, falling back to local storage');
     isPublic = false; // Fallback to private
    }
   } catch (error) {
    console.error('MongoDB API not available, saving as private note:', error);
    isPublic = false; // Fallback to private
    data.isPublic = false;
   }
  }
  
  if (!isPublic) {
   // Save to local storage
   const result = await chrome.storage.local.get(['snNotes']);
   const snNotes = result.snNotes || {};
   const pageNotes = snNotes[data.urlKey] || [];
   pageNotes.push(data);
   snNotes[data.urlKey] = pageNotes;
   await chrome.storage.local.set({ snNotes });
   console.log('Saved to local storage successfully');
  }
  
  // Apply highlight to page with appropriate styling
  const element = applyHighlight(data);
  if (element) {
   element.classList.add('sn-pulse');
   setTimeout(() => element.classList.remove('sn-pulse'), 3000);
   console.log('Applied highlight to page');
  } else {
   console.error('Failed to apply highlight to page');
  }
  
  // Clear selection
  window.getSelection()?.removeAllRanges();
  
  // Notify extension popup to refresh
  chrome.runtime.sendMessage({ 
   type: 'SN_HIGHLIGHT_SAVED',
   isPublic: isPublic
  });
  
 } catch (error) {
  console.error('Error saving selection:', error);
 }
}

// Enhanced load highlights with public/private support
async function loadHighlights() {
 const urlKey = location.hostname + location.pathname;
 
 try {
  // Load private notes from local storage
  const result = await chrome.storage.local.get(['snNotes']);
  const snNotes = result.snNotes || {};
  const privateNotes = snNotes[urlKey] || [];
  console.log('Found private highlights:', privateNotes.length);

  // Load public notes from MongoDB
  let publicNotes: any[] = [];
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
   ...privateNotes.map((note: any) => ({...note, isPublic: false})),
   ...publicNotes.map((note: any) => ({...note, isPublic: true}))
  ];

  allNotes.forEach((data: any) => {
   if (data.type === 'highlight' && !document.querySelector(`[data-sn-id="${data.id}"]`)) {
    console.log('Applying highlight:', data.id, data.text.substring(0, 50), 'isPublic:', data.isPublic);
    applyHighlight(data);
   }
  });
  
 } catch (error) {
  console.error('Error loading highlights:', error);
 }
}

// Function to highlight text from search results
function highlightSearchResult(text: string, noteId: string) {
 // Remove any existing search highlights
 document.querySelectorAll('.sn-highlight.sn-search-result').forEach(el => {
  el.classList.remove('sn-search-result');
 });

 // Find and highlight the text
 const walker = document.createTreeWalker(
  document.body,
  NodeFilter.SHOW_TEXT
 );
 
 let textNode;
 while (textNode = walker.nextNode()) {
  const nodeText = textNode.textContent || '';
  const index = nodeText.toLowerCase().indexOf(text.toLowerCase());
  
  if (index !== -1) {
   try {
    const range = document.createRange();
    range.setStart(textNode, index);
    range.setEnd(textNode, index + text.length);
    
    const span = document.createElement('span');
    span.className = 'sn-highlight sn-search-result';
    span.dataset.snId = noteId;
    span.title = 'Search result highlight';
    
    span.addEventListener('click', function() {
     jumpToHighlight(span);
    });
    
    range.surroundContents(span);
    
    // Scroll to the highlight
    span.scrollIntoView({ behavior: 'smooth', block: 'center' });
    
    console.log('Highlighted search result:', text);
    return true;
   } catch (error) {
    console.warn('Could not highlight search result:', error);
   }
  }
 }
 
 return false;
}

// Enhanced message listener with public/private and search support
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
 console.log('Content script received message:', message);
 
 switch (message.type) {
  case 'SN_SAVE_FROM_CONTEXT':
  case 'SN_SAVE_FROM_POPUP':
   saveSelection(message.isPublic || false).then(() => {
    sendResponse({ success: true });
   }).catch(error => {
    console.error('Error in save message handler:', error);
    sendResponse({ success: false, error: error.message });
   });
   return true; // Keep message channel open
  
  case 'SN_REAPPLY':
   loadHighlights().then(() => {
    sendResponse({ success: true });
   }).catch(error => {
    console.error('Error in reapply message handler:', error);
    sendResponse({ success: false, error: error.message });
   });
   return true;
  
  case 'SN_SCROLL_TO':
   if (message.id) {
    jumpToHighlightById(message.id).then(() => {
     sendResponse({ success: true });
    }).catch(error => {
     console.error('Error in scroll message handler:', error);
     sendResponse({ success: false, error: error.message });
    });
    return true;
   }
   break;

  case 'SN_HIGHLIGHT_AND_SCROLL':
   if (message.text && message.noteId) {
    const success = highlightSearchResult(message.text, message.noteId);
    sendResponse({ success });
   }
   break;
  
  case 'SN_REMOVE_HIGHLIGHT':
   if (message.id) {
    removeHighlight(message.id);
    sendResponse({ success: true });
   }
   break;
 }
 
 sendResponse({ success: false, error: 'Unknown message type' });
});

// Jump to specific highlight by ID
async function jumpToHighlightById(id: string) {
 const element = document.querySelector(`[data-sn-id="${id}"]`);
 if (element) {
  jumpToHighlight(element);
 } else {
  console.warn('Highlight element not found:', id);
  // Try to reload highlights and then jump
  await loadHighlights();
  setTimeout(() => {
   const retryElement = document.querySelector(`[data-sn-id="${id}"]`);
   if (retryElement) {
    jumpToHighlight(retryElement);
   }
  }, 500);
 }
}

// Remove highlight from page
function removeHighlight(id: string) {
 const element = document.querySelector(`[data-sn-id="${id}"]`);
 if (element) {
  // Replace the highlight span with its text content
  const parent = element.parentNode!;
  const textNode = document.createTextNode(element.textContent || '');
  parent.replaceChild(textNode, element);
  
  // Normalize the parent to merge adjacent text nodes
  parent.normalize();
  
  console.log('Removed highlight:', id);
 }
}

// Initialize when page loads
function initialize() {
 console.log('Shadow Notes content script initialized on:', location.hostname + location.pathname);
 loadHighlights();
}

// Wait for page to be ready
if (document.readyState === 'loading') {
 document.addEventListener('DOMContentLoaded', initialize);
} else {
 initialize();
}

// Also load on window load for extra safety
window.addEventListener('load', loadHighlights);

export {};