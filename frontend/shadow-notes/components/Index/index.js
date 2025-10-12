import { useState, useEffect } from 'react';
import styles from '../../styles/ShadowNotes.module.css';
import { SignedIn, SignedOut, SignInButton, UserButton } from '@clerk/chrome-extension';

export default function Index() {
  const [currentSite, setCurrentSite] = useState('');
  const [notes, setNotes] = useState([]);
  const [editingNote, setEditingNote] = useState(null);
  const [editText, setEditText] = useState('');

  useEffect(() => {
    // Get current tab info and load notes
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          const url = new URL(tabs[0].url);
          setCurrentSite(url.hostname);
          loadNotesForSite(url.hostname + url.pathname);
        }
      });
    }

    // Listen for highlight saved messages to refresh the list
    const messageListener = (message, sender, sendResponse) => {
      if (message.type === 'SN_HIGHLIGHT_SAVED') {
        console.log('Highlight saved, refreshing notes');
        // Reload notes after a short delay
        setTimeout(() => {
          if (typeof chrome !== 'undefined' && chrome.tabs) {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
              if (tabs[0]) {
                const url = new URL(tabs[0].url);
                loadNotesForSite(url.hostname + url.pathname);
              }
            });
          }
        }, 500);
      }
    };

    if (typeof chrome !== 'undefined' && chrome.runtime) {
      chrome.runtime.onMessage.addListener(messageListener);
      
      // Cleanup listener on unmount
      return () => {
        chrome.runtime.onMessage.removeListener(messageListener);
      };
    }
  }, []);

  const loadNotesForSite = async (urlKey) => {
    console.log('Loading notes for:', urlKey);
    if (typeof chrome !== 'undefined' && chrome.storage) {
      const { snNotes = {} } = await chrome.storage.local.get(['snNotes']);
      const siteNotes = snNotes[urlKey] || [];
      console.log('Found notes:', siteNotes.length);
      setNotes(siteNotes);
    }
  };

  const updateNoteText = async (noteId, newText) => {
    const updatedNotes = notes.map(note => 
      note.id === noteId 
        ? { ...note, userNote: newText, hasUserNote: !!newText.trim() }
        : note
    );
    
    setNotes(updatedNotes);
    
    // Save to storage
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        if (tabs[0]) {
          const url = new URL(tabs[0].url);
          const urlKey = url.hostname + url.pathname;
          const { snNotes = {} } = await chrome.storage.local.get(['snNotes']);
          snNotes[urlKey] = updatedNotes;
          await chrome.storage.local.set({ snNotes });
        }
      });
    }
  };

  const deleteNote = async (noteId) => {
    const updatedNotes = notes.filter(note => note.id !== noteId);
    setNotes(updatedNotes);

    // Update storage
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        if (tabs[0]) {
          const url = new URL(tabs[0].url);
          const urlKey = url.hostname + url.pathname;
          const { snNotes = {} } = await chrome.storage.local.get(['snNotes']);
          snNotes[urlKey] = updatedNotes;
          await chrome.storage.local.set({ snNotes });
          
          // Tell content script to remove highlight
          chrome.tabs.sendMessage(tabs[0].id, { 
            type: "SN_REMOVE_HIGHLIGHT", 
            id: noteId 
          });
        }
      });
    }
  };

  const jumpToHighlight = (noteId) => {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id, { 
            type: "SN_SCROLL_TO", 
            id: noteId 
          });
        }
      });
    }
  };

  const startEditing = (note) => {
    setEditingNote(note.id);
    setEditText(note.userNote || '');
  };

  const saveEdit = () => {
    if (editingNote) {
      updateNoteText(editingNote, editText);
      setEditingNote(null);
      setEditText('');
    }
  };

  const cancelEdit = () => {
    setEditingNote(null);
    setEditText('');
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
      <SignedOut>
          <SignInButton mode='modal' />
        </SignedOut>
        <SignedIn>
          <UserButton />
        </SignedIn>
        <h1 className={styles.title}>Shadow Notes</h1>
        <div className={styles.siteInfo}>
          <span className={styles.siteIcon}>🌐</span>
          <span className={styles.siteName}>{currentSite || 'Loading...'}</span>
        </div>
      </div>

      {/* Notes List */}
      <div className={styles.notesSection}>
        <div className={styles.sectionHeader}>
          <h3>Highlighted Notes ({notes.length})</h3>
        </div>
        
        <div className={styles.notesList}>
          {notes.length === 0 ? (
            <div className={styles.emptyState}>
              <p>No highlighted notes yet</p>
              <p className={styles.hint}>
                • Select text on the page and right-click<br/>
                • Choose "Save selection to Shadow Note"<br/>
                • Add your notes and jump back anytime!
              </p>
            </div>
          ) : (
            notes.map((note) => (
              <div key={note.id} className={styles.noteItem}>
                <div className={styles.noteContent}>
                  {/* Highlighted Text */}
                  <div className={styles.highlightedText}>
                    <span className={styles.highlightIcon}>🖍️</span>
                    <span className={styles.highlightQuote}>
                      "{note.text.length > 80 ? note.text.substring(0, 80) + '...' : note.text}"
                    </span>
                  </div>
                  
                  {/* User Note */}
                  <div className={styles.userNoteSection}>
                    {editingNote === note.id ? (
                      <div className={styles.editingNote}>
                        <textarea
                          className={styles.editTextarea}
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          placeholder="Add your note about this highlight..."
                          rows={3}
                          autoFocus
                        />
                        <div className={styles.editButtons}>
                          <button 
                            className={styles.saveButton}
                            onClick={saveEdit}
                          >
                            Save
                          </button>
                          <button 
                            className={styles.cancelButton}
                            onClick={cancelEdit}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className={styles.noteDisplay} onClick={() => startEditing(note)}>
                        {note.hasUserNote ? (
                          <div className={styles.userNote}>
                            <span className={styles.noteIcon}>📝</span>
                            <span className={styles.noteText}>{note.userNote}</span>
                          </div>
                        ) : (
                          <div className={styles.noNote}>
                            <span className={styles.addNotePrompt}>Click to add your note...</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <div className={styles.noteMetadata}>
                    <span className={styles.noteDate}>
                      {new Date(note.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                
                <div className={styles.noteActions}>
                  <button 
                    className={styles.jumpButton}
                    onClick={() => jumpToHighlight(note.id)}
                    title="Jump to highlight on page"
                  >
                    🎯
                  </button>
                  <button 
                    className={styles.editButton}
                    onClick={() => startEditing(note)}
                    title="Edit note"
                  >
                    ✏️
                  </button>
                  <button 
                    className={styles.deleteButton}
                    onClick={() => deleteNote(note.id)}
                    title="Delete highlight and note"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Instructions */}
      <div className={styles.instructionsSection}>
        <p className={styles.instructions}>
          💡 Select text on the page → Right-click → "Save selection to Shadow Note"
        </p>
      </div>
    </div>
  );
}