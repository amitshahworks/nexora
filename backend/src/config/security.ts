/**
 * Security-related application constants.
 *
 * Centralizing security configuration avoids magic numbers across services and
 * keeps future policy changes simple.
 */

export const BCRYPT_ROUNDS = 10;

export const ACCESS_TOKEN_EXPIRES_IN = "15m";

export const REFRESH_TOKEN_EXPIRES_IN = "7d";