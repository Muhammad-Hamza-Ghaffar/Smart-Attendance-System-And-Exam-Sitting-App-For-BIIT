// src/utils/crypto.js
// Standalone Pure JavaScript implementation of SHA-256 for React Native

export function sha256(ascii) {
    function rightRotate(value, amount) {
        return (value >>> amount) | (value << (32 - amount));
    }

    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let lengthProperty = 'length';
    let i, j; // Used for counter in loops
    let result = '';

    const words = [];
    const asciiBitLength = ascii[lengthProperty] * 8;

    // Initial hash values: first 32 bits of the fractional parts of the square roots of the first 8 primes
    let hash = [];
    // Round constants: first 32 bits of the fractional parts of the cube roots of the first 64 primes
    const k = [];
    let primeCounter = 0;

    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
        if (!isComposite[candidate]) {
            for (i = 0; i < 313; i += candidate) {
                isComposite[i] = candidate;
            }
            hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
            k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
        }
    }

    hash = hash.slice(0, 8);

    ascii += '\x80'; // Append 1 bit (0b10000000)
    while ((ascii[lengthProperty] % 64) - 56) ascii += '\x00'; // More zero bytes

    for (i = 0; i < ascii[lengthProperty]; i++) {
        j = ascii.charCodeAt(i);
        if (j >> 8) return; // UTF-16 not directly supported here; standard ascii/utf8 only
        words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
    words[words[lengthProperty]] = asciiBitLength | 0;

    // Process each 16-word block
    for (j = 0; j < words[lengthProperty];) {
        const w = words.slice(j, (j += 16));
        const oldHash = hash.slice(0);

        hash = hash.slice(0, 8);

        for (i = 0; i < 64; i++) {
            const w15 = w[i - 15],
                w2 = w[i - 2];

            const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
            const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
            w[i] =
                i < 16
                    ? w[i]
                    : (w[i - 16] + s0 + w[i - 7] + s1) | 0;

            const s1_h = rightRotate(hash[4], 6) ^ rightRotate(hash[4], 11) ^ rightRotate(hash[4], 25);
            const ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6]);
            const temp1 = (hash[7] + s1_h + ch + k[i] + w[i]) | 0;
            const s0_h = rightRotate(hash[0], 2) ^ rightRotate(hash[0], 13) ^ rightRotate(hash[0], 22);
            const maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2]);
            const temp2 = (s0_h + maj) | 0;

            hash = [(temp1 + temp2) | 0].concat(hash);
            hash[4] = (hash[4] + temp1) | 0;
        }

        for (i = 0; i < 8; i++) {
            hash[i] = (hash[i] + oldHash[i]) | 0;
        }
    }

    for (i = 0; i < 8; i++) {
        for (j = 3; j >= 0; j--) {
            const b = (hash[i] >> (j * 8)) & 255;
            result += (b < 16 ? '0' : '') + b.toString(16);
        }
    }
    return result;
}

/**
 * Builds canonical attendance record string for hashing
 * @param {number|string} secId - Section ID
 * @param {string} date - Date in yyyy-MM-dd format
 * @param {Array<{id: string|number, status: string}>} students - Array of student records
 * @returns {string} - Canonical section string
 */
export function formatSectionAttendanceRecord(secId, date, students) {
    const cleanDate = typeof date === 'string' ? date.split('T')[0] : new Date(date).toISOString().split('T')[0];
    const sorted = [...(students || [])].sort((a, b) => {
        const idA = String(a.id || a.StudentId || '');
        const idB = String(b.id || b.StudentId || '');
        return idA.localeCompare(idB);
    });

    const recordsStr = sorted
        .map(s => `${s.id || s.StudentId}:${s.status || s.Status}`)
        .join(';');

    return `SecId:${secId}|Date:${cleanDate}|Records:${recordsStr}`;
}

/**
 * Computes SHA-256 hash for section attendance
 */
export function generateSectionAttendanceHash(secId, date, students) {
    const raw = formatSectionAttendanceRecord(secId, date, students);
    return sha256(raw);
}
