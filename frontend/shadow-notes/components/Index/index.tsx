import { useEffect, useState } from "react"

import { getNote } from '../../helpers/get-note';
import { sendNotes } from "~helpers/send-note";
import styles from "../../styles/ShadowNotes.module.css"
import Footer from "../Footer/index"
import Header from "../Header/index"
import Dihh from "../dihh.js"
import SemanticSearch from "../SemanticSearch"
import {type Note} from "../../utils/notesInterface"
import { send } from "process";

export default function Index() {
  const [currentSite, setCurrentSite] = useState("")
  const [privateNotes, setPrivateNotes] = useState<Note[]>([])
  const [publicNotes, setPublicNotes] = useState<Note[]>([])
  const [showPublicNotes, setShowPublicNotes] = useState(true)
  const [showPrivateNotes, setShowPrivateNotes] = useState(true)
  const [editingNote, setEditingNote] = useState<string | null>(null)
  const [editText, setEditText] = useState("")
  const [mongoAvailable, setMongoAvailable] = useState(false)
  const [activeTab, setActiveTab] = useState<'notes' | 'search'>('notes')

  useEffect(() => {
    // Check MongoDB availability
    checkMongoAvailability()
    
    // Get current tab info and load notes
    if (typeof chrome !== "undefined" && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          const url = new URL(tabs[0].url!)
          setCurrentSite(url.hostname)
          loadNotesForSite(url.hostname + url.pathname)
        }
      })
    }

    // Listen for highlight saved messages to refresh the list
    const messageListener = (message: any, sender: any, sendResponse: any) => {
      if (message.type === "SN_HIGHLIGHT_SAVED") {
        console.log("Highlight saved, refreshing notes")
        // Reload notes after a short delay
        setTimeout(() => {
          if (typeof chrome !== "undefined" && chrome.tabs) {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
              if (tabs[0]) {
                const url = new URL(tabs[0].url!)
                loadNotesForSite(url.hostname + url.pathname)
              }
            })
          }
        }, 500)
      }
    }

    if (typeof chrome !== "undefined" && chrome.runtime) {
      chrome.runtime.onMessage.addListener(messageListener)

      // Cleanup listener on unmount
      return () => {
        chrome.runtime.onMessage.removeListener(messageListener)
      }
    }
  }, [])

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
          const url = new URL(tabs[0].url!)
          const urlKey = url.hostname + url.pathname
          // Using a placeholder URL for testing
          const testUrl = urlKey; 
          // userId is optional, passing null for now
          const fetchedNotes = await getNote(testUrl);
          if (fetchedNotes) {
            const mappedNotes = fetchedNotes.map(note => {
              // The backend sends userNote as 'text' and highlighted text as 'highlightedText'.
              // The frontend expects 'text' to be the highlighted text and 'userNote' to be the user's note.
              // So we need to swap them.
              return {
                ...note,
                id: note._id,
                text: note.highlightedText || "", // Safely fallback to empty string
                userNote: note.text,
                hasUserNote: !!note.text
              };
            });
            setPublicNotes(mappedNotes);
          } else {
            setPublicNotes([]);
          }
        });
      } catch (err) {
        console.log(err.message);
      } finally {
        // Remove the (false); as it doesn't make sense here
      }
    };
    if(publicNotes.length<=0){
      fetchNotes()
      setTimeout(() => {
      }, 1000)
    };
  }, [publicNotes])


  const checkMongoAvailability = async () => {
    try {
      const response = await fetch('https://your-mongodb-api.herokuapp.com/api/health')
      setMongoAvailable(response.ok)
    } catch (error) {
      setMongoAvailable(false)
    }
  }

  const updatePublic = async () => {
    try {
      console.log("sending public notes to back");
      const notesToSend: Note[] = publicNotes.map((note: any) => {
        const noteForBackend: Note = {
          url: note.urlKey || note.url,
          text: note.userNote,
          createdAt: note.createdAt,
          isPublic: true,
          highlightedText: note.text
        };

        if (note.highlightedText) {
          noteForBackend.highlightedText = note.highlightedText;
        } else {
          noteForBackend.highlightedText = note.text;
        }

        if (note.userNote) noteForBackend.userNote = note.userNote;
        if (note.hasUserNote) noteForBackend.hasUserNote = note.hasUserNote;
        if (note._id) noteForBackend._id = note._id;
        if (note.updatedAt) noteForBackend.updatedAt = note.updatedAt;
        
        return noteForBackend;
      });
      
      console.log(notesToSend.length);
      if (notesToSend.length > 0) {
        console.log(JSON.stringify(notesToSend[0]));
      }

      sendNotes(notesToSend);
    }
    catch(error)
    {
      console.log(error);
    }
  }

  const loadNotesForSite = async (urlKey: string) => {
    console.log("Loading notes for:", urlKey)
    
    // Load private notes from local storage
    if (typeof chrome !== "undefined" && chrome.storage) {
      const { snNotes = {} } = await chrome.storage.local.get(["snNotes"])
      const siteNotes = snNotes[urlKey] || []
      console.log("Found private notes:", siteNotes.length)
      setPrivateNotes(siteNotes)
    }

    // Load public notes from MongoDB
    try {
      const response = await fetch(`https://your-mongodb-api.herokuapp.com/api/notes?url=${encodeURIComponent(urlKey)}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        const publicNotesData = Array.isArray(data) ? data : data.notes || []
        console.log("Found public notes:", publicNotesData.length)
        const mappedNotes = publicNotesData.map(note => {
          return {
            ...note,
            id: note._id,
            text: note.highlightedText || "",
            userNote: note.text,
            hasUserNote: !!note.text
          };
        });
        setPublicNotes(mappedNotes)
        setMongoAvailable(true)
      } else {
        setPublicNotes([])
        setMongoAvailable(false)
      }
    } catch (error) {
      console.error("Failed to load public notes:", error)
      setPublicNotes([])
      setMongoAvailable(false)
    }
  }

  const updateNoteText = async (noteId: string, newText: string, isPublic: boolean) => {
    if (isPublic) {
      // Update public note
      try {
        const response = await fetch(`https://your-mongodb-api.herokuapp.com/api/notes/${noteId}`, {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            userNote: newText,
            hasUserNote: !!newText.trim(),
            updatedAt: new Date().toISOString()
          })
        })
        
        if (response.ok) {
          const updatedPublicNotes = publicNotes.map(note => 
            (note.id === noteId || note._id === noteId)
              ? { ...note, userNote: newText, hasUserNote: !!newText.trim() }
              : note
          )
          setPublicNotes(updatedPublicNotes)
        }
      } catch (error) {
        console.error("Failed to update public note:", error)
      }
    } else {
      // Update private note
      const updatedPrivateNotes = privateNotes.map(note => 
        note.id === noteId 
          ? { ...note, userNote: newText, hasUserNote: !!newText.trim() }
          : note
      )
      
      setPrivateNotes(updatedPrivateNotes)
      
      // Save to local storage
      if (typeof chrome !== "undefined" && chrome.storage && chrome.tabs) {
        chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
          if (tabs[0]) {
            const url = new URL(tabs[0].url!)
            const urlKey = url.hostname + url.pathname
            const { snNotes = {} } = await chrome.storage.local.get(["snNotes"])
            snNotes[urlKey] = updatedPrivateNotes
            await chrome.storage.local.set({ snNotes })
          }
        })
      }
    }
  }

  const deleteNote = async (noteId: string, isPublic: boolean) => {
    if (isPublic) {
      // Delete public note
      try {
        const response = await fetch(`https://your-mongodb-api.herokuapp.com/api/notes/${noteId}`, {
          method: 'DELETE',
          headers: {
            'Accept': 'application/json'
          }
        })
        
        if (response.ok) {
          const updatedPublicNotes = publicNotes.filter(note => note.id !== noteId && note._id !== noteId)
          setPublicNotes(updatedPublicNotes)
        }
      } catch (error) {
        console.error("Failed to delete public note:", error)
        return
      }
    } else {
      // Delete private note
      const updatedPrivateNotes = privateNotes.filter(note => note.id !== noteId)
      setPrivateNotes(updatedPrivateNotes)

      // Update local storage
      if (typeof chrome !== "undefined" && chrome.storage && chrome.tabs) {
        chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
          if (tabs[0]) {
            const url = new URL(tabs[0].url!)
            const urlKey = url.hostname + url.pathname
            const { snNotes = {} } = await chrome.storage.local.get(["snNotes"])
            snNotes[urlKey] = updatedPrivateNotes
            await chrome.storage.local.set({ snNotes })
          }
        })
      }
    }

    // Tell content script to remove highlight
    if (typeof chrome !== "undefined" && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id!, { 
            type: "SN_REMOVE_HIGHLIGHT", 
            id: noteId 
          })
        }
      })
    }
  }

  const jumpToHighlight = (noteId: string) => {
    if (typeof chrome !== "undefined" && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id!, {
            type: "SN_SCROLL_TO",
            id: noteId
          })
        }
      })
    }
  }

  const startEditing = (note: Note) => {
    setEditingNote(note.id || note._id!)
    setEditText(note.userNote || "")
  }

  const saveEdit = (isPublic: boolean) => {
    if (editingNote) {
      updateNoteText(editingNote, editText, isPublic)
      setEditingNote(null)
      setEditText("")
    }
  }

  const cancelEdit = () => {
    setEditingNote(null)
    setEditText("")
  }

  const makeNotePublic = async (noteToMakePublic: Note) => {
    // Move the note from the private list to the public list locally
    const updatedPrivateNotes = privateNotes.filter(note => note.id !== noteToMakePublic.id);
    setPrivateNotes(updatedPrivateNotes);

    const newPublicNote = { ...noteToMakePublic, isPublic: true };
    setPublicNotes(prevPublicNotes => [...prevPublicNotes, newPublicNote]);

    // Update local storage to remove the note from the private collection
    if (typeof chrome !== "undefined" && chrome.storage && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        if (tabs[0] && tabs[0].url) {
          const url = new URL(tabs[0].url);
          const urlKey = url.hostname + url.pathname;
          const { snNotes = {} } = await chrome.storage.local.get(["snNotes"]);
          snNotes[urlKey] = updatedPrivateNotes;
          await chrome.storage.local.set({ snNotes });
        }
      });
    }
  };

  const saveCurrentSelection = (isPublic: boolean) => {
    if (typeof chrome !== "undefined" && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id!, { 
            type: "SN_SAVE_FROM_CONTEXT",
            isPublic: isPublic
          })
        }
      })
    }
  }

  // Filter and combine notes based on toggle states
  const displayedNotes = [
    ...(showPrivateNotes ? privateNotes.map(note => ({...note, isPublic: false})) : []),
    ...(showPublicNotes ? publicNotes.map(note => ({...note, isPublic: true})) : [])
  ].sort((a, b) => {
    const aTime = new Date(a.createdAt).getTime()
    const bTime = new Date(b.createdAt).getTime()
    return bTime - aTime
  })

  return (
    <div className={styles.container}>
      {/* Tab Navigation */}
      <div className={styles.tabNavigation}>
        <button 
          className={`${styles.tabButton} ${activeTab === "notes" ? styles.active : ""}`}
          onClick={() => setActiveTab("notes")}>
          📝 My Notes
        </button>
        <button 
          className={`${styles.tabButton} ${activeTab === "search" ? styles.active : ""}`}
          onClick={() => setActiveTab("search")}>
          🔍 Discover
        </button>
      </div>
      <Header currentSite={currentSite} activeTab={activeTab} />

      {activeTab === "notes" ? (
        <>
          {/* Toggle Controls */}
          <div className={styles.toggleControls}>
            <label className={styles.toggleLabel}>
              <input
                type="checkbox"
                checked={showPrivateNotes}
                onChange={(e) => setShowPrivateNotes(e.target.checked)}
              />
              <span className={styles.toggleText}>
                🔒 Private ({privateNotes.length})
              </span>
            </label>
            <label className={styles.toggleLabel}>
              <input
                type="checkbox"
                checked={showPublicNotes}
                onChange={(e) => setShowPublicNotes(e.target.checked)}
              />
              <span className={styles.toggleText}>🌐 Public ({publicNotes.length})</span>
            </label>
          </div>
          
          {!mongoAvailable && (
            <div className={styles.mongoWarning}>
              ⚠️ Public notes unavailable - MongoDB API not connected
            </div>
          )}

          {/* Notes List */}
          <div className={styles.notesSection}>
            <div className={styles.sectionHeader}>
              <h3>Notes ({displayedNotes.length})</h3>
            </div>

            <div className={styles.notesList}>
              {displayedNotes.length === 0 ? (
                <div className={styles.emptyState}>
                  <p>No highlighted notes yet</p>
                  <p className={styles.hint}>
                    • Select text on the page and right-click
                    <br />
                    • Choose "Private" or "Public" Shadow Note
                    <br />• Add your notes and jump back anytime!
                  </p>
                </div>
              ) : (
                displayedNotes.map((note) => (
                  <div key={note.id || note._id} className={`${styles.noteItem} ${note.isPublic ? styles.publicNote : styles.privateNote}`}>
                    {/* Note visibility indicator */}
                    <div className={styles.noteVisibility}>
                      {note.isPublic ? (
                        <span className={styles.publicBadge}>🌐 Public</span>
                      ) : (
                        <span className={styles.privateBadge}>🔒 Private</span>
                      )}
                    </div>
                    
                    <div className={styles.noteContent}>
                      {/* Highlighted Text */}
                      <div className={styles.highlightedText}>
                        <span className={styles.highlightIcon}>✨</span>
                        <span className={styles.highlightQuote}>
                          "
                          {note.text.length > 80
                            ? note.text.substring(0, 80) + "..."
                            : note.text}
                          "
                        </span>
                      </div>

                      {/* User Note */}
                      <div className={styles.userNoteSection}>
                        {editingNote === (note.id || note._id) ? (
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
                                onClick={() => saveEdit(note.isPublic!)}>
                                Save
                              </button>
                              <button
                                className={styles.cancelButton}
                                onClick={cancelEdit}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            className={styles.noteDisplay}
                            onClick={() => startEditing(note)}>
                            {note.hasUserNote ? (
                              <div className={styles.userNote}>
                                <span className={styles.noteIcon}>📝</span>
                                <span className={styles.noteText}>
                                  {note.userNote}
                                </span>
                              </div>
                            ) : (
                              <div className={styles.userNote}>
                                <span className={styles.noteIcon}>✨</span>
                                <span className={styles.noteText}>
                                  {note.text}
                                </span>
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
                        onClick={() => jumpToHighlight(note.id || note._id!)}
                        title="Jump to highlight on page">
                        🎯
                      </button>
                      <button
                        className={styles.editButton}
                        onClick={() => startEditing(note)}
                        title="Edit note">
                        ✏️
                      </button>
                      {!note.isPublic && (
                        <button
                          className={styles.editButton}
                          onClick={() => makeNotePublic(note)}
                          title="Make this note public">
                          🌐
                        </button>
                      )}
                      <button
                        className={styles.deleteButton}
                        onClick={() =>
                          deleteNote(note.id || note._id!, note.isPublic!)
                        }
                        title="Delete highlight and note">
                        🗑️
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Save Options */}
          <div className={styles.saveOptions}>
            <button 
              className={styles.savePrivateButton}
              onClick={() => saveCurrentSelection(false)}
              title="Save selected text as private note">
              🔒 Save Private Note
            </button>
            <button 
              className={styles.savePublicButton}
              onClick={updatePublic}
              title="Sends the users public notes to the api which connects to the database">
              🌐 Sync Public Notes
            </button>
          </div>

          <Footer />
        </>
      ) : (
        /* Semantic Search Tab */
        <SemanticSearch />
      )}
    </div>
  )
}