/**
 * Shared helper functions used during database seeding.
 *
 * These utilities keep seed files focused on business data while centralizing
 * common operations such as password hashing and random data generation.
 */

import bcrypt from "bcrypt";

/**
 * Hashes a plain-text password using the same algorithm as the application.
 */
export async function hashPassword(
  password: string
): Promise<string> {
  return bcrypt.hash(password, 10);
}

/**
 * Generates a random Indian mobile number for development data.
 */
export function randomPhone(): string {
  return (
    "9" +
    Math.floor(
      100000000 + Math.random() * 900000000
    )
  );
}

/**
 * Returns a random item from the provided collection.
 */
export function pickRandom<T>(items: T[]): T {
  return items[
    Math.floor(Math.random() * items.length)
  ];
}