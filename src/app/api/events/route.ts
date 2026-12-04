import { requireUser } from "@/lib/server/auth";
import { errorResponse } from "@/lib/server/errors";
import { currentVersion, subscribe } from "@/lib/server/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Fréquence du battement qui maintient la connexion ouverte à travers les proxys. */
const HEARTBEAT_MS = 25_000;

/**
 * Flux d'événements côté client (Server-Sent Events).
 *
 * Chaque mutation publiée sur `publishChange` envoie la nouvelle version ; le
 * client relit alors l'espace de travail. Cela supplée le rafraîchissement
 * périodique qui obligeait chaque onglet à retélécharger le snapshot complet
 * toutes les dix secondes.
 */
export async function GET(request: Request) {
  try {
    await requireUser();
  } catch (error) {
    return errorResponse(error);
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let unsubscribe = () => {};
      // Objet mutable : `cleanup` doit voir le minuteur créé plus bas.
      const timers: { heartbeat?: ReturnType<typeof setInterval> } = {};

      function send(payload: string) {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(payload));
        } catch {
          cleanup();
        }
      }

      function cleanup() {
        if (closed) return;
        closed = true;
        unsubscribe();
        if (timers.heartbeat) clearInterval(timers.heartbeat);
        try {
          controller.close();
        } catch {
          // Le flux est déjà fermé côté client.
        }
      }

      send("retry: 3000\n\n");
      send(`data: {"version":${currentVersion()}}\n\n`);
      unsubscribe = subscribe((version) => {
        send(`data: {"version":${version}}\n\n`);
      });
      timers.heartbeat = setInterval(() => send(": ping\n\n"), HEARTBEAT_MS);

      request.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      // Le navigateur a fermé la connexion.
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      // Empêche la mise en tampon par un proxy intermédiaire.
      "X-Accel-Buffering": "no",
    },
  });
}
