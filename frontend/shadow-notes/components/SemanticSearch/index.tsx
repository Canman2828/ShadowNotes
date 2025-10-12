import { useState, useEffect } from 'react';

interface SemanticSearchProps {}

interface SearchResult {
  id: string;
  _id?: string;
  text: string;
  userNote?: string;
  url: string;
  createdAt: string;
  relevanceScore?: number;
  tags?: string[];
}

export default function SemanticSearch({}: SemanticSearchProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [selectedFilters, setSelectedFilters] = useState({
    timeRange: 'all', // all, week, month, year
    domains: [] as string[], // specific websites
    minRelevance: 0.5 // semantic similarity threshold
  });
  const [suggestedQueries, setSuggestedQueries] = useState<string[]>([]);

  useEffect(() => {
    // Load search history from storage
    loadSearchHistory();
    // Generate suggested queries based on user's notes
    generateSuggestedQueries();
  }, []);

  const loadSearchHistory = async () => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      const { searchHistory = [] } = await chrome.storage.local.get(['searchHistory']);
      setSearchHistory(searchHistory.slice(0, 10)); // Keep last 10 searches
    }
  };

  const saveSearchToHistory = async (query: string) => {
    if (!query.trim()) return;
    
    const newHistory = [query, ...searchHistory.filter(q => q !== query)].slice(0, 10);
    setSearchHistory(newHistory);
    
    if (typeof chrome !== 'undefined' && chrome.storage) {
      await chrome.storage.local.set({ searchHistory: newHistory });
    }
  };

  const generateSuggestedQueries = async () => {
    // Get user's private notes to suggest related searches
    if (typeof chrome !== 'undefined' && chrome.storage) {
      const { snNotes = {} } = await chrome.storage.local.get(['snNotes']);
      const allNotes = Object.values(snNotes).flat() as any[];
      
      // Extract keywords from user's notes for suggestions
      const keywords = extractKeywords(allNotes);
      setSuggestedQueries(keywords.slice(0, 6));
    }
  };

  const extractKeywords = (notes: any[]) => {
    const commonWords = new Set(['the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those']);
    
    const wordCount: { [key: string]: number } = {};
    notes.forEach(note => {
      const text = (note.text + ' ' + (note.userNote || '')).toLowerCase();
      const words = text.match(/\b\w{3,}\b/g) || [];
      
      words.forEach(word => {
        if (!commonWords.has(word)) {
          wordCount[word] = (wordCount[word] || 0) + 1;
        }
      });
    });

    return Object.entries(wordCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 20)
      .map(([word]) => word);
  };

  const performSemanticSearch = async (query: string) => {
    if (!query.trim()) return;

    setIsSearching(true);
    saveSearchToHistory(query);

    try {
      // Call your MongoDB API with semantic search
      const response = await fetch('https://your-mongodb-api.herokuapp.com/api/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          query: query,
          filters: selectedFilters,
          limit: 50,
          semanticSearch: true
        })
      });

      if (response.ok) {
        const results = await response.json();
        setSearchResults(results.notes || []);
      } else {
        // Fallback to simple text search if semantic search fails
        await performSimpleSearch(query);
      }
    } catch (error) {
      console.error('Semantic search failed, falling back to simple search:', error);
      await performSimpleSearch(query);
    } finally {
      setIsSearching(false);
    }
  };

  const performSimpleSearch = async (query: string) => {
    try {
      const response = await fetch(`https://your-mongodb-api.herokuapp.com/api/notes/search?q=${encodeURIComponent(query)}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      });

      if (response.ok) {
        const results = await response.json();
        setSearchResults(results.notes || []);
      } else {
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Search failed:', error);
      setSearchResults([]);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    performSemanticSearch(searchQuery);
  };

  const handleSuggestedQuery = (query: string) => {
    setSearchQuery(query);
    performSemanticSearch(query);
  };

  const handleFilterChange = (filterType: string, value: any) => {
    const newFilters = { ...selectedFilters };
    
    if (filterType === 'domains') {
      if (newFilters.domains.includes(value)) {
        newFilters.domains = newFilters.domains.filter(d => d !== value);
      } else {
        newFilters.domains.push(value);
      }
    } else {
      (newFilters as any)[filterType] = value;
    }
    
    setSelectedFilters(newFilters);
    
    // Re-search with new filters if we have a query
    if (searchQuery.trim()) {
      performSemanticSearch(searchQuery);
    }
  };

  const jumpToNote = async (note: SearchResult) => {
    // Open the URL and try to highlight the note
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const currentTab = tabs[0];
      
      if (currentTab.url?.includes(note.url)) {
        // Same page, just scroll to highlight
        chrome.tabs.sendMessage(currentTab.id!, {
          type: 'SN_HIGHLIGHT_AND_SCROLL',
          text: note.text,
          noteId: note.id || note._id
        });
      } else {
        // Different page, open new tab
        chrome.tabs.create({ 
          url: `https://${note.url}`,
          active: true
        });
      }
    }
  };

  const getTopDomains = () => {
    const domainCount: { [key: string]: number } = {};
    searchResults.forEach(note => {
      const domain = note.url.split('/')[0];
      domainCount[domain] = (domainCount[domain] || 0) + 1;
    });
    
    return Object.entries(domainCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([domain, count]) => ({ domain, count }));
  };

  return (
    <div style={{ width: '100%', maxHeight: '600px', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', background: '#ffffff', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Search Header */}
      <div style={{ padding: '16px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', textAlign: 'center' }}>
        <h2 style={{ margin: '0 0 4px 0', fontSize: '18px', fontWeight: 600 }}>🔍 Discover Public Notes</h2>
        <p style={{ margin: 0, fontSize: '13px', opacity: 0.9 }}>Find insights from other users' highlights</p>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearch} style={{ padding: '16px', borderBottom: '1px solid #eee' }}>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for topics, concepts, or keywords..."
            style={{ flex: 1, padding: '12px 16px', border: '2px solid #e9ecef', borderRadius: '25px', fontSize: '14px', outline: 'none', transition: 'all 0.2s ease' }}
            disabled={isSearching}
          />
          <button 
            type="submit" 
            style={{ padding: '12px 16px', background: '#667eea', color: 'white', border: 'none', borderRadius: '25px', fontSize: '14px', cursor: 'pointer', transition: 'all 0.2s ease', minWidth: '50px' }}
            disabled={isSearching || !searchQuery.trim()}
          >
            {isSearching ? '🔄' : '🔍'}
          </button>
        </div>
      </form>

      {/* Suggested Queries */}
      {suggestedQueries.length > 0 && !searchQuery && (
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #f1f3f4' }}>
          <h4 style={{ margin: '0 0 8px 0', fontSize: '12px', fontWeight: 600, color: '#495057' }}>💡 Suggested searches based on your notes:</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {suggestedQueries.map((query, index) => (
              <button
                key={index}
                onClick={() => handleSuggestedQuery(query)}
                style={{ padding: '4px 12px', background: '#e3f2fd', color: '#1565c0', border: 'none', borderRadius: '15px', fontSize: '11px', cursor: 'pointer', transition: 'all 0.2s ease' }}
              >
                {query}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search History */}
      {searchHistory.length > 0 && !searchQuery && (
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #f1f3f4' }}>
          <h4 style={{ margin: '0 0 8px 0', fontSize: '12px', fontWeight: 600, color: '#495057' }}>📚 Recent searches:</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {searchHistory.map((query, index) => (
              <button
                key={index}
                onClick={() => handleSuggestedQuery(query)}
                style={{ padding: '4px 12px', background: '#f3e5f5', color: '#7b1fa2', border: 'none', borderRadius: '15px', fontSize: '11px', cursor: 'pointer', transition: 'all 0.2s ease' }}
              >
                {query}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search Results */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
        {isSearching && (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: '#6c757d' }}>
            <div style={{ width: '32px', height: '32px', border: '3px solid #f3f3f3', borderTop: '3px solid #667eea', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }}></div>
            <p>Searching through public notes...</p>
          </div>
        )}

        {!isSearching && searchResults.length > 0 && (
          <>
            <div style={{ marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '14px', color: '#495057' }}>Found {searchResults.length} relevant notes</h3>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {searchResults.map((note, index) => (
                <div key={note.id || note._id || index} style={{ background: 'white', border: '1px solid #e9ecef', borderRadius: '8px', padding: '12px', transition: 'all 0.2s ease', position: 'relative' }}>
                  {/* Relevance Score */}
                  {note.relevanceScore && (
                    <div style={{ position: 'absolute', top: '8px', right: '8px', background: '#28a745', color: 'white', padding: '2px 6px', borderRadius: '10px', fontSize: '9px', fontWeight: 500 }}>
                      {Math.round(note.relevanceScore * 100)}% match
                    </div>
                  )}
                  
                  {/* Note Content */}
                  <div style={{ marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
                      <span style={{ fontSize: '12px', marginTop: '2px', opacity: 0.7 }}>✨</span>
                      <span style={{ fontSize: '13px', lineHeight: 1.4, color: '#495057', fontStyle: 'italic' }}>
                        "{note.text.length > 120 ? note.text.substring(0, 120) + '...' : note.text}"
                      </span>
                    </div>
                    
                    {note.userNote && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', padding: '6px 8px', background: '#f8f9fa', borderRadius: '4px', marginTop: '6px' }}>
                        <span style={{ fontSize: '12px', marginTop: '1px', opacity: 0.7 }}>💭</span>
                        <span style={{ fontSize: '12px', lineHeight: 1.3, color: '#212529' }}>{note.userNote}</span>
                      </div>
                    )}
                  </div>
                  
                  {/* Note Metadata */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '8px', fontSize: '10px', color: '#6c757d' }}>
                    <span style={{ fontWeight: 500 }}>🌐 {note.url}</span>
                    <span style={{ opacity: 0.8 }}>
                      📅 {new Date(note.createdAt).toLocaleDateString()}
                    </span>
                    {note.tags && (
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {note.tags.slice(0, 3).map((tag, i) => (
                          <span key={i} style={{ background: '#e3f2fd', color: '#1565c0', padding: '1px 4px', borderRadius: '8px', fontSize: '9px' }}>#{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button 
                      onClick={() => jumpToNote(note)}
                      style={{ padding: '6px 10px', border: 'none', borderRadius: '4px', fontSize: '10px', fontWeight: 500, cursor: 'pointer', transition: 'all 0.2s ease', background: '#667eea', color: 'white' }}
                      title="Open page and jump to highlight"
                    >
                      🎯 View on Page
                    </button>
                    <button 
                      onClick={() => handleSuggestedQuery(note.text.split(' ').slice(0, 3).join(' '))}
                      style={{ padding: '6px 10px', border: '1px solid #dee2e6', borderRadius: '4px', fontSize: '10px', fontWeight: 500, cursor: 'pointer', transition: 'all 0.2s ease', background: '#f8f9fa', color: '#495057' }}
                      title="Find similar notes"
                    >
                      🔗 Find Similar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!isSearching && searchQuery && searchResults.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: '#6c757d' }}>
            <p style={{ margin: '0 0 8px 0', fontSize: '14px' }}>🔍 No public notes found for "{searchQuery}"</p>
            <p style={{ margin: 0, fontSize: '12px', opacity: 0.8 }}>
              Try different keywords or check if the MongoDB API is connected
            </p>
          </div>
        )}
      </div>
    </div>
  );
}