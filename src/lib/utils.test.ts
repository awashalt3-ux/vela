import { describe, expect, it } from "vitest";
import { isOverdue, projectKeyFromName, slugify } from "@/lib/utils";

describe("slugify", () => {
  it("supprime les accents et les espaces", () => {
    expect(slugify("Mon Espace Été")).toBe("mon-espace-ete");
  });

  it("gère une chaîne vide", () => {
    expect(slugify("   ")).toBe("");
  });
});

describe("projectKeyFromName", () => {
  it("produit une clé courte en majuscules", () => {
    expect(projectKeyFromName("Refonte mobile")).toBe("REF");
  });
});

describe("isOverdue", () => {
  it("ignore une tâche terminée", () => {
    expect(
      isOverdue({ dueDate: "2000-01-01", completedAt: "2000-01-02T00:00:00Z" }),
    ).toBe(false);
  });

  it("détecte une échéance passée", () => {
    expect(isOverdue({ dueDate: "2000-01-01", completedAt: null })).toBe(true);
  });

  it("ignore une tâche sans échéance", () => {
    expect(isOverdue({ dueDate: null, completedAt: null })).toBe(false);
  });
});
