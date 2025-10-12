import { useState } from "react"
import Index from "./components/Index/index"

function IndexPopup() {
  const [data, setData] = useState("")

  return (
      <div style={{
        width: "500px",
    height: "700px"
      }}>
        <Index/>
      </div>
  )
}

export default IndexPopup
