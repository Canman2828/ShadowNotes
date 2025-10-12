import { ClerkProvider } from "@clerk/chrome-extension"
import { useState } from "react"

import Index from "./components/Index/index"

const PUBLISHABLE_KEY = "pk_test_Y2F1c2FsLWNoaXBtdW5rLTc3LmNsZXJrLmFjY291bnRzLmRldiQ"

function IndexPopup() {
  const [data, setData] = useState("")

  return (
    <ClerkProvider
    publishableKey={PUBLISHABLE_KEY}
    >
    <div
      style={{
        width: "500px",
        height: "700px"
      }}>
      <Index />
    </div>
    </ClerkProvider>
  )
}

export default IndexPopup
