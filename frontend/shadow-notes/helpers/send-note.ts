import type { ObjectId } from "~node_modules/mongodb/mongodb"

export async function sendNote(
  url: string,
  note: string,
  highlightedText: string,
  id?: ObjectId
): Promise<boolean> {
  try {
    const response = await fetch("/api/notes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        url: url,
        text: note,
        isPublic: true,
        highlightedText: highlightedText,
        id: id
      })
    })

    if (!response.ok) {
      throw new Error(`Failed to send note: ${response.statusText}`)
    }

    return true
  } catch (error) {
    console.error("Error sending note:", error)
    return false
  }
}
