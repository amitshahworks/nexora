"use strict";
/**
 * Shared helper functions used during database seeding.
 *
 * These utilities keep seed files focused on business data while centralizing
 * common operations such as password hashing and random data generation.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = hashPassword;
exports.randomPhone = randomPhone;
exports.pickRandom = pickRandom;
const bcrypt_1 = __importDefault(require("bcrypt"));
/**
 * Hashes a plain-text password using the same algorithm as the application.
 */
async function hashPassword(password) {
    return bcrypt_1.default.hash(password, 10);
}
/**
 * Generates a random Indian mobile number for development data.
 */
function randomPhone() {
    return ("9" +
        Math.floor(100000000 + Math.random() * 900000000));
}
/**
 * Returns a random item from the provided collection.
 */
function pickRandom(items) {
    return items[Math.floor(Math.random() * items.length)];
}
//# sourceMappingURL=helpers.js.map