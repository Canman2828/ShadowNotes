import React, { useEffect, useState } from 'react';
import { getNote } from '../helpers/get-note';

export default function Dihh() {
    const [notes, setNotes] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchNotes = async () => {
            try {
                // Using a placeholder URL for testing
                const testUrl = 'https://example.com'; 
                // userId is optional, passing null for now
                const fetchedNotes = await getNote(testUrl);
                setNotes(fetchedNotes);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchNotes();
    }, []);

    if (loading) {
        return <div>Loading notes...</div>;
    }

    if (error) {
        return <div>Error: {error}</div>;
    }

    return (
        <div>
            <h2>Fetched Notes:</h2>
            {notes && notes.length > 0 ? (
                <ul>
                    {notes.map((note) => (
                        <li key={note._id}>
                            <strong>URL:</strong> {note.url}<br />
                            <strong>Text:</strong> {note.text}<br />
                            <strong>Highlighted Text:</strong> {note.highlightedText}<br />
                            <strong>Public:</strong> {note.isPublic ? 'Yes' : 'No'}<br />
                            <strong>Created At:</strong> {new Date(note.createdAt).toLocaleString()}<br />
                        </li>
                    ))}
                </ul>
            ) : (
                <div>No notes found for https://example.com.</div>
            )}
        </div>
    );
}