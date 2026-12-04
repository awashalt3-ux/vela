/**
 * Les détails techniques d'une erreur ne sont renvoyés au client que lorsque
 * `VELA_DEBUG=1` : ils peuvent contenir des noms de colonnes, des messages du
 * pilote SQL ou des chemins serveur.
 */
const EXPOSE_ERROR_DETAIL = process.env.VELA_DEBUG === "1";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (error instanceof SyntaxError) {
    return Response.json(
      { error: "Le corps de la requête est invalide." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  console.error(error);
  return Response.json(
    {
      error: "Une erreur interne est survenue.",
      ...(EXPOSE_ERROR_DETAIL
        ? { detail: error instanceof Error ? error.message : String(error) }
        : {}),
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}
