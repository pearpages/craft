# 0008. craft's release number starts with the standard's version

- **Date:** 2026-12-06
- **Status:** Accepted — chosen by the owner on 2026-12-06

## Context

craft has never been released: there are no tags, no release notes and no versioning rule, and
users install whatever is on `main` (`claude plugin update` pins the newest commit). Standard v3
(#34) ends with "the release goes out through `/craft:release`", and that skill asks for the
project's versioning rule before the first release. What a repository has to do changes only
when the knowledge standard gets a new version in `standard-changes.md` (ADR-0003, P5), so that
is the change a user most needs to see in a version number.

The alternatives were:

1. No releases: `main` is the release. Nothing to maintain, but a user can't tell what changed
   or which commit gave them standard v4, and the sweep's upgrade issues have nothing to link to.
2. Independent semver from `0.1.0`. The usual choice, but the number says nothing about the
   standard, which is the contract craft has with the repositories it runs in.
3. A **major version that is the standard's version**, so craft `4.x` is the craft that writes
   and checks standard v4. This is the decision.

## Decision

- Releases are git tags `vX.Y.Z`, with notes in GitHub Releases, cut by `/craft:release`.
- **X** is the newest version in `standard-changes.md`. A new standard version is the next major.
- **Y** goes up for a change users can see that asks nothing new of repositories (a new skill, a
  new check level, a new option). **Z** goes up for a fix.
- No tag moves: users install from the marketplace, not from a tag. `plugin.json` gets no
  `version` field, so `claude plugin update` keeps following `main`.
- The first release is `v4.0.0`. It covers everything up to standard v4.

## Consequences

- (+) The version tells a repository which standard it gets: `Knowledge standard: craft v4`
  matches craft `4.x`.
- (+) The sweep's upgrade issues and the release notes can link to one release.
- (−) The major goes up with every standard version, even one that only adds a line. Majors
  will come often while the standard is young.
- (−) Users still get each `main` commit before it is released. The tag records a version; it
  doesn't gate what users install.
