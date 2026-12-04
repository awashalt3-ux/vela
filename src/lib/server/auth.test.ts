import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/server/auth";

describe("mots de passe", () => {
  it("produit un hachage pbkdf2 vérifiable", async () => {
    const stored = await hashPassword("motdepasse1");
    expect(stored.startsWith("pbkdf2$sha256$")).toBe(true);
    await expect(verifyPassword("motdepasse1", stored)).resolves.toBe(true);
  });

  it("refuse un mauvais mot de passe", async () => {
    const stored = await hashPassword("motdepasse1");
    await expect(verifyPassword("motdepasse2", stored)).resolves.toBe(false);
  });

  it("ne réutilise pas le même sel", async () => {
    const first = await hashPassword("motdepasse1");
    const second = await hashPassword("motdepasse1");
    expect(first).not.toBe(second);
  });

  it("refuse une empreinte inconnue", async () => {
    await expect(verifyPassword("motdepasse1", "plain$motdepasse1")).resolves.toBe(
      false,
    );
  });
});
