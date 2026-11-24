// Safe local storage utility with SQLite and in-memory fallback

let dbInstance = null;
let memoryStore = {};

const getDb = () => {
    if (dbInstance) return dbInstance;
    try {
        const { open } = require('react-native-quick-sqlite');
        dbInstance = open({ name: 'smart_attendance_local.db' });
        dbInstance.execute(`
            CREATE TABLE IF NOT EXISTS local_store (
                k TEXT PRIMARY KEY,
                v TEXT
            );
        `);
        return dbInstance;
    } catch (e) {
        // Fallback to in-memory store if native SQLite isn't loaded
        return null;
    }
};

export const setItem = (key, value) => {
    const strVal = typeof value === 'string' ? value : JSON.stringify(value);
    memoryStore[key] = strVal;

    try {
        const db = getDb();
        if (db) {
            db.execute('INSERT OR REPLACE INTO local_store (k, v) VALUES (?, ?)', [key, strVal]);
        }
    } catch (e) {
        console.log('[Storage] setItem fallback to memory:', e.message);
    }
};

export const getItem = (key) => {
    try {
        const db = getDb();
        if (db) {
            const res = db.execute('SELECT v FROM local_store WHERE k = ?', [key]);
            if (res && res.rows && res.rows.length > 0) {
                return res.rows.item(0).v;
            }
        }
    } catch (e) {
        console.log('[Storage] getItem fallback to memory:', e.message);
    }
    return memoryStore[key] || null;
};

export const removeItem = (key) => {
    delete memoryStore[key];
    try {
        const db = getDb();
        if (db) {
            db.execute('DELETE FROM local_store WHERE k = ?', [key]);
        }
    } catch (e) {
        console.log('[Storage] removeItem fallback:', e.message);
    }
};

// ── Credentials Specific Helpers ──
export const saveRememberedCredentials = (email, role, remember) => {
    if (remember) {
        setItem('remember_me', 'true');
        setItem('saved_email', email || '');
        setItem('saved_role', role || 'Student');
    } else {
        removeItem('remember_me');
        removeItem('saved_email');
        removeItem('saved_role');
    }
};

export const getRememberedCredentials = () => {
    try {
        const isRemembered = getItem('remember_me') === 'true';
        if (isRemembered) {
            return {
                rememberMe: true,
                email: getItem('saved_email') || '',
                role: getItem('saved_role') || 'Student'
            };
        }
    } catch (e) { }
    return { rememberMe: false, email: '', role: 'Student' };
};

