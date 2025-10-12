import { useEffect, useState } from "react"

import styles from "../../styles/SemanticSearch.module.css"

interface SemanticSearchProps {}

interface SearchResult {
  id: string
  _id?: string
  text: string
  userNote?: string
  url: string
  createdAt: string
  relevanceScore?: number
  tags?: string[]
}

export default function SemanticSearch({}: SemanticSearchProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchHistory, setSearchHistory] = useState<string[]>([])
  const [selectedFilters, setSelectedFilters] = useState({
    timeRange: "all", // all, week, month, year
    domains: [] as string[], // specific websites
    minRelevance: 0.5 // semantic similarity threshold
  })
  const [suggestedQueries, setSuggestedQueries] = useState<string[]>([])

  useEffect(() => {
    // Load search history from storage
    loadSearchHistory()
    // Generate suggested queries based on user's notes
    generateSuggestedQueries()
  }, [])

  const loadSearchHistory = async () => {
    if (typeof chrome !== "undefined" && chrome.storage) {
      const { searchHistory = [] } = await chrome.storage.local.get([
        "searchHistory"
      ])
      setSearchHistory(searchHistory.slice(0, 10)) // Keep last 10 searches
    }
  }

  const saveSearchToHistory = async (query: string) => {
    if (!query.trim()) return

    const newHistory = [
      query,
      ...searchHistory.filter((q) => q !== query)
    ].slice(0, 10)
    setSearchHistory(newHistory)

    if (typeof chrome !== "undefined" && chrome.storage) {
      await chrome.storage.local.set({ searchHistory: newHistory })
    }
  }

  const generateSuggestedQueries = async () => {
    // Get user's private notes to suggest related searches
    if (typeof chrome !== "undefined" && chrome.storage) {
      const { snNotes = {} } = await chrome.storage.local.get(["snNotes"])
      const allNotes = Object.values(snNotes).flat() as any[]

      // Extract keywords from user's notes for suggestions
      const keywords = extractKeywords(allNotes)
      setSuggestedQueries(keywords.slice(0, 6))
    }
  }

  const extractKeywords = (notes: any[]) => {
    const commonWords = new Set(['the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those']);

    const wordCount: { [key: string]: number } = {}

    notes.forEach((note) => {
      const text = (note.text + " " + (note.userNote || "")).toLowerCase()
      const words = text.match(/\b\w{3,}\b/g) || []

      words.forEach((word) => {
        if (!commonWords.has(word)) {
          wordCount[word] = (wordCount[word] || 0) + 1
        }
      })
    })

    return Object.entries(wordCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20)
      .map(([word]) => word)
  }

  const performSemanticSearch = async (query: string) => {
    if (!query.trim()) return

    setIsSearching(true)
    saveSearchToHistory(query)

    try {
      // Call your MongoDB API with semantic search
      const response = await fetch(
        "https://your-mongodb-api.herokuapp.com/api/search",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify({
            query: query,
            filters: selectedFilters,
            limit: 50,
            semanticSearch: true
          })
        }
      )

      if (response.ok) {
        const results = await response.json()
        setSearchResults(results.notes || [])
      } else {
        // Fallback to simple text search if semantic search fails
        await performSimpleSearch(query)
      }
    } catch (error) {
      console.error(
        "Semantic search failed, falling back to simple search:",
        error
      )
      await performSimpleSearch(query)
    } finally {
      setIsSearching(false)
    }
  }

  const performSimpleSearch = async (query: string) => {
    try {
      const response = await fetch(
        `https://your-mongodb-api.herokuapp.com/api/notes/search?q=${encodeURIComponent(query)}`,
        {
          method: "GET",
          headers: {
            Accept: "application/json"
          }
        }
      )

      if (response.ok) {
        const results = await response.json()
        setSearchResults(results.notes || [])
      } else {
        setSearchResults([])
      }
    } catch (error) {
      console.error("Search failed:", error)
      setSearchResults([])
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    performSemanticSearch(searchQuery)
  }

  const handleSuggestedQuery = (query: string) => {
    setSearchQuery(query)
    performSemanticSearch(query)
  }

  const handleFilterChange = (filterType: string, value: any) => {
    const newFilters = { ...selectedFilters }

    if (filterType === "domains") {
      if (newFilters.domains.includes(value)) {
        newFilters.domains = newFilters.domains.filter((d) => d !== value)
      } else {
        newFilters.domains.push(value)
      }
    } else {
      ;(newFilters as any)[filterType] = value
    }

    setSelectedFilters(newFilters)

    // Re-search with new filters if we have a query
    if (searchQuery.trim()) {
      performSemanticSearch(searchQuery)
    }
  }

  const jumpToNote = async (note: SearchResult) => {
    // Open the URL and try to highlight the note
    if (typeof chrome !== "undefined" && chrome.tabs) {
      const tabs = await chrome.tabs.query({
        active: true,
        currentWindow: true
      })
      const currentTab = tabs[0]

      if (currentTab.url?.includes(note.url)) {
        // Same page, just scroll to highlight
        chrome.tabs.sendMessage(currentTab.id!, {
          type: "SN_HIGHLIGHT_AND_SCROLL",
          text: note.text,
          noteId: note.id || note._id
        })
      } else {
        // Different page, open new tab
        chrome.tabs.create({
          url: `https://${note.url}`,
          active: true
        })
      }
    }
  }

  const getTopDomains = () => {
    const domainCount: { [key: string]: number } = {}

    searchResults.forEach((note) => {
      const domain = note.url.split("/")[0]
      domainCount[domain] = (domainCount[domain] || 0) + 1
    })

    return Object.entries(domainCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([domain, count]) => ({ domain, count }))
  }

  return (
    <div className={styles.container}>
      {/* Search Header */}
      <div className={styles.header}>
        <h2 className={styles.title}>Discover Public Notes</h2>
        <p className={styles.subtitle}>
          Find insights from other users' highlights
        </p>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearch} className={styles.searchForm}>
        <div className={styles.searchContainer}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for topics, concepts, or keywords..."
            className={styles.searchInput}
            disabled={isSearching}
          />
          <button
            type="submit"
            className={styles.searchButton}
            disabled={isSearching || !searchQuery.trim()}>
            {isSearching ? "🔍" : "🔍"}
          </button>
        </div>
      </form>

      {/* Suggested Queries */}
      {suggestedQueries.length > 0 && !searchQuery && (
        <div className={styles.suggestionsSection}>
          <h4 className={styles.sectionTitle}>
            Suggested searches based on your notes:
          </h4>
          <div className={styles.suggestionsList}>
            {suggestedQueries.map((query, index) => (
              <button
                key={index}
                onClick={() => handleSuggestedQuery(query)}
                className={styles.suggestionButton}>
                {query}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search History */}
      {searchHistory.length > 0 && !searchQuery && (
        <div className={styles.suggestionsSection}>
          <h4 className={styles.sectionTitle}>Recent searches:</h4>
          <div className={styles.suggestionsList}>
            {searchHistory.map((query, index) => (
              <button
                key={index}
                onClick={() => handleSuggestedQuery(query)}
                className={styles.historyButton}>
                {query}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search Results */}
      <div className={styles.resultsContainer}>
        {isSearching && (
          <div className={styles.loadingContainer}>
            <div className={styles.loadingSpinner}></div>
            <p className={styles.loadingText}>
              Searching through public notes...
            </p>
          </div>
        )}

        {!isSearching && searchResults.length > 0 && (
          <>
            <div className={styles.resultsHeader}>
              <h3 className={styles.resultsCount}>
                Found {searchResults.length} relevant notes
              </h3>
            </div>
            <div className={styles.resultsList}>
              {searchResults.map((note, index) => (
                <div
                  key={note.id || note._id || index}
                  className={styles.resultItem}>
                  {/* Relevance Score */}
                  {note.relevanceScore && (
                    <div className={styles.relevanceScore}>
                      {Math.round(note.relevanceScore * 100)}% match
                    </div>
                  )}

                  {/* Note Content */}
                  <div className={styles.noteContent}>
                    <div className={styles.highlightedText}>
                      <span className={styles.highlightIcon}>💡</span>
                      <span className={styles.highlightQuote}>
                        "
                        {note.text.length > 120
                          ? note.text.substring(0, 120) + "..."
                          : note.text}
                        "
                      </span>
                    </div>
                    {note.userNote && (
                      <div className={styles.userNote}>
                        <span className={styles.noteIcon}>📝</span>
                        <span className={styles.noteText}>{note.userNote}</span>
                      </div>
                    )}
                  </div>

                  {/* Note Metadata */}
                  <div className={styles.noteMetadata}>
                    <span className={styles.noteUrl}>{note.url}</span>
                    <span className={styles.noteDate}>
                      {new Date(note.createdAt).toLocaleDateString()}
                    </span>
                    {note.tags && (
                      <div className={styles.tagsList}>
                        {note.tags.slice(0, 3).map((tag, i) => (
                          <span key={i} className={styles.tag}>
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className={styles.actionButtons}>
                    <button
                      onClick={() => jumpToNote(note)}
                      className={styles.viewButton}
                      title="Open page and jump to highlight">
                      View on Page
                    </button>
                    <button
                      onClick={() =>
                        handleSuggestedQuery(
                          note.text.split(" ").slice(0, 3).join(" ")
                        )
                      }
                      className={styles.similarButton}
                      title="Find similar notes">
                      Find Similar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!isSearching && searchQuery && searchResults.length === 0 && (
          <div className={styles.emptyState}>
            <p className={styles.emptyTitle}>
              No public notes found for "{searchQuery}"
            </p>
            <p className={styles.emptySubtitle}>
              Try different keywords or check if the MongoDB API is connected
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
