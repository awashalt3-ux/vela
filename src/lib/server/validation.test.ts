import { describe, expect, it } from "vitest";
import {
  LIMITS,
  asDateColumn,
  enumValue,
  hexColor,
  optionalIdList,
  requireString,
  sanitizeMimeType,
} from "@/lib/server/validation";

describe("requireString", () => {
  it("renvoie la valeur nettoyée", () => {
    expect(requireString("  Migration  ", "nom", 1, 40)).toBe("Migration");
  });

  it("refuse les valeurs non textuelles", () => {
    expect(() => requireString(42, "nom")).toThrow(/invalide/);
  });

  it("refuse une valeur trop longue", () => {
    expect(() =>
      requireString("a".repeat(LIMITS.shortText + 1), "titre"),
    ).toThrow(/trop long/);
  });
});

describe("hexColor", () => {
  it("normalise la casse", () => {
    expect(hexColor("#AABBCC", "couleur")).toBe("#aabbcc");
  });

  it("refuse une couleur nommée", () => {
    expect(() => hexColor("red", "couleur")).toThrow(/hexadécimale/);
  });
});

describe("asDateColumn", () => {
  it("accepte une date valide", () => {
    expect(asDateColumn("2026-02-28")).toBe("2026-02-28");
  });

  it("refuse le 30 février", () => {
    expect(() => asDateColumn("2026-02-30")).toThrow(/date valide/);
  });

  it("refuse une chaîne libre", () => {
    expect(() => asDateColumn("demain")).toThrow(/date valide/);
  });
});

describe("sanitizeMimeType", () => {
  it("conserve les types passifs", () => {
    expect(sanitizeMimeType("image/png")).toBe("image/png");
  });

  it("neutralise le contenu actif", () => {
    expect(sanitizeMimeType("text/html")).toBe("application/octet-stream");
    expect(sanitizeMimeType("image/svg+xml")).toBe(
      "application/octet-stream",
    );
    expect(sanitizeMimeType("application/javascript")).toBe(
      "application/octet-stream",
    );
  });
});

describe("enumValue", () => {
  it("accepte une valeur autorisée", () => {
    expect(enumValue("high", ["high", "low"] as const, "priorité")).toBe(
      "high",
    );
  });

  it("refuse une valeur inconnue", () => {
    expect(() => enumValue("later", ["high", "low"] as const, "priorité")).toThrow(
      /invalide/,
    );
  });
});

describe("optionalIdList", () => {
  it("déduplique les identifiants", () => {
    expect(optionalIdList(["a", "b", "a"], "libellés")).toEqual(["a", "b"]);
  });

  it("refuse un mélange de types", () => {
    expect(() => optionalIdList(["a", 2], "libellés")).toThrow(/invalide/);
  });
});
