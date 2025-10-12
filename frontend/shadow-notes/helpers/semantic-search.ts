interface Note {
  _id: string
  url: string
  text: string
  isPublic: boolean
  createdAt: string
  updatedAt: string
  highlightedText: string
}

export async function semanticSearch(text: string): Promise<Note[] | null> {
  try {
    const response = await fetch("localhost:3000/api/vector", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        text: text
      })
    })

    if (!response.ok) {
      throw new Error(`Failed to do semantic search: ${response.statusText}`)
    }

    const notes = response.json()
    return notes
  } catch (error) {
    console.error("Error doing semantic search:", error)
    return null
  }
}
