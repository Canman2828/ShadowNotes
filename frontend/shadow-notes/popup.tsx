import { useState } from "react"
import Index from "./components/Index/index"

function IndexPopup() {
  const [data, setData] = useState("")

  return (
      <div style={{
        width: "400px"
      }}>
        <Index/>
      </div>
  )
}

export default IndexPopup
