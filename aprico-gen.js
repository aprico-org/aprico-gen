/*!
 * aprico-gen
 * Deterministic password generator library based on scrypt algorithm.
 * Copyright (c) 2018 Pino Ceniccola | GPLv3
 * https://aprico.org
 */

const aprico = (()=> {
	'use strict';

	const scrypt = (typeof module !== 'undefined' && module.exports) ? require('scrypt-async') : window.scrypt;

	if (typeof scrypt !== 'function')
		throw new Error("aprico requires scrypt-async-js library.");

	// Keep in sync with package.json - test/test.js asserts they match.
	const VERSION = "1.2.0";

	const SCRYPT_COST = {
    	N: Math.pow(2,14),
    	r: 8,
    	p: 1,
    	dkLen: 32,
    	encoding: 'hex'
	};

	const SCRYPT_COST_FAST = {
    	N: Math.pow(2,5),
    	r: 8,
    	p: 1,
    	dkLen: 32,
    	encoding: 'hex'
	};

	// These are positional tables, not character lists. _convert() treats an
	// index as a digit value, so ANY edit here - reordering, adding, removing -
	// changes every password and hash ID this library has ever produced.
	//
	// Load-bearing properties, all of them:
	//
	// 1. Order within each group. 'a' is digit 0 of letters, 'b' is digit 1,
	//    and so on. Sorting or regrouping these strings rewrites every output.
	// 2. Group sizes: 49 letters + 9 numbers + 5 symbols = base 63. The missing
	//    l, I, O and 0 are omitted for legibility (see README), but they also
	//    fix the base - restoring any of them changes it.
	// 3. The order the groups are concatenated in, which differs by call site.
	//    _hashToAlphabet() builds symbols+numbers+letters, its first-character
	//    fixup uses symbols+numbers as a *source* table, and getHashId() uses
	//    numbers+symbols+letters. Three different orders, each independently
	//    load-bearing. Do not "unify" them.
	// 4. '_' is index 0 of the main table, i.e. its zero digit. _convert drops
	//    leading zeros, so '_' never appears at the start of a conversion group
	//    and is about 19% underrepresented overall. See the "Note on
	//    distribution" in README.md. This is known and deliberately not fixed:
	//    padding the groups to a fixed width would change every password.
	//
	// Hidden coupling: _checkAndIterate() repeats the symbol set as a literal
	// regex character class, /[!$\-+_]/, in two places. It is not derived from
	// this object. Change ALPHABET.symbols without updating those regexes and
	// the character-class check silently stops working - no error, just weaker
	// passwords.
	const ALPHABET = {
		letters : 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ',
		numbers : '123456789',
		symbols : '_!$-+'
	};

	const DEFAULT_OPTIONS = {
		length : 20,
		letters : true,
		numbers : true,
		symbols	: true,
		variant : false
	};

	let options = Object.assign({}, DEFAULT_OPTIONS);


	/**
	* Arbitrary conversion from one character set to another,
	* using Base 10 as an intermediate base for conversion.
	* Used by _hashToAlphabet().
	* (Adapted from: https://rot47.net/base.html)
	* @param {string} src - String to convert.
	* @param {string} srctable - Source character set.
	* @param {string} srcdest - Destination character set.
	* @returns {string} Converted string.
	*/
	const _convert = (src, srctable, desttable) => {
		const srclen = srctable.length;
		const destlen = desttable.length;
		// Convert to base 10
		let val = 0;
		for (let i=0, numlen = src.length; i<numlen; i++) {
			val = val * srclen + srctable.indexOf(src.charAt(i));
		};
		if (val<0) {return 0;}
		// Then convert to destination base
		let r = val % destlen;
		let res = desttable.charAt(r);
		let q = Math.floor(val/destlen);
		while (q) {
			r = q % destlen;
			q = Math.floor(q/destlen);
			res = desttable.charAt(r) + res;
		}
		return res;
	};


	/**
	 * Convert full hex hash to password format
	 * set by options (alphabet and length)
	 * @param {string} hash - Hash in hex format.
	 * @returns {string} The generated password.
	 */
	const _hashToAlphabet = (hash) => {
		let alphabet = '';
		if (options.symbols) alphabet += ALPHABET.symbols;
		if (options.numbers) alphabet += ALPHABET.numbers;
		if (options.letters) alphabet += ALPHABET.letters;

		let result = '';

		// We split the full hash because... 32bit
		let split = hash.match(/(.{1,7})/g);
		for (let i = 0, l = split.length-1; i < l; i++) {

			//[debug] console.log('Split', split);

			// Re-hash every slice when revealing a potentially
			// large chunk of the original hash.
			if (options.length > 9) {

				//[debug] console.log('Re-hashing', hash, split[l-i-1]);

				scrypt (hash, split[l-i-1], SCRYPT_COST_FAST, (hash) => split = hash.match(/(.{1,7})/g) );
			}

			result += _convert(split[i], '0123456789abcdef', alphabet);

		};

		//[debug] console.log('Full converted string', result);

		// Better safe than sorry
		if (result.length<=options.length) return ".";

		// Trim password to options.length
		let offset = ((result.length-options.length)/2)|0;

		//[debug] console.log('Trim offset', offset);

		result = result.substring(offset, offset + options.length);

		// Make sure first character is [A-z]
		// because... silly password rules
		let firstChar = result.charAt(0);
		if (options.letters && options.length > 6 && !/[a-zA-Z]/.test(firstChar)) {

			//[debug] console.log('First character to be replaced', result);

			result = result.replace(firstChar, _convert(firstChar, ALPHABET.symbols+ALPHABET.numbers, ALPHABET.letters));
		}

		return result;
	};


	/**
	 * Check if the generated password has characters from
	 * every alphabet set. If not, re-hash until conditions are met.
	 * @param {object} results - Password + Hash.
	 * @returns {object} Password + Hash.
	 */
	const _checkAndIterate = (results) => {

		let success = false;

		while (!success) {

			success = true;

			// Check for...
			// Note: the symbol class below repeats ALPHABET.symbols as a literal
			// rather than deriving it. If you change ALPHABET.symbols, change
			// both regexes on line 3 to match - a mismatch fails silently.
			// 1. at least one uppercase, one lowecase letter, no letter repeated three times (eg. aaa)
			if ( options.letters && ( !/[a-z]/.test(results.pass) || !/[A-Z]/.test(results.pass) || /([A-z])\1{2}/.test(results.pass) ) ) success = false;

			// 2. at least one number and no number repeated three times (eg. 111)
			if ( success && options.numbers && ( !/[\d]/.test(results.pass) || /([\d])\1{2}/.test(results.pass) ) ) success = false;

			// 3. at least one symbol and no symbol repeated three times (eg. $$$)
			if ( success && options.symbols && ( !/[!$\-+_]/.test(results.pass) || /([!$\-+_])\1{2}/.test(results.pass) ) ) success = false;


			if (!success) {

				//[debug] console.log('Iterating', results);

				// Re-hash until conditions are met.
				scrypt (results.hash, results.pass, SCRYPT_COST_FAST, (hash) => results.hash = hash );

				results.pass = _hashToAlphabet(results.hash);

			}

		}

		return results;

	};


	/**
	 * Merge and check user options.
	 * @param {object} user_options	- User options.
	 */
	const _checkOptions = (user_options) => {

		// Start from defaults every call: `options` is module-level state, so
		// merging in place let any option (notably `variant`) leak from one
		// getPassword() call into the next.
		options = Object.assign({}, DEFAULT_OPTIONS);

		for (let opt in options)
			if (user_options.hasOwnProperty(opt) && user_options[opt] !== undefined)
				options[opt] = user_options[opt];

		options.letters = !!options.letters;
		options.numbers = !!options.numbers;
		options.symbols = !!options.symbols;

		if (!options.letters && !options.symbols && !options.numbers)
			throw new Error("At least one character set (letters, numbers, symbols) must be chosen.");

		options.length = +options.length;

		// Note: after the unary +, `typeof options.length` is always 'number' —
		// including for NaN, whose comparisons are all false. A non-numeric
		// length therefore used to pass validation and hang _checkAndIterate()
		// in an unbreakable loop. Check for a finite integer instead.
		if (!Number.isInteger(options.length) || options.length < 4 || options.length > 40)
			throw new Error("Password length must be a number between 4 and 40.");

	};


	/**
	 * Deterministic password generation main function.
	 * @param {string} password	- User Master Password.
	 * @param {string} service - User service/domain.
	 * @param {string} hashId - Precomputed hash ID.
	 * @param {object} user_options	- User options.
	 * @returns {object} Password + Hash.
	 */
	const getPassword = (password, service, hashId, user_options) => {

		// Always run, so that omitting user_options means "use the documented
		// defaults" rather than "silently reuse the previous call's options".
		_checkOptions(user_options || {});

		service = normalizeService(service);

		let pass = password + '.' + service + '.' + options.length + (+options.letters) + (+options.symbols) + (+options.numbers);

		if (options.variant && typeof options.variant === 'string') pass += '.' + options.variant;

		//[debug] console.log('String to hash', pass);

		let results = {};

		// Note: scrypt callback is called immediately, in a synchronous fashion here.
		// See https://github.com/dchest/scrypt-async-js#usage
		scrypt (pass, hashId, SCRYPT_COST, (hash) => results.hash = hash);

		results.pass = _hashToAlphabet(results.hash);
		results = _checkAndIterate(results);

		//[debug] console.log('Results', results);

		return results;

	};



	/**
	 * Generate a hash from the user ID.
	 * @param {string} id - User ID.
	 * @returns {string} Hash ID.
	 */
	const getHashId = (id) => {
		let output = '';

		// In order to create a hash from the ID using scrypt,
		// we need to generate some deterministic salt and it's
		// not a bad thing.
		// Rationale: ID is a salt. It's not a secret.
		// We are not hashing a password.
		// We are converting ID to a hash more for convenience
		// than security here.
		let salt = Math.pow(id.length, (id.match(/[aeiou]/gi) || [0,0,0]).length)+'';
		// The source table is the minimal set of characters String(Math.pow())
		// can produce here: digits, ".", the "e+" of exponent notation, and the
		// letters of "Infinity" with duplicates removed - "Infinity" deduplicated
		// is exactly "Infity", since _convert only ever needs indexOf() to find
		// one occurrence of each character. Verified minimal (19 characters, no
		// duplicates) and complete (nothing Math.pow can emit is missing; "e-"
		// cannot occur because neither base nor exponent is ever negative).
		//
		// Do NOT "correct" this to "Infinity": re-adding the duplicate letters
		// shifts every subsequent character's index, which changes the salt and
		// therefore every hash ID and every password derived from one.
		salt = _convert(salt, '0123456789.e+Infity', ALPHABET.numbers+ALPHABET.symbols+ALPHABET.letters)+'';

		//[debug] console.log('Hash ID salt',salt);

		scrypt(id, salt, SCRYPT_COST, (hash) => output = hash);

		return output;
	};


	/**
	 * If Service is a URL, it is stripped down to hostname (and
	 * perhaps port number) to improve usability.
	 * @param {string} service - User Service.
	 * @returns {string} - Normalized Service.
	 */
	const normalizeService = (service) => {

		service = service.trim().toLowerCase();

		// Strip any "scheme://" prefix.
		//
		// Until 1.2.0 this tested for the literal prefix "http" but cut using
		// indexOf('://'), which returns -1 when there is no scheme - so
		// "httpbin.org" lost two characters and became "tpbin.org". Schemes
		// other than http were not stripped at all and fell through to the "/"
		// split below, which reduced every one of them to the bare scheme, so
		// "ftp://a.com" and "ftp://b.com" both became "ftp:" and shared a
		// password. Both are fixed by matching the separator rather than the
		// scheme name.
		service = service.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');

		// if string contains any "/" take only the first part
		if (service.indexOf('.') !== -1 && service.indexOf('/') !== -1) {
			service = service.split('/');
			service = service[0];
		}

		//[debug] console.log('Normalized Service', service);

		return service;
	};


	return {
		getPassword : getPassword,
		getHashId : getHashId,
		normalizeService : normalizeService,
		version : VERSION
	};

})();


if (typeof module !== 'undefined' && module.exports) {
	module.exports = aprico;
} else {
	window.aprico = aprico;
}