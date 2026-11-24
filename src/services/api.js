// src/services/api.js

// Using localhost with adb reverse so IIS Express accepts the Host header (avoids "Invalid Hostname" error)
export const BASE_URL = "http://10.0.2.2:8080";

export const fetchApi = async (endpoint, options = {}) => {
    const url = `${BASE_URL}${endpoint}`;
    const isFormData = options.body instanceof FormData;

    const defaultHeaders = {
        "Accept": "application/json",
    };
    if (!isFormData) {
        defaultHeaders["Content-Type"] = "application/json";
    }

    let response;
    try {
        response = await fetch(url, {
            ...options,
            headers: {
                ...defaultHeaders,
                ...options.headers,
            },
        });
    } catch (networkError) {
        // Network error (server unreachable, no internet, etc.)
        console.error(`[API] Network error calling ${url}:`, networkError);
        throw new Error(
            `Network error: Cannot reach server at ${BASE_URL}.\n` +
            `Make sure API is running and adb reverse tcp:51690 tcp:51690 is executed.\n` +
            `Detail: ${networkError.message}`
        );
    }

    // Read response body
    const text = await response.text();
    let data;
    try {
        data = JSON.parse(text);
    } catch (e) {
        data = { message: text };
    }

    // Log every API call for debugging
    console.log(`[API] ${options.method || 'GET'} ${url} → ${response.status}`, data);

    if (!response.ok) {
        const errMsg = data?.message || data?.Message || `HTTP ${response.status}: ${response.statusText}`;
        console.error(`[API] Error:`, errMsg, '\nFull response:', text);
        throw new Error(errMsg);
    }

    return data;
};

// ── Global Session Memory ──
let currentSessionUser = null;

export const setSessionUser = (user) => {
    if (user && (user.id || user.Tid)) {
        currentSessionUser = {
            ...user,
            id: user.id || user.Tid,
        };
    }
};

export const getSessionUser = () => currentSessionUser;

// ── Chronological Timetable Time Parsing & Sorting ──
export const parseTimeToMinutes = (timeStr) => {
    if (!timeStr || typeof timeStr !== 'string') return 9999;

    // Grab start time part (e.g. "08:30 AM" from "08:30 AM - 10:00 AM" or "8:00")
    const startPart = timeStr.split(/-|to/i)[0].trim();

    // Match hours, minutes, and optional AM/PM
    const match = startPart.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
    if (!match) return 9999;

    let hours = parseInt(match[1], 10);
    const minutes = match[2] ? parseInt(match[2], 10) : 0;
    const period = match[3] ? match[3].toUpperCase() : null;

    if (period === 'PM' && hours < 12) {
        hours += 12;
    } else if (period === 'AM' && hours === 12) {
        hours = 0;
    } else if (!period) {
        // Common university schedule heuristic: hours 1 to 6 without AM/PM are afternoon (PM)
        if (hours >= 1 && hours <= 6) {
            hours += 12;
        }
    }

    return hours * 60 + minutes;
};

export const sortTimetableByTime = (classes = []) => {
    if (!Array.isArray(classes)) return [];
    return [...classes].sort((a, b) => {
        return parseTimeToMinutes(a?.Time) - parseTimeToMinutes(b?.Time);
    });
};

// ── Local Time & Date Utilities (Asia/Karachi PKT for BIIT) ──
export const getEffectiveTimeZone = () => {
    try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz && tz !== 'UTC') return tz;
    } catch { }
    return 'Asia/Karachi';
};

// Returns YYYY-MM-DD for today (or given date) in Pakistan local time (e.g. "2026-10-28")
// Solves midnight to 5:00 AM UTC shift issue
export const getTodayDateString = (dateInput = null) => {
    try {
        const tz = getEffectiveTimeZone();
        if (dateInput) {
            if (typeof dateInput === 'string' && dateInput.includes('-')) {
                return dateInput.split('T')[0];
            }
            return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(dateInput));
        }
        return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    } catch {
        const d = dateInput ? new Date(dateInput) : new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }
};

// Returns localized day name (e.g. "Wednesday", "Monday") in Pakistan local time
export const getTodayDayName = (dateInput = null) => {
    try {
        const tz = getEffectiveTimeZone();
        if (dateInput) {
            if (typeof dateInput === 'string' && dateInput.includes('-')) {
                const parts = dateInput.split('T')[0].split('-');
                if (parts.length === 3) {
                    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0);
                    return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: tz }).format(d);
                }
            }
            return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: tz }).format(new Date(dateInput));
        }
        return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: tz }).format(new Date());
    } catch {
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        return days[new Date().getDay()];
    }
};
