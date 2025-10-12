import styles from "../../styles/ShadowNotes.module.css"

export default function Footer() {
  return (
    <div className={styles.instructionsSection}>
      <p className={styles.instructions}>
        💡 Select text on the page → Right-click → "Save selection to Shadow
        Note"
      </p>
    </div>
  )
}
