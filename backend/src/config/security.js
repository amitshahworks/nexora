"use strict";
/**
 * Security-related application constants.
 *
 * Centralizing security configuration avoids magic numbers across services and
 * keeps future policy changes simple.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.REFRESH_TOKEN_EXPIRES_IN = exports.ACCESS_TOKEN_EXPIRES_IN = exports.BCRYPT_ROUNDS = void 0;
exports.BCRYPT_ROUNDS = 10;
exports.ACCESS_TOKEN_EXPIRES_IN = "15m";
exports.REFRESH_TOKEN_EXPIRES_IN = "7d";
//# sourceMappingURL=security.js.map