// The shape every drift check returns. Types only: the checks and drift.mjs import it for JSDoc.

/**
 * One thing a check found.
 * @typedef {{
 *   check: string,
 *   level: 'fail' | 'report',
 *   file: string,
 *   line: number,
 *   message: string,
 *   fixWith: string,
 * }} Finding
 *   `fail` is a fact (a path that isn't there); `report` needs a person's judgement.
 *   `fixWith` is the craft skill that fixes it.
 */

export {};
