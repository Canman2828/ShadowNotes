import { useEffect, useMemo, useState } from "react"

import { getNote } from "../../helpers/get-note"
import { sendNotes } from "~helpers/send-note";
import styles from "../../styles/ShadowNotes.module.css"
import { type Note } from "../../utils/notesInterface"
import Footer from "../Footer"
import Header from "../Header"
import SemanticSearch from "../SemanticSearch"

export default function Index() {
  const [currentSite, setCurrentSite] = useState("")
  const [privateNotes, setPrivateNotes] = useState<Note[]>([])
  const [publicNotes, setPublicNotes] = useState<Note[]>([])
  const [showPublicNotes, setShowPublicNotes] = useState(true)
  const [showPrivateNotes, setShowPrivateNotes] = useState(true)
  const [editingNote, setEditingNote] = useState<string | null>(null)
  const [editText, setEditText] = useState("")
  const [mongoAvailable, setMongoAvailable] = useState(false)
  const [activeTab, setActiveTab] = useState<"notes" | "search">("notes")
  const [error, setError] = useState<string | null>(null)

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

  const checkMongoAvailability = async () => {
    try {
      const response = await fetch(
        "https://your-mongodb-api.herokuapp.com/api/health"
      )
      setMongoAvailable(response.ok)
    } catch (error) {
      setMongoAvailable(false)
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
    //Send public notes
    useEffect(()=>{
      const sendNotesToServer = async () => {
          try {
            const response = await sendNotes(publicNotes);
            if (response) {
              console.log("Successfully sent public notes to server:", response.length);
            }
          } catch (error) {
            console.error("Failed to send public notes:", error);
          }
        };
        sendNotesToServer();
      })

    // Load public notes from MongoDB
    useEffect(() => {
      const fetchNotes = async () => {
        try {
          const fetchedNotes = await getNote(currentSite)
          setPublicNotes(fetchedNotes)
          setMongoAvailable(true)
        } catch (err) {
          setError(err.message)
          setPublicNotes([])
          setMongoAvailable(false)
        }
      }

      fetchNotes()
    }, [currentSite])
  }

  const updateNoteText = async (
    noteId: string,
    newText: string,
    isPublic: boolean
  ) => {
    if (isPublic) {
      // Update public note
      try {
        useEffect(() => {
          const fetchNotes = async () => {
            try {
              // userId is optional, passing null for now
              const fetchedNotes = await getNote(currentSite)
              setPublicNotes(fetchedNotes)
            } catch (err) {
              setError(err.message)
            }
          }

          fetchNotes()
        }, [])

        if (response.ok) {
          const updatedPublicNotes = publicNotes.map(note => 
            (note._id === noteId)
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
        note._id === noteId 
          ? { ...note, userNote: newText, hasUserNote: !!newText.trim() }
          : note
      )

      setPrivateNotes(updatedPrivateNotes)

      // Save to local storage
      if (typeof chrome !== "undefined" && chrome.storage && chrome.tabs) {
        chrome.tabs.query(
          { active: true, currentWindow: true },
          async (tabs) => {
            if (tabs[0]) {
              const url = new URL(tabs[0].url!)
              const urlKey = url.hostname + url.pathname
              const { snNotes = {} } = await chrome.storage.local.get([
                "snNotes"
              ])
              snNotes[urlKey] = updatedPrivateNotes
              await chrome.storage.local.set({ snNotes })
            }
          }
        )
      }
    }
  }

  const deleteNote = async (noteId: string, isPublic: boolean) => {
    if (isPublic) {
      // Delete public note
      try {
        const response = await fetch(
          `https://your-mongodb-api.herokuapp.com/api/notes/${noteId}`,
          {
            method: "DELETE",
            headers: {
              Accept: "application/json"
            }
          }
        )

        if (response.ok) {
          const updatedPublicNotes = publicNotes.filter(note => note._id !== noteId)
          setPublicNotes(updatedPublicNotes)
        }
      } catch (error) {
        console.error("Failed to delete public note:", error)
        return
      }
    } else {
      // Delete private note
      const updatedPrivateNotes = privateNotes.filter(note => note._id !== noteId)
      setPrivateNotes(updatedPrivateNotes)

      // Update local storage
      if (typeof chrome !== "undefined" && chrome.storage && chrome.tabs) {
        chrome.tabs.query(
          { active: true, currentWindow: true },
          async (tabs) => {
            if (tabs[0]) {
              const url = new URL(tabs[0].url!)
              const urlKey = url.hostname + url.pathname
              const { snNotes = {} } = await chrome.storage.local.get([
                "snNotes"
              ])
              snNotes[urlKey] = updatedPrivateNotes
              await chrome.storage.local.set({ snNotes })
            }
          }
        )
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
    setEditingNote(note._id!)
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
  const displayedNotes = useMemo(() => {
    return [
      ...(showPrivateNotes
        ? privateNotes.map((note) => ({ ...note, isPublic: false }))
        : []),
      ...(showPublicNotes
        ? publicNotes.map((note) => ({ ...note, isPublic: true }))
        : [])
    ].sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime()
      const bTime = new Date(b.createdAt).getTime()
      return bTime - aTime
    })
  }, [showPrivateNotes, showPublicNotes, privateNotes, publicNotes])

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
              <span className={styles.toggleText}>
                🌐 Public ({publicNotes.length})
              </span>
            </label>
          </div>

          {!mongoAvailable && (
            <div className={styles.mongoWarning}>
              ⚠️ Public notes unavailable - MongoDB API not connected
            </div>
          )}
          {/* Error Display */}
          {error && (
            <div className={styles.errorMessage}>
              <span>Error: {error}</span>
              <button
                onClick={() => setError(null)}
                className={styles.closeError}>
                ×
              </button>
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
                  <div
                    key={note._id}
                    className={`${styles.noteItem} ${note.isPublic ? styles.publicNote : styles.privateNote}`}>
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
                        <span className={styles.highlightIcon}>✨✨</span>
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
                        {editingNote === note._id ? (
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
                                <span className={styles.noteIcon}>📝📝</span>
                                <span className={styles.noteText}>
                                  {note.userNote}
                                </span>
                              </div>
                            ) : (
                              <div className={styles.noNote}>
                                <span className={styles.addNotePrompt}>
                                  Click to add your note...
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
                        onClick={() => jumpToHighlight(note._id!)}
                        title="Jump to highlight on page">
                        🎯
                      </button>
                      <button
                        className={styles.editButton}
                        onClick={() => startEditing(note)}
                        title="Edit note">
                        ✏️
                      </button>
                      <button
                        className={styles.deleteButton}
                        onClick={() => deleteNote(note._id!, note.isPublic!)}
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
              onClick={() => saveCurrentSelection(true)}
              disabled={!mongoAvailable}
              title={
                mongoAvailable
                  ? "Save selected text as public note"
                  : "MongoDB API not available"
              }>
              🌐 Save Public Note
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
