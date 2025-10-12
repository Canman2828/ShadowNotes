import {
  SignedIn,
  SignedOut,
  SignInButton,
  UserButton
} from "@clerk/chrome-extension"

import styles from "../../styles/ShadowNotes.module.css"

export default function Header({ currentSite }) {
  return (
    <div className={styles.header}>
      <SignedOut>
        <SignInButton mode="modal">
          <button
            className={styles.signIn}>
            Sign In
          </button>
        </SignInButton>
      </SignedOut>
      <SignedIn>
        <UserButton />
      </SignedIn>
      <h1 className={styles.title}>Shadow Notes</h1>
      <div className={styles.siteInfo}>
        <span className={styles.siteIcon}>🌐</span>
        <span className={styles.siteName}>{currentSite || "Loading..."}</span>
      </div>
    </div>
  )
}
