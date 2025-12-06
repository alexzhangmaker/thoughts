import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import BubbleMenu from '@tiptap/extension-bubble-menu'
import FloatingMenu from '@tiptap/extension-floating-menu'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import { MathExtension } from './extension-math'
import { SlashMenu, getSuggestionItems, renderSuggestion } from './extension-slash-menu'
import { auth, db, storage, googleProvider, signInWithPopup, signOut } from './firebase'
import { onAuthStateChanged } from 'firebase/auth'
import { ref, get, child, set, update } from 'firebase/database'
import { ref as storageRef, uploadString, getDownloadURL, getBytes } from 'firebase/storage'
// import TurndownService from 'turndown'
const TurndownService = require('turndown')
import { marked } from 'marked'
import { SettingsManager } from './settings'
import 'remixicon/fonts/remixicon.css'

// Initialize Settings
const settingsManager = new SettingsManager();

// DOM Elements
const bubbleMenuEl = document.querySelector('#bubble-menu')
const floatingMenuEl = document.querySelector('#floating-menu')
const tocList = document.querySelector('#toc-list')
const navNotesBtn = document.querySelector('#nav-notes')
const leftDrawer = document.querySelector('#left-drawer')
const loginScreen = document.querySelector('#login-screen')
const btnLogin = document.querySelector('#btn-login')
const userAvatar = document.querySelector('.ri-user-line').parentElement
const drawerContent = leftDrawer.querySelector('.flex-1') // Container for accordion
const btnNewNote = document.querySelector('#btn-new-note')
const btnSaveCloud = document.querySelector('#btn-save-cloud')
const saveStatusText = document.querySelector('#save-status-text')
const folderSelect = document.querySelector('#folder-select')
const tagsContainer = document.querySelector('#tags-container')
const tagInput = document.querySelector('#tag-input')

// State
let currentNoteId = null;
let currentFolderId = null; // Track current folder for new notes
let currentNoteTitle = null; // Track current title to avoid redundant updates
let currentNoteTags = []; // Track tags
let isDirty = false;
const turndownService = new TurndownService();

// Helper: Update Save Status UI
function updateSaveStatus(status) {
    if (status === 'saved') {
        saveStatusText.textContent = 'Saved';
        btnSaveCloud.className = 'text-green-500 transition-colors';
        btnSaveCloud.innerHTML = '<i class="ri-cloud-check-line text-xl"></i>';
    } else if (status === 'unsaved') {
        saveStatusText.textContent = 'Unsaved';
        btnSaveCloud.className = 'text-yellow-500 transition-colors';
        btnSaveCloud.innerHTML = '<i class="ri-cloud-line text-xl"></i>';
    } else if (status === 'saving') {
        saveStatusText.textContent = 'Saving...';
        btnSaveCloud.className = 'text-blue-500 transition-colors animate-pulse';
        btnSaveCloud.innerHTML = '<i class="ri-loader-4-line text-xl animate-spin"></i>';
    } else if (status === 'error') {
        saveStatusText.textContent = 'Error';
        btnSaveCloud.className = 'text-red-500 transition-colors';
        btnSaveCloud.innerHTML = '<i class="ri-error-warning-line text-xl"></i>';
    }
}

// Helper: Local Cache
function saveToLocalCache(noteId, content) {
    localStorage.setItem(`note_cache_${noteId}`, content);
}

function loadFromLocalCache(noteId) {
    return localStorage.getItem(`note_cache_${noteId}`);
}

// Helper: Debounce
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Helper: Extract Title
function extractTitleFromContent(json) {
    const content = json.content;
    if (!content) return null;

    for (const node of content) {
        if (node.type === 'heading' && node.attrs.level === 1) {
            return node.content ? node.content[0].text : null;
        }
    }
    return null;
}

// Helper: Update Title in DB
const debouncedUpdateTitle = debounce(async (noteId, folderId, newTitle) => {
    if (!newTitle || newTitle === currentNoteTitle) return;

    console.log(`Updating title for ${noteId} to "${newTitle}"`);

    const dbRef = ref(db);
    const updates = {};
    updates[`noteFolders/${folderId}/notes/${noteId}/title`] = newTitle;

    try {
        await update(dbRef, updates);
        currentNoteTitle = newTitle;
        // Refresh UI to show new title
        // We can optimize this to just update the DOM element instead of full fetch
        fetchFolders(auth.currentUser.uid);
    } catch (error) {
        console.error("Error updating title:", error);
    }
}, 1000);

// Database Logic
async function fetchFolders(userId) {
    const dbRef = ref(db);
    try {
        const snapshot = await get(child(dbRef, `noteFolders`));
        if (snapshot.exists()) {
            const folders = snapshot.val();
            renderAccordion(folders);
            renderFolderSelect(folders);
        } else {
            console.log("No data available");
            drawerContent.innerHTML = '<div class="p-4 text-gray-500 text-sm">No notes found.</div>';
        }
    } catch (error) {
        console.error(error);
        drawerContent.innerHTML = `<div class="p-4 text-red-500 text-sm">Error loading notes: ${error.message}</div>`;
    }
}


async function saveCurrentNote() {
    if (!currentNoteId) return;
    updateSaveStatus('saving');

    try {
        const markdown = turndownService.turndown(editor.getHTML());
        const fileName = `note-${currentNoteId}.md`;
        const fileRef = storageRef(storage, `mdNotes/${fileName}`);

        await uploadString(fileRef, markdown);

        // Update DB timestamp or metadata if needed
        // For now just assume content update is enough

        updateSaveStatus('saved');
        isDirty = false;
    } catch (error) {
        console.error("Error saving note:", error);
        updateSaveStatus('error');
    }
}

async function fetchNoteContent(noteId) {
    currentNoteId = noteId;

    // Check Local Cache First
    const cachedContent = loadFromLocalCache(noteId);
    if (cachedContent) {
        console.log("Loaded from cache");
        editor.commands.setContent(cachedContent);
        updateSaveStatus('unsaved'); // Assume cached but not synced might be unsaved, or check timestamp
        // We still fetch from server to compare/sync? 
        // For this requirement: "update local cache when content changes".
        // We'll load cache, then fetch fresh. If fresh is different, we might prompt or overwrite?
        // For simplicity: Load cache immediately for speed. Then fetch.
    }

    const dbRef = ref(db);
    try {
        const snapshot = await get(child(dbRef, `notesTblV2/${noteId}`));
        if (snapshot.exists()) {
            const note = snapshot.val();

            // Load Tags
            currentNoteTags = note.tags || [];
            renderTags();

            // Store title for comparison
            // We need to find the title from noteFolders because notesTblV2 doesn't store title in this schema
            // But wait, fetchNoteContent doesn't know the folderId easily unless we pass it or store it.
            // currentFolderId should be set.

            // Let's try to get the title from the UI or just assume it's what we have.
            // Actually, we should probably fetch the title when we load the note if we want to be precise,
            // but for now let's just rely on the extraction.

            if (note.contentURL || note.content) {
                try {
                    // Try fetching from Storage first using convention
                    const fileName = `note-${noteId}.md`;
                    const fileRef = storageRef(storage, `mdNotes/${fileName}`);

                    const arrayBuffer = await getBytes(fileRef);
                    const text = new TextDecoder().decode(arrayBuffer);
                    const html = marked.parse(text);

                    if (!cachedContent) {
                        editor.commands.setContent(html);
                        updateSaveStatus('saved');
                    }
                } catch (storageError) {
                    console.warn("Failed to load from storage, trying fallback:", storageError);

                    // Fallback to contentURL fetch (if public) or legacy content
                    if (note.contentURL) {
                        try {
                            const response = await fetch(note.contentURL);
                            if (response.ok) {
                                const text = await response.text();
                                const html = marked.parse(text);
                                if (!cachedContent) {
                                    editor.commands.setContent(html);
                                    updateSaveStatus('saved');
                                }
                            } else {
                                throw new Error("Fetch failed");
                            }
                        } catch (fetchError) {
                            console.error("Fetch fallback failed:", fetchError);
                            if (note.content) {
                                const html = marked.parse(note.content);
                                editor.commands.setContent(html);
                            } else {
                                editor.commands.setContent(`> Error: Could not load note content.`);
                            }
                        }
                    } else if (note.content) {
                        const html = marked.parse(note.content);
                        editor.commands.setContent(html);
                    } else {
                        editor.commands.setContent(`> Error: Note is empty or could not be loaded.`);
                    }
                }
            }
        } else {
            console.log("No note content available");
        }
    } catch (error) {
        console.error(error);
        editor.commands.setContent(`> Error: ${error.message}`);
    }
}

function renderAccordion(folders) {
    const container = document.createElement('div');
    container.className = 'space-y-1';

    // Ensure currentFolderId is valid
    if (!currentFolderId && Object.keys(folders).length > 0) {
        currentFolderId = Object.keys(folders)[0];
    }

    for (const [folderId, folder] of Object.entries(folders)) {
        const item = document.createElement('div');
        item.className = 'accordion-item';

        // Check if this is the active folder
        const isActive = folderId === currentFolderId;
        if (!isActive) {
            item.classList.add('collapsed');
        }

        // Folder Header
        const header = document.createElement('button');
        header.className = `w-full flex items-center gap-2 p-2 hover:bg-gray-50 rounded text-sm font-medium ${isActive ? 'text-blue-700 bg-blue-50' : 'text-gray-700'}`;
        header.innerHTML = `
            <i class="ri-folder-line ${isActive ? 'text-blue-600' : 'text-gray-400'}"></i>
            <span>${folder.name}</span>
            <i class="ri-arrow-down-s-line ml-auto ${isActive ? 'text-blue-600' : 'text-gray-400'} transform transition-transform"></i>
        `;

        // Notes List (Container)
        const notesList = document.createElement('div');
        notesList.className = 'pl-6 space-y-1 mt-1';

        if (folder.notes) {
            for (const [noteId, note] of Object.entries(folder.notes)) {
                const noteBtn = document.createElement('button');
                const isNoteActive = noteId === currentNoteId;
                noteBtn.className = `w-full text-left p-1.5 hover:bg-blue-50 text-sm rounded flex items-center gap-2 truncate ${isNoteActive ? 'bg-blue-100 text-blue-700' : 'text-gray-600'}`;
                noteBtn.innerHTML = `<i class="ri-file-text-line ${isNoteActive ? 'text-blue-600' : 'text-gray-400'}"></i> <span class="truncate">${note.title}</span>`;
                noteBtn.onclick = (e) => {
                    e.stopPropagation(); // Prevent folder toggle
                    fetchNoteContent(noteId);

                    // Close drawer on all devices, as requested ("slide exit")
                    // This keeps the drawer behavior consistent and clean.
                    toggleDrawer(false);

                    // Re-render to update active states properly
                    // Note: Since drawer is closing, re-rendering might not be strictly visible immediately,
                    // but it ensures state consistency if reopened.
                    renderAccordion(folders);
                };
                notesList.appendChild(noteBtn);
            }
        } else {
            notesList.innerHTML = '<div class="text-xs text-gray-400 pl-2 py-1">Empty</div>';
        }

        // Toggle Logic (Activate Folder)
        // Toggle Logic (Activate Folder)
        header.onclick = (e) => {
            e.stopPropagation(); // Stop propagation to prevent document click closing logic if any misfire, though main check handles it.
            // Mostly to prevent bubbling up if we had other listeners.

            if (currentFolderId !== folderId) {
                currentFolderId = folderId;
                // Update Folder Select to match
                if (folderSelect) folderSelect.value = folderId;
                // Re-render to enforce single active state
                renderAccordion(folders);
            }
        };

        item.appendChild(header);
        item.appendChild(notesList);
        container.appendChild(item);
    }

    drawerContent.innerHTML = '';
    drawerContent.appendChild(container);
}

function renderFolderSelect(folders) {
    if (!folderSelect) return;

    // Save current selection if any
    const currentSelection = folderSelect.value;

    folderSelect.innerHTML = '<option value="" disabled>Folder</option>';

    for (const [folderId, folder] of Object.entries(folders)) {
        const option = document.createElement('option');
        option.value = folderId;
        option.textContent = folder.name;
        folderSelect.appendChild(option);
    }

    // Restore selection or set to currentFolderId
    if (currentFolderId && folders[currentFolderId]) {
        folderSelect.value = currentFolderId;
    }
}

// Tag Logic
function renderTags() {
    if (!tagsContainer) return;

    // Clear existing chips (keep the input container which is the last child usually, or we rebuild it)
    // Let's rebuild the chips before the input
    // First, remove all chips (elements with class 'tag-chip')
    const existingChips = tagsContainer.querySelectorAll('.tag-chip');
    existingChips.forEach(chip => chip.remove());

    // Insert new chips before the input container
    const inputContainer = tagsContainer.querySelector('div'); // The div containing the input

    currentNoteTags.forEach(tag => {
        const chip = document.createElement('div');
        chip.className = 'tag-chip flex items-center gap-1 bg-gray-100 px-2 py-0.5 rounded text-xs text-gray-600 whitespace-nowrap';
        chip.innerHTML = `
            <span>${tag}</span>
            <button class="hover:text-red-500 focus:outline-none"><i class="ri-close-line"></i></button>
        `;

        // Delete handler
        chip.querySelector('button').addEventListener('click', () => {
            removeTag(tag);
        });

        tagsContainer.insertBefore(chip, inputContainer);
    });
}

async function addTag(tag) {
    if (!tag || currentNoteTags.includes(tag)) return;

    currentNoteTags.push(tag);
    renderTags();
    await updateTagsInDB();
}

async function removeTag(tag) {
    currentNoteTags = currentNoteTags.filter(t => t !== tag);
    renderTags();
    await updateTagsInDB();
}

async function updateTagsInDB() {
    if (!currentNoteId) return;

    const dbRef = ref(db);
    try {
        await update(child(dbRef, `notesTblV2/${currentNoteId}`), {
            tags: currentNoteTags
        });
        console.log("Tags updated");
    } catch (error) {
        console.error("Error updating tags:", error);
    }
}

// Tag Input Listener
if (tagInput) {
    tagInput.addEventListener('keydown', async (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const tag = tagInput.value.trim();
            if (tag) {
                await addTag(tag);
                tagInput.value = '';
            }
        } else if (e.key === 'Backspace' && tagInput.value === '' && currentNoteTags.length > 0) {
            // Optional: Remove last tag on backspace if input is empty
            // removeTag(currentNoteTags[currentNoteTags.length - 1]);
        }
    });
}

// Folder Change Listener
if (folderSelect) {
    folderSelect.addEventListener('change', async (e) => {
        const newFolderId = e.target.value;
        if (!currentNoteId || !currentFolderId || newFolderId === currentFolderId) return;

        // We need the note title to move it
        // Ideally we should have it in state, but for now we can fetch or assume it's in the DOM
        // Let's fetch the current note title from the old folder path to be safe
        const dbRef = ref(db);
        try {
            const noteSnapshot = await get(child(dbRef, `noteFolders/${currentFolderId}/notes/${currentNoteId}`));
            if (noteSnapshot.exists()) {
                const noteData = noteSnapshot.val();

                const updates = {};
                // Remove from old folder
                updates[`noteFolders/${currentFolderId}/notes/${currentNoteId}`] = null;
                // Add to new folder
                updates[`noteFolders/${newFolderId}/notes/${currentNoteId}`] = noteData;

                await update(ref(db), updates);

                console.log(`Moved note ${currentNoteId} from ${currentFolderId} to ${newFolderId}`);

                // Update State
                currentFolderId = newFolderId;

                // Refresh UI
                fetchFolders(auth.currentUser.uid);
            }
        } catch (error) {
            console.error("Error moving note:", error);
            alert("Failed to move note: " + error.message);
            // Revert selection
            folderSelect.value = currentFolderId;
        }
    });
}

// Auth Logic
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is signed in
        loginScreen.classList.add('hidden')
        console.log('User signed in:', user.email)

        // Update Avatar
        if (user.photoURL) {
            userAvatar.innerHTML = `<img src="${user.photoURL}" class="w-full h-full object-cover" alt="User">`
        }

        // Fetch Data
        fetchFolders(user.uid);

    } else {
        // User is signed out
        loginScreen.classList.remove('hidden')
        console.log('User signed out')
        userAvatar.innerHTML = '<i class="ri-user-line"></i>'
        drawerContent.innerHTML = ''; // Clear data
    }
})

btnLogin.addEventListener('click', async () => {
    try {
        await signInWithPopup(auth, googleProvider)
    } catch (error) {
        console.error('Login failed:', error)
        alert('Login failed: ' + error.message)
    }
})

// Logout on Avatar Click
userAvatar.addEventListener('click', async () => {
    if (auth.currentUser) {
        if (confirm('Sign out?')) {
            await signOut(auth)
        }
    }
})

// TOC Generation
function updateTOC() {
    tocList.innerHTML = ''
    let hasHeadings = false

    editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading') {
            hasHeadings = true
            const item = document.createElement('li')
            const link = document.createElement('a')
            link.textContent = node.textContent || 'Untitled'
            link.href = '#'
            link.className = `block hover:text-blue-600 transition-colors pl-${(node.attrs.level - 1) * 4} py-1`
            link.onclick = (e) => {
                e.preventDefault()
                editor.chain().focus().setTextSelection(pos).run()
                // Scroll editor to selection (simple approximation)
                const dom = editor.view.domAtPos(pos).node
                if (dom && dom.scrollIntoView) {
                    dom.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
            }
            item.appendChild(link)
            tocList.appendChild(item)
        }
    })

    if (!hasHeadings) {
        tocList.innerHTML = '<li>No headings yet</li>'
    }
}

// Drawer Toggle
function toggleDrawer(show) {
    if (show) {
        leftDrawer.classList.remove('-translate-x-full')
        navNotesBtn.classList.add('bg-blue-100')
    } else {
        leftDrawer.classList.add('-translate-x-full')
        navNotesBtn.classList.remove('bg-blue-100')
    }
}

navNotesBtn.addEventListener('click', (e) => {
    e.stopPropagation(); // Prevent immediate close
    const isClosed = leftDrawer.classList.contains('-translate-x-full')
    if (isClosed) {
        toggleDrawer(true)
    }
    // If open, do nothing (keep state unchanged as requested)
})

// Close drawer when clicking outside
document.addEventListener('click', (e) => {
    const isClosed = leftDrawer.classList.contains('-translate-x-full');
    if (!isClosed && !leftDrawer.contains(e.target) && !navNotesBtn.contains(e.target)) {
        toggleDrawer(false);
    }
});

// Initialize Editor
const editor = new Editor({
    element: document.querySelector('#editor'),
    extensions: [
        StarterKit,
        Placeholder.configure({
            placeholder: 'Type / for commands...',
        }),
        BubbleMenu.configure({
            element: bubbleMenuEl,
        }),
        FloatingMenu.configure({
            element: floatingMenuEl,
        }),
        Table.configure({
            resizable: true,
        }),
        TableRow,
        TableHeader,
        TableCell,
        MathExtension,
        Link.configure({
            openOnClick: false,
        }),
        Image,
        SlashMenu.configure({
            suggestion: {
                items: getSuggestionItems,
                render: renderSuggestion,
            },
        }),
    ],
    content: `
    <h1>Hello World</h1>
    <p>This is a <strong>WYSIWYG</strong> Markdown editor.</p>
    <p>Try selecting this text to see the bubble menu.</p>
    <p></p>
    <p>Try clicking on the empty line above to see the floating menu.</p>
    <p>Type <code>/</code> to see the slash command menu.</p>
    <h2>Features</h2>
    <ul>
      <li>Markdown Support</li>
      <li>Floating Menus</li>
      <li>Table of Contents</li>
      <li>Tables</li>
      <li>Math Formulas ($$E=mc^2$$)</li>
      <li>Slash Commands</li>
    </ul>
  `,
    editorProps: {
        attributes: {
            class: 'prose prose-lg focus:outline-none max-w-none min-h-[calc(100vh-4rem)]',
        },
    },
    onUpdate: () => {
        updateTOC()
        if (currentNoteId) {
            isDirty = true;
            updateSaveStatus('unsaved');
            saveToLocalCache(currentNoteId, editor.getHTML());

            // Auto-update Title
            const json = editor.getJSON();
            const newTitle = extractTitleFromContent(json);
            if (newTitle && currentFolderId) {
                debouncedUpdateTitle(currentNoteId, currentFolderId, newTitle);
            }
        }
    },
    onCreate: () => {
        updateTOC()
    }
})

// Bubble Menu Actions
document.querySelector('#btn-bold').addEventListener('click', () => editor.chain().focus().toggleBold().run())
document.querySelector('#btn-italic').addEventListener('click', () => editor.chain().focus().toggleItalic().run())
document.querySelector('#btn-strike').addEventListener('click', () => editor.chain().focus().toggleStrike().run())
document.querySelector('#btn-code').addEventListener('click', () => editor.chain().focus().toggleCode().run())
document.querySelector('#btn-link').addEventListener('click', () => {
    const previousUrl = editor.getAttributes('link').href
    const url = prompt('Enter URL:', previousUrl)

    // cancelled
    if (url === null) {
        return
    }

    // empty
    if (url === '') {
        editor.chain().focus().extendMarkRange('link').unsetLink().run()
        return
    }

    // update link
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
})
document.querySelector('#btn-formula').addEventListener('click', () => {
    const latex = prompt('Enter LaTeX formula:', 'E=mc^2')
    if (latex) {
        editor.chain().focus().insertContent({ type: 'math', attrs: { latex } }).run()
    }
})

// Floating Menu Actions
document.querySelector('#btn-h1').addEventListener('click', () => editor.chain().focus().toggleHeading({ level: 1 }).run())
document.querySelector('#btn-h2').addEventListener('click', () => editor.chain().focus().toggleHeading({ level: 2 }).run())
document.querySelector('#btn-bullet-list').addEventListener('click', () => editor.chain().focus().toggleBulletList().run())
document.querySelector('#btn-code-block').addEventListener('click', () => editor.chain().focus().toggleCodeBlock().run())
document.querySelector('#btn-table').addEventListener('click', () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())


// New Note Button
if (btnNewNote) {
    btnNewNote.addEventListener('click', async () => {
        if (!auth.currentUser) return alert('Please sign in first');

        const newNoteId = Date.now().toString();
        const fileName = `note-${newNoteId}.md`;
        const initialContent = '# New Note\n\nStart writing...';

        // UI Feedback
        btnNewNote.disabled = true;
        btnNewNote.innerHTML = '<i class="ri-loader-4-line animate-spin"></i> Creating...';

        try {
            // 1. Upload empty file
            const fileRef = storageRef(storage, `mdNotes/${fileName}`);
            await uploadString(fileRef, initialContent);
            const downloadURL = await getDownloadURL(fileRef);

            // 2. Update DB
            // We need to add to notesTblV2 AND noteFolders
            // Find a folder to add to.
            const targetFolderId = currentFolderId || 'folder1'; // Fallback

            const updates = {};
            updates[`notesTblV2/${newNoteId}`] = {
                contentURL: downloadURL,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
            updates[`noteFolders/${targetFolderId}/notes/${newNoteId}`] = {
                title: 'New Note',
                createdAt: Date.now()
            };

            await update(ref(db), updates);

            // 3. Refresh UI (Fetch folders again)
            fetchFolders(auth.currentUser.uid);

            // 4. Open Note
            fetchNoteContent(newNoteId);

            // 5. Mobile Drawer
            if (window.innerWidth < 768) {
                leftDrawer.classList.add('-translate-x-full');
            }

        } catch (error) {
            console.error("Error creating note:", error);
            alert("Failed to create note: " + error.message);
        } finally {
            btnNewNote.disabled = false;
            btnNewNote.innerHTML = '<i class="ri-add-line"></i> New Note';
        }
    });
}

// Save Button
if (btnSaveCloud) {
    btnSaveCloud.addEventListener('click', () => {
        saveCurrentNote();
    });
}

// Toolbar Buttons (Mock Logic for now)




document.querySelector('#btn-thread')?.addEventListener('click', () => {
    alert("Thread attributes feature coming soon.");
});

document.querySelector('#btn-settings')?.addEventListener('click', () => {
    settingsManager.openModal();
});

console.log('Editor initialized', editor);

// Markdown Paste Handler
editor.setOptions({
    editorProps: {
        handlePaste: (view, event) => {
            const html = event.clipboardData.getData('text/html');
            if (html) return false; // Delegate to default if HTML exists

            const text = event.clipboardData.getData('text/plain');
            if (!text) return false;

            // Simple heuristic to check if it's markdown or just plain text
            // If we just parse EVERYTHING, then normal text gets wrapped in <p>, which is fine for Tiptap default
            // But we might want to check for markdown syntax if we want to be strict.
            // For now, let's try to parse everything as the user requested "from clipboard... automatically render".

            // Check if marked.parse returns a promise (v12+) and handle it
            const parseResult = marked.parse(text);

            if (parseResult instanceof Promise) {
                parseResult.then(parsedHtml => {
                    // We need to use transaction to insert
                    editor.commands.insertContent(parsedHtml);
                }).catch(e => console.error(e));
                return true; // We handled the paste (async)
            } else {
                editor.commands.insertContent(parseResult);
                return true; // Handled
            }
        }
    }
});
