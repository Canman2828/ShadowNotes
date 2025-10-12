// --- Simple but effective highlighter styles
const SN_STYLE_ID = "__sn_style__";
(function ensureStyle() { 
 if (document.getElementById(SN_STYLE_ID)) return; 
 const s = document.createElement("style"); 
 s.id = SN_STYLE_ID; 
 s.textContent = ` 
 .sn-highlight { 
 background-color: #ffeb3b !important; 
 padding: 2px 4px !important;
 border-radius: 3px !important;
 box-shadow: 0 0 0 2px rgba(255,235,59,0.3) !important;
 cursor: pointer !important;
 transition: all 0.2s ease !important;
 position: relative !important;
 } 
 .sn-highlight:hover {
 background-color: #ffc107 !important;
 box-shadow: 0 0 0 3px rgba(255,193,7,0.5) !important;
 }
 .sn-highlight.sn-active {
 background-color: #ff5722 !important;
 box-shadow: 0 0 0 4px rgba(255,87,34,0.6) !important;
 animation: snGlow 2s ease-in-out !important;
 }
 .sn-pulse { 
 animation: snPulse 1s ease-in-out 3 !important; 
 } 
 @keyframes snPulse { 
 0%, 100% { transform: scale(1); } 
 50% { transform: scale(1.05); } 
 }
 @keyframes snGlow {
 0%, 100% { box-shadow: 0 0 0 4px rgba(255,87,34,0.6); }
 50% { box-shadow: 0 0 0 8px rgba(255,87,34,0.8); }
 }
 `; 
 document.head.appendChild(s);
})();

// Simple XPath utilities
function getXPath(element) {
 if (element.id !== '') {
 return 'id("' + element.id + '")';
 }
 if (element === document.body) {
 return '/html/body';
 }
 
 let ix = 0;
 const siblings = element.parentNode.childNodes;
 for (let i = 0; i < siblings.length; i++) {
 const sibling = siblings[i];
 if (sibling === element) {
 return getXPath(element.parentNode) + '/' + element.tagName.toLowerCase() + '[' + (ix + 1) + ']';
 }
 if (sibling.nodeType === 1 && sibling.tagName === element.tagName) {
 ix++;
 }
 }
}

function getElementByXPath(path) {
 return document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
}

// Get current selection and create highlight data
function getSelectionData() {
 const selection = window.getSelection();
 if (!selection.rangeCount || selection.isCollapsed) return null;
 
 const range = selection.getRangeAt(0);
 const selectedText = range.toString().trim();
 if (!selectedText) return null;
 
 // Get the container element
 let container = range.commonAncestorContainer;
 if (container.nodeType === Node.TEXT_NODE) {
 container = container.parentElement;
 }
 
 // Create unique identifier
 const id = 'sn_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
 
 const data = {
 id: id,
 text: selectedText,
 urlKey: location.hostname + location.pathname,
 xpath: getXPath(container),
 containerText: container.textContent,
 startOffset: range.startOffset,
 endOffset: range.endOffset,
 createdAt: Date.now(),
 type: 'highlight'
 };
 
 console.log('Created highlight data:', data);
 return data;
}

// Apply highlight to the page
function applyHighlight(data) {
 try {
 // Find the container element
 const container = getElementByXPath(data.xpath);
 if (!container) {
 console.warn('Container not found for highlight:', data.id);
 return fallbackHighlight(data);
 }
 
 // Find the text in the container
 const containerText = container.textContent;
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
 const nodeLength = node.textContent.length;
 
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
 
 // Create the highlight span
 const range = document.createRange();
 range.setStart(textNode, startOffset);
 range.setEnd(textNode, startOffset + data.text.length);
 
 const span = document.createElement('span');
 span.className = 'sn-highlight';
 span.dataset.snId = data.id;
 span.title = 'Click to jump to this highlight';
 
 // Add click handler
 span.addEventListener('click', function(e) {
 e.preventDefault();
 jumpToHighlight(span);
 });
 
 range.surroundContents(span);
 console.log('Applied highlight successfully:', data.id);
 return span;
 
 } catch (error) {
 console.error('Error applying highlight:', error);
 return fallbackHighlight(data);
 }
}

// Fallback method using simple text search
function fallbackHighlight(data) {
 console.log('Using fallback highlight method for:', data.id);
 
 const walker = document.createTreeWalker(
 document.body,
 NodeFilter.SHOW_TEXT,
 null,
 false
 );
 
 let textNode;
 while (textNode = walker.nextNode()) {
 const text = textNode.textContent;
 const index = text.indexOf(data.text);
 
 if (index !== -1) {
 try {
 const range = document.createRange();
 range.setStart(textNode, index);
 range.setEnd(textNode, index + data.text.length);
 
 const span = document.createElement('span');
 span.className = 'sn-highlight';
 span.dataset.snId = data.id;
 span.title = 'Click to jump to this highlight';
 
 span.addEventListener('click', function(e) {
 e.preventDefault();
 jumpToHighlight(span);
 });
 
 range.surroundContents(span);
 console.log('Applied fallback highlight successfully:', data.id);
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
function jumpToHighlight(element) {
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
 
 console.log('Jumped to highlight:', element.dataset.snId);
}

// Save current selection with option for public/private
async function saveSelection(isPublic = false) {
 console.log('saveSelection called, isPublic:', isPublic);
 const data = getSelectionData();
 if (!data) {
 console.log('No valid selection to save');
 return;
 }
 
 try {
 console.log('Saving highlight data:', data);
 
 // Get existing notes
 const result = await chrome.storage.local.get(['snNotes']);
 const snNotes = result.snNotes || {};
 const pageNotes = snNotes[data.urlKey] || [];
 
 console.log('Existing notes for page:', pageNotes.length);
 
 // Add isPublic flag to the data
 data.isPublic = isPublic;
 
 // Add new highlight
 pageNotes.push(data);
 snNotes[data.urlKey] = pageNotes;
 
 // Save to storage
 await chrome.storage.local.set({ snNotes });
 console.log('Saved highlight to storage:', data.id);
 console.log('Total notes now:', pageNotes.length);
 
 // If public, also save to backend API using helper function
 if (isPublic) {
 try {
 // Import the helper function
 const { sendNoteWithAuth } = await import('./helpers/send-note.js');
 
 const savedNote = await sendNoteWithAuth(data.urlKey, data.text, true);
 console.log('Saved public note to backend:', savedNote);
 
 // Update local data with backend ID if available
 if (savedNote.noteId) {
 data.backendId = savedNote.noteId;
 snNotes[data.urlKey] = pageNotes;
 await chrome.storage.local.set({ snNotes });
 }
 } catch (apiError) {
 console.error('Failed to save to backend, keeping local only:', apiError);
 // Note remains local-only if backend fails
 }
 }
 
 // Apply highlight to page
 const element = applyHighlight(data);
 if (element) {
 element.classList.add('sn-pulse');
 // Add visual indicator for public notes
 if (isPublic) {
 element.style.borderLeft = '3px solid #4CAF50';
 element.title = 'Public highlight - visible to others';
 }
 setTimeout(() => element.classList.remove('sn-pulse'), 3000);
 console.log('Applied highlight to page');
 } else {
 console.error('Failed to apply highlight to page');
 }
 
 // Clear selection
 window.getSelection().removeAllRanges();
 
 // Notify extension popup to refresh
 chrome.runtime.sendMessage({ type: 'SN_HIGHLIGHT_SAVED' });
 
 } catch (error) {
 console.error('Error saving selection:', error);
 }
}

// Load and apply all highlights for current page
async function loadHighlights() {
 const urlKey = location.hostname + location.pathname;
 
 try {
 const result = await chrome.storage.local.get(['snNotes']);
 const snNotes = result.snNotes || {};
 const pageNotes = snNotes[urlKey] || [];
 
 console.log('Loading highlights for page:', urlKey, 'Found:', pageNotes.length);
 
 pageNotes.forEach(data => {
 if (data.type === 'highlight' && !document.querySelector(`[data-sn-id="${data.id}"]`)) {
 console.log('Applying highlight:', data.id, data.text.substring(0, 50));
 const element = applyHighlight(data);
 // Add visual indicator for public notes
 if (element && data.isPublic) {
 element.style.borderLeft = '3px solid #4CAF50';
 element.title = 'Public highlight - visible to others';
 }
 }
 });
 
 } catch (error) {
 console.error('Error loading highlights:', error);
 }
}

// Jump to specific highlight by ID
async function jumpToHighlightById(id) {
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
function removeHighlight(id) {
 const element = document.querySelector(`[data-sn-id="${id}"]`);
 if (element) {
 // Replace the highlight span with its text content
 const parent = element.parentNode;
 const textNode = document.createTextNode(element.textContent);
 parent.replaceChild(textNode, element);
 
 // Normalize the parent to merge adjacent text nodes
 parent.normalize();
 
 console.log('Removed highlight:', id);
 }
}

// Message listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
 console.log('Content script received message:', message);
 
 switch (message.type) {
 case 'SN_SAVE_FROM_CONTEXT':
 case 'SN_SAVE_FROM_POPUP':
 // Check if this should be a public save
 const isPublic = message.isPublic || false;
 saveSelection(isPublic).then(() => {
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
 
 case 'SN_REMOVE_HIGHLIGHT':
 if (message.id) {
 removeHighlight(message.id);
 sendResponse({ success: true });
 }
 break;
 }
 
 sendResponse({ success: false, error: 'Unknown message type' });
});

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