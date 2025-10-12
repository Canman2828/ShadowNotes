import styles from '../../styles/ShadowNotes.module.css';

export default function Header({currentSite}) {
  return (
    <div className={styles.header}>
      <h1 className={styles.title}>Shadow Notes</h1>
      <div className={styles.siteInfo}>
        <span className={styles.siteIcon}>🌐</span>
        <span className={styles.siteName}>{currentSite || "Loading..."}</span>
      </div>
    </div>
  )
}
