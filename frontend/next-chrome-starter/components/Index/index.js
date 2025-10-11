import { useState, useEffect } from 'react';
import styles from '../../styles/ShadowNotes.module.css';

export default function Index() {
  const [currentSite, setCurrentSite] = useState('');
  const [notes, setNotes] = useState([]);
  const [newNote, setNewNote] = useState('');

  useEffect(() => {
    // Get current tab info
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          const url = new URL(tabs[0].url);
          setCurrentSite(url.hostname);
          loadNotesForSite(url.hostname + url.pathname);
        }
      });
    }
  }, []);

  const loadNotesForSite = async (urlKey) => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      const { snNotes = {} } = await chrome.storage.local.get(['snNotes']);
      const siteNotes = snNotes[urlKey] || [];
      setNotes(siteNotes);
    }
  };

  const addNote = async () => {
    if (!newNote.trim()) return;
    
    const note = {
      id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2),
      text: newNote,
      createdAt: Date.now(),
      type: 'manual'
    };

    const updatedNotes = [...notes, note];
    setNotes(updatedNotes);
    setNewNote('');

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

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <h1 className={styles.title}>Shadow Notes</h1>
        <div className={styles.siteInfo}>
          <span className={styles.siteIcon}>🌐</span>
          <span className={styles.siteName}>{currentSite || 'Loading...'}</span>
        </div>
      </div>

      {/* Notes List - Now First */}
      <div className={styles.notesSection}>
        <div className={styles.sectionHeader}>
          <h3>Notes & Highlights ({notes.length})</h3>
        </div>
        
        <div className={styles.notesList}>
          {notes.length === 0 ? (
            <div className={styles.emptyState}>
              <p>No notes yet for this page</p>
              <p className={styles.hint}>
                • Add a note below<br/>
                • Select text and right-click to highlight<br/>
                • Use Ctrl+Shift+H to quick-save highlights
              </p>
            </div>
          ) : (
            notes.map((note) => (
              <div key={note.id} className={styles.noteItem}>
                <div className={styles.noteContent}>
                  <p className={styles.noteText}>{note.text}</p>
                  <div className={styles.noteMetadata}>
                    <span className={styles.noteType}>
                      {note.type === 'manual' ? '📝' : '🖍️'}
                    </span>
                    <span className={styles.noteDate}>
                      {new Date(note.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <div className={styles.noteActions}>
                  {note.type !== 'manual' && (
                    <button 
                      className={styles.jumpButton}
                      onClick={() => jumpToHighlight(note.id)}
                      title="Jump to highlight"
                    >
                      🎯
                    </button>
                  )}
                  <button 
                    className={styles.deleteButton}
                    onClick={() => deleteNote(note.id)}
                    title="Delete note"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add Note Section - Now at Bottom */}
      <div className={styles.addNoteSection}>
        <textarea
          className={styles.noteInput}
          placeholder="Add a note for this page..."
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          rows={3}
        />
        <button 
          className={styles.addButton}
          onClick={addNote}
          disabled={!newNote.trim()}
        >
          Add Note
        </button>
      </div>
    </div>
  );
}