/**
 * Balance Manager — integer-cent arithmetic wrapper
 *
 * All money operations go through toCents / fromCents so that the rest of the
 * withdrawal code never touches raw floating-point dollar values.
 *
 * The existing walletSync.helper functions (deductFromWalletSources,
 * restoreToWalletSources) are reused as-is — this module just makes sure the
 * amounts crossing that boundary are cleanly rounded.
 */

/**
 * Convert a dollar amount to integer cents.
 * @param {number} amount  e.g. 99.99
 * @returns {number}       e.g. 9999
 */
export function toCents (amount) {
  return Math.round(Number(amount) * 100)
}

/**
 * Convert integer cents back to a dollar amount with two-decimal precision.
 * @param {number} cents  e.g. 9999
 * @returns {number}      e.g. 99.99
 */
export function fromCents (cents) {
  return Math.round(Number(cents)) / 100
}

/**
 * Round a dollar amount to exactly two decimal places.
 * Useful for clamping values before DB writes.
 * @param {number} amount
 * @returns {number}
 */
export function roundMoney (amount) {
  return fromCents(toCents(amount))
}

/**
 * Safely subtract two dollar amounts and return a result >= 0.
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function safeSub (a, b) {
  const result = toCents(a) - toCents(b)
  return fromCents(Math.max(0, result))
}

/**
 * Safely add two dollar amounts.
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function safeAdd (a, b) {
  return fromCents(toCents(a) + toCents(b))
}
