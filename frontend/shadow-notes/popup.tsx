import { ClerkProvider } from "@clerk/chrome-extension"
import dotenv from "dotenv"
import { useState } from "react"

// Load environment variables from .env file

import Index from "./components/Index/index"

dotenv.config()

const PUBLISHABLE_KEY = process.env.PLASMO_PUBLIC_CLERK_PUBLISHABLE_KEY // REQUIRED

function IndexPopup() {
  const [data, setData] = useState("")

  return (
    <div
      style={{
        width: "400px"
      }}>
      <Index />
    </div>
  )
}

export default IndexPopup
