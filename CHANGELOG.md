# Changelog
All notable changes to `aprico-gen` will be documented in this file.

## 1.2.0 - 2026-07-29

### Changed — this affects generated passwords for some services

`normalizeService()` now strips any `scheme://` prefix. Previously it tested for
the literal prefix `http` but cut the string using `indexOf('://')`, which
returns `-1` when no scheme is present. Two bugs followed, and both are fixed:

- **Names beginning with `http` lost two characters.** `httpbin.org` normalized
  to `tpbin.org`, so the same site derived different passwords depending on
  whether you typed the scheme. Affected any service starting with `http`:
  `httpbin.org`, `httpster.io`, `http2.pro`.
- **Every non-http scheme collapsed to the bare scheme.** `ftp://a.com` and
  `ftp://b.com` both normalized to `ftp:` and therefore produced the *same
  password*. This affected `ftp://`, `sftp://`, `ssh://` and any custom scheme.

This restores the behaviour the README has always documented ("stripped down to
hostname only").

**If a password stopped working**, you are not locked out. Type the old
normalized form as the service to reproduce the old password exactly:

| you used to type | type this to recover the old password |
|---|---|
| `httpbin.org` | `tpbin.org` |
| `http2.pro` | `tp2.pro` |
| `ftp://anything.com` | `ftp:` |

Then change the password on that service and re-generate it normally.

Passwords for services **not** matching those shapes are unchanged — all
existing test vectors still pass, which is what proves it.

### Fixed
- A non-numeric `length` option (`NaN`, `"abc"`, `{}`, or an explicit
  `undefined`) passed validation and hung `_checkAndIterate()` in an infinite
  loop. `length` is now validated as a finite integer and throws instead.
- Options no longer leak between calls. `options` is module-level state that was
  merged in place, so omitting `variant` silently reused the previous call's
  value, and a call with no options at all inherited the previous call's
  `length`. Each call now starts from the documented defaults.

### Added
- Test coverage for option validation, service normalization, and a check that
  the exported `version` matches `package.json`.

### Documentation
- README now states that output is not uniformly distributed over the alphabet
  and that a 20-character password is worth roughly 112 bits rather than the
  ~120 implied by the alphabet size. The underlying conversion is deliberately
  *not* being changed, as that would alter every password ever generated.

### Internal
- Test runner moved from Mocha to `node --test`; minifier from `uglify-es` to
  `terser`. 140 packages to 13, and no remaining audit advisories.

## 1.1.1 - 2020-08-03
### Fixed
- Updated Mocha dependency due to a security issue
- README.md updated
- Clarified in code that `script-async` is used in a synchronous way

## 1.1.0 - 2018-12-29
### Added
- Unit Tests
- README.md description
- CHANGELOG.md

## 1.0.0 - 2018-10-22
### Added
- First Public release.
