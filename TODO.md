# ShadowNotes Hackathon Plan (Next.js)

This is a focused plan to build a working MVP for ShadowNotes in 24 hours using Next.js for the backend.

## 1. Backend (Next.js + MongoDB)

-   [ ] **Project Setup**:
    -   [ ] Create a new Next.js project (`npx create-next-app@latest`).
    -   [ ] Install dependencies: `mongodb`.

-   [ ] **Database Connection**:
    -   [ ] Set up a free cluster on MongoDB Atlas and get the connection string.
    -   [ ] Create a utility file (e.g., `lib/mongodb.js`) to manage the connection to the database.

-   [ ] **API Route (`pages/api/notes.js`)**:
    -   [ ] Create the file `pages/api/notes.js`.
    -   [ ] This single file will handle different request methods (e.g., `GET` and `POST`).
    -   [ ] **For `POST` requests**:
        -   Receive `url`, `text`, and `isPublic` from the request body.
        -   Save a new note document to the `notes` collection in MongoDB.
    -   [ ] **For `GET` requests**:
        -   Receive a `url` from the query parameters.
        -   Fetch all notes from the database where `url` matches and `isPublic` is `true`.
        -   Return the notes as a JSON array.
    -   [ ] Add CORS headers to the response in the API route to allow the extension to make requests.

## 2. Web Extension (Frontend)

-   [ ] **Manifest & Basic Files**:
    -   [ ] Create a `public/manifest.json` file in your Next.js project.
    -   [ ] Create `public/popup.html` and `public/scripts/popup.js`.
    -   [ ] Create `public/scripts/content.js`.
    -   *Note: We can place the extension files in the `public` folder so they can be served during development, but they will need to be packaged separately for the final extension.*

-   [ ] **Submitting Notes**:
    -   [ ] In `popup.js`, create a form to submit a note.
    -   [ ] On submit, get the current tab's URL and send the data to the `/api/notes` endpoint of your Next.js app.

-   [ ] **Displaying Notes**:
    -   [ ] In `content.js`, get the current page's URL.
    -   [ ] `fetch` the public notes from your Next.js app's `/api/notes` endpoint.
    -   [ ] Inject the notes into the page.
