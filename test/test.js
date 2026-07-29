/*!
 * aprico-gen Unit Test
 * Copyright (c) 2018 Pino Ceniccola | GPLv3
 * https://aprico.org
 */


const { describe, it } = require('node:test');
const assert = require('node:assert');
const aprico = require('../aprico-gen.js');


const vectors = [
	{
		id: "",
		password: "",
		service: "",
		options: {
			length : 20,
			letters : true,
			numbers : true,
			symbols	: true,
			variant : false
		},
		normalizedService: "",
		hashId: "f9e5ce41fc655f8cdd2a103e0ed7b1db99a4618f517d6aa324e406268a650d96",
		result: "fx73Z74EXkaY+_VHk$nS"
	},
	{
		id: "user@email.com",
		password: "letmein",
		service: "MyApp",
		options: {
			length : 20,
			letters : true,
			numbers : true,
			symbols	: true,
			variant : false
		},
		normalizedService: "myapp",
		hashId: "263f5a46fc0abcee64e59c086327b15cc07f0ec7b7fc16ee2ca5b791e6e63477",
		result: "vnscMKN_9z5a$cQC+J8G"
	},
	{
		id: "user@email.com",
		password: "letmein",
		service: "MyApp",
		options: {
			length : 20,
			letters : true,
			numbers : true,
			symbols	: true,
			variant : "with variant"
		},
		normalizedService: "myapp",
		hashId: "263f5a46fc0abcee64e59c086327b15cc07f0ec7b7fc16ee2ca5b791e6e63477",
		result: "rge+JLaxyR39$NPDtbgb"
	},
	{
		id: "Another ID",
		password: "letters only",
		service: "https://some.domain.com:3000/login/page.html",
		options: {
			length : 20,
			letters : true,
			numbers : false,
			symbols	: false,
			variant : false
		},
		normalizedService: "some.domain.com:3000",
		hashId: "dafed7cc719e8d55108b5ba9625a4985fc34c138dd70a878cb8e94e79610f731",
		result: "APshNhiXrqyBcAyVfmjJ"
	},
	{
		id: "Why not Emoji? 👀",
		password: "strong password",
		service: "www.website.com/login",
		options: {
			length : 40,
			letters : true,
			numbers : true,
			symbols	: true,
			variant : false
		},
		normalizedService: "www.website.com",
		hashId: "4eb53750b4fd13c391db04e264e42670558332a48c55aac47f9ebe028a5abdba",
		result: "n!7a55Ga6bcH58en$K-mYd!!GD+h9LNpp+Ey$76E"
	},
	{
		id: "Very long id: His talent was as natural as the pattern that was made by the dust on a butterfly's wings. At one time he understood it no more than the butterfly did and he did not know when it was brushed or marred.",
		password: "5-digit PIN",
		service: "CustomService",
		options: {
			length : 5,
			letters : false,
			numbers : true,
			symbols	: false,
			variant : false
		},
		normalizedService: "customservice",
		hashId: "dabfadb8520288cf28cda3e95b3b16c30c33d0fac92a1e0e0dbb2773741c5f43",
		result: "16549"
	},
	{
		id: "Another Test",
		password: "with emoji 🙃",
		service: "http://intranet.lan/login",
		options: {
			length : 10,
			letters : true,
			numbers : true,
			symbols	: true,
			variant : false
		},
		normalizedService: "intranet.lan",
		hashId: "adac3e4cca4aa5b3628192973d1f138714aada28590f919b75a06b3317366d1e",
		result: "mbK$ity8$L"
	},
	{
		id: "Last one.",
		password: "very long password: His talent was as natural as the pattern that was made by the dust on a butterfly's wings. At one time he understood it no more than the butterfly did and he did not know when it was brushed or marred.",
		service: "https://accounts.google.com/signin/v2/identifier?continue=https%3A%2F%2Fmail.google.com%2Fmail%2F&service=mail",
		options: {
			length : 20,
			letters : false,
			numbers : true,
			symbols	: true,
			variant : false
		},
		normalizedService: "accounts.google.com",
		hashId: "e3a29d04caeedd882d407528488b0d597fa4192ccbe1d6948eafc7b908465905",
		result: "8-!1-!4!5!__426$$278"
	}
]



describe("aprico-gen Unit Tests", () => {

	// Note: these are synchronous, so they take no callback. Under node:test the
	// first parameter is the TestContext, not mocha's `done`.
	it("should normalize services", () => {
		vectors.forEach(v => {
			let service = aprico.normalizeService(v.service);
			assert.strictEqual(service, v.normalizedService);
		});
	});

	it("should generate correct Hash IDs", () => {
		vectors.forEach(v => {
			let hashId = aprico.getHashId(v.id);
			assert.strictEqual(hashId, v.hashId);
		});
	});

	it("should generate correct passwords", () => {
		vectors.forEach(v => {
			let results = aprico.getPassword(v.password, v.normalizedService, v.hashId, v.options);
			assert.strictEqual(results.pass, v.result);
		});
	});

});


describe("aprico-gen service normalization", () => {

	// The 8 vectors above are the contract: they must never move. These cover
	// the scheme handling changed in 1.2.0, where the old code tested for the
	// literal prefix "http" but cut using indexOf('://').
	const cases = [
		// unchanged by 1.2.0 - these are the shapes the golden vectors rely on
		['https://www.website.com/login',                'www.website.com'],
		['https://some.domain.com:3000/login/page.html', 'some.domain.com:3000'],
		['http://intranet.lan/login',                    'intranet.lan'],
		['www.website.com/login',                        'www.website.com'],
		['MyApp',                                        'myapp'],
		['CustomService',                                'customservice'],
		['',                                             ''],
		['HTTPS://X.COM',                                'x.com'],
		['  https://x.com  ',                            'x.com'],
		['website.com',                                  'website.com'],
		['localhost:8080',                               'localhost:8080'],
		// a scheme needs "://" - a bare colon is not stripped
		['mailto:foo@bar.com',                           'mailto:foo@bar.com'],

		// fixed in 1.2.0: "http" prefix without a scheme separator was losing
		// two characters ("httpbin.org" -> "tpbin.org")
		['httpbin.org',                                  'httpbin.org'],
		['httpster.io',                                  'httpster.io'],
		['http2.pro',                                    'http2.pro'],
		['HTTPBin.org',                                  'httpbin.org'],

		// fixed in 1.2.0: non-http schemes were not stripped at all and fell
		// through to the "/" split, collapsing to the bare scheme - so every
		// ftp:// service shared one password
		['ftp://files.example.com',                      'files.example.com'],
		['ftp://other.example.org',                      'other.example.org'],
		['sftp://a.com',                                 'a.com'],
		['ssh://b.net',                                  'b.net'],
		['myapp://c.io',                                 'c.io'],
		['s3://bucket',                                  'bucket']
	];

	cases.forEach(([input, expected]) => {
		it(`should normalize ${JSON.stringify(input)} to ${JSON.stringify(expected)}`, () => {
			assert.strictEqual(aprico.normalizeService(input), expected);
		});
	});

	it("should no longer collapse different hosts under the same scheme", () => {
		const a = aprico.normalizeService('ftp://files.example.com');
		const b = aprico.normalizeService('ftp://other.example.org');
		assert.notStrictEqual(a, b);
	});

	// The pre-1.2.0 password for an affected service is still reachable by
	// typing the old mangled form, which is the documented recovery path.
	it("should let an affected user recover the old password by typing the mangled form", () => {
		const hashId = aprico.getHashId("user@email.com");
		const opts = { length: 20, letters: true, numbers: true, symbols: true, variant: false };
		// pre-1.2.0, "httpbin.org" normalized to "tpbin.org"
		const recovered = aprico.getPassword("letmein", "tpbin.org", hashId, opts).pass;
		const current   = aprico.getPassword("letmein", "httpbin.org", hashId, opts).pass;
		assert.notStrictEqual(recovered, current);
		assert.strictEqual(aprico.normalizeService("tpbin.org"), "tpbin.org");
	});

});


describe("aprico-gen package metadata", () => {

	// VERSION is hardcoded in aprico-gen.js and duplicated in package.json.
	// Nothing keeps them in sync, so assert it rather than rely on discipline.
	it("should expose a version matching package.json", () => {
		assert.strictEqual(aprico.version, require('../package.json').version);
	});

});


describe("aprico-gen option validation", () => {

	const hashId = aprico.getHashId("user@email.com");
	const base = { length: 20, letters: true, numbers: true, symbols: true, variant: false };
	const withLength = (length) => Object.assign({}, base, { length: length });

	// Regression: a non-numeric length used to survive validation as NaN and
	// spin _checkAndIterate()'s while-loop forever. Mocha's default 2s timeout
	// is what catches a regression here — these would hang, not fail.
	// Labelled explicitly: JSON.stringify renders NaN, Infinity and null
	// identically as "null", which would make three of these indistinguishable.
	[
		[ "abc",    '"abc"'    ],
		[ {},       "{}"       ],
		[ [],       "[]"       ],
		[ NaN,      "NaN"      ],
		[ Infinity, "Infinity" ],
		[ 20.5,     "20.5"     ],
		[ null,     "null"     ],
		[ 3,        "3 (below minimum)" ],
		[ 41,       "41 (above maximum)" ]
	].forEach(([bad, label]) => {
		it(`should reject length ${label} instead of hanging`, () => {
			assert.throws(
				() => aprico.getPassword("letmein", "myapp", hashId, withLength(bad)),
				/Password length must be a number between 4 and 40/
			);
		});
	});

	it("should accept a numeric string length", () => {
		assert.strictEqual(
			aprico.getPassword("letmein", "myapp", hashId, withLength("20")).pass.length,
			20
		);
	});

	it("should treat an explicitly undefined length as absent", () => {
		assert.strictEqual(
			aprico.getPassword("letmein", "myapp", hashId, withLength(undefined)).pass.length,
			20
		);
	});

	it("should require at least one character set", () => {
		assert.throws(
			() => aprico.getPassword("letmein", "myapp", hashId,
				{ length: 20, letters: false, numbers: false, symbols: false, variant: false }),
			/At least one character set/
		);
	});

	// Regression: `options` is module-level state that used to be merged in
	// place, so an omitted key inherited the previous call's value.
	it("should not leak variant into a later call that omits it", () => {
		const expected = aprico.getPassword("letmein", "myapp", hashId, base).pass;

		aprico.getPassword("letmein", "myapp", hashId,
			Object.assign({}, base, { variant: "some variant" }));

		const omitted = aprico.getPassword("letmein", "myapp", hashId,
			{ length: 20, letters: true, numbers: true, symbols: true }).pass;

		assert.strictEqual(omitted, expected);
	});

	it("should fall back to documented defaults when options are omitted", () => {
		const expected = aprico.getPassword("letmein", "myapp", hashId, base).pass;

		aprico.getPassword("letmein", "myapp", hashId,
			{ length: 8, letters: true, numbers: false, symbols: false, variant: false });

		assert.strictEqual(aprico.getPassword("letmein", "myapp", hashId).pass, expected);
	});

});

