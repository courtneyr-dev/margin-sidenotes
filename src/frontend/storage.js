const ALLOWED_PREFERENCES = [
	'default',
	'footnotes',
	'sidenotes',
	'inline-end',
	'inline-start',
];

const memoryFallback = new Map();

/**
 * Resolves a browser storage object when available.
 *
 * @param {Storage|null|undefined} storageOverride Optional storage mock for tests.
 * @return {Storage|null} Storage instance or null when unavailable.
 */
function resolveStorage( storageOverride ) {
	if ( storageOverride !== undefined ) {
		return storageOverride;
	}

	try {
		if (
			typeof window !== 'undefined' &&
			typeof window.localStorage !== 'undefined'
		) {
			return window.localStorage;
		}
	} catch {
		return null;
	}

	return null;
}

/**
 * Validates a raw preference string.
 *
 * @param {unknown} value Candidate preference value.
 * @return {string} Valid preference or `'default'`.
 */
export function normalizePreference( value ) {
	if ( typeof value === 'string' && ALLOWED_PREFERENCES.includes( value ) ) {
		return value;
	}
	return 'default';
}

/**
 * Reads the stored reader placement preference without throwing.
 *
 * @param {string}                 storageKey      Storage key name.
 * @param {Storage|null|undefined} storageOverride Optional storage override.
 * @return {string} Stored preference or `'default'`.
 */
export function readPreference( storageKey, storageOverride ) {
	const storage = resolveStorage( storageOverride );

	if ( storage ) {
		try {
			const raw = storage.getItem( storageKey );
			if ( raw !== null ) {
				return normalizePreference( raw );
			}
		} catch {
			// Fall back to in-memory preference map when storage is blocked.
		}
	}

	return memoryFallback.has( storageKey )
		? normalizePreference( memoryFallback.get( storageKey ) )
		: 'default';
}

/**
 * Persists a reader placement preference without overwriting on responsive fallback.
 *
 * @param {string}                 storageKey      Storage key name.
 * @param {string}                 value           Preference value.
 * @param {Storage|null|undefined} storageOverride Optional storage override.
 * @return {boolean} True if persisted to primary storage, false if in-memory only.
 */
export function writePreference( storageKey, value, storageOverride ) {
	const normalized = normalizePreference( value );

	if ( normalized === 'default' ) {
		clearPreference( storageKey, storageOverride );
		return true;
	}

	memoryFallback.set( storageKey, normalized );
	const storage = resolveStorage( storageOverride );

	if ( ! storage ) {
		return false;
	}

	try {
		storage.setItem( storageKey, normalized );
		return true;
	} catch {
		return false;
	}
}

/**
 * Clears any stored reader preference, restoring the author's default.
 *
 * @param {string}                 storageKey      Storage key name.
 * @param {Storage|null|undefined} storageOverride Optional storage override.
 */
export function clearPreference( storageKey, storageOverride ) {
	memoryFallback.delete( storageKey );
	const storage = resolveStorage( storageOverride );

	if ( ! storage ) {
		return;
	}

	try {
		storage.removeItem( storageKey );
	} catch {
		// Ignore blocked storage removal errors.
	}
}
