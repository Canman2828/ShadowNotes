import {
  SignedIn,
  SignedOut,
  SignInButton,
  UserButton
} from "@clerk/chrome-extension"

import styles from "../../styles/ShadowNotes.module.css"

interface HeaderProps {
  currentSite: string
  activeTab: "notes" | "search"
}

export default function Header({ currentSite, activeTab }: HeaderProps) {
  return (
    <div className={styles.header}>
      <SignedOut>
        <SignInButton mode="modal">
          <button className={styles.signIn}>Sign In</button>
        </SignInButton>
      </SignedOut>
      <SignedIn>
        <UserButton />
      </SignedIn>
      {activeTab == "notes" ? (
        <>
          <h1 className={styles.title}> Shadow Notes</h1>
          <div className={styles.siteInfo}>
            <span className={styles.siteIcon}>🌐</span>
            <span className={styles.siteName}>
              {currentSite || "Loading..."}
            </span>
          </div>
        </>
      ) : (
        <>
          <h2 className={styles.title}>Discover Public Notes</h2>
          <p className={styles.subtitle}>
            Find insights from other users' highlights
          </p>
        </>
      )}
    </div>
  )
}
