export interface Note {
  _id?: string
  url: string
  text: string
  highlightedText?: string
  userNote?: string
  hasUserNote?: boolean
  createdAt: number | string
  updatedAt?: string
  isPublic?: boolean
}
