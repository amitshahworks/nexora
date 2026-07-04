import bcrypt from "bcrypt";

export async function hashPassword(
  password: string
) {
  return bcrypt.hash(password, 10);
}

export function randomPhone() {
  return (
    "9" +
    Math.floor(
      100000000 + Math.random() * 900000000
    )
  );
}

export function pickRandom<T>(
  items: T[]
): T {
  return items[
    Math.floor(
      Math.random() * items.length
    )
  ];
}