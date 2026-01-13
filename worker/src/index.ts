import { DurableObject } from "cloudflare:workers";

interface SyncRequest {
  data: unknown;
  timestamp: number;
  clientId: string;
}

interface SyncResponse {
  data: unknown;
  timestamp: number;
  conflict: boolean;
}

/**
 * PhysioDataStore - A Durable Object that stores clinic data as a JSON blob
 * Uses Last-Write-Wins (LWW) conflict resolution based on timestamps
 */
export class PhysioDataStore extends DurableObject {
  async sync(req: SyncRequest): Promise<SyncResponse> {
    // Get current cloud state
    const cloudDataStr = await this.ctx.storage.get<string>("data");
    const cloudTimestampStr = await this.ctx.storage.get<string>("timestamp");

    const cloudTimestamp = cloudTimestampStr ? parseInt(cloudTimestampStr, 10) : 0;
    const clientTherapistCount = (req.data as any)?.therapists?.length || 0;
    const cloudTherapistCount = cloudDataStr ? JSON.parse(cloudDataStr).therapists?.length || 0 : 0;

    console.log(`[DO-Sync] Client: ${clientTherapistCount} therapists (ts:${req.timestamp}) vs Cloud: ${cloudTherapistCount} therapists (ts:${cloudTimestamp})`);

    // Last-Write-Wins: if client timestamp is newer, accept update
    if (req.timestamp >= cloudTimestamp) {
      // Client wins - store new data
      console.log(`[DO-Sync] Accepting client data (${req.timestamp} >= ${cloudTimestamp})`);
      await this.ctx.storage.put("data", JSON.stringify(req.data));
      await this.ctx.storage.put("timestamp", req.timestamp.toString());
      console.log(`[DO-Sync] Data saved to storage`);

      return {
        data: req.data,
        timestamp: req.timestamp,
        conflict: false,
      };
    } else {
      // Server has newer data - return it to client for merge
      console.log(`[DO-Sync] Conflict: cloud is newer (${req.timestamp} < ${cloudTimestamp})`);
      const cloudData = cloudDataStr ? JSON.parse(cloudDataStr) : null;
      return {
        data: cloudData,
        timestamp: cloudTimestamp,
        conflict: true,
      };
    }
  }

  async getData(): Promise<SyncResponse> {
    const dataStr = await this.ctx.storage.get<string>("data");
    const timestampStr = await this.ctx.storage.get<string>("timestamp");

    return {
      data: dataStr ? JSON.parse(dataStr) : null,
      timestamp: timestampStr ? parseInt(timestampStr, 10) : 0,
      conflict: false,
    };
  }
}

/**
 * Worker handler - routes sync requests to Durable Object
 */
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Handle CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // Health check
    if (url.pathname === "/health") {
      return new Response(JSON.stringify({ status: "ok" }), {
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Sync endpoint
    if (url.pathname === "/api/sync" && request.method === "POST") {
      try {
        const req = (await request.json()) as SyncRequest;

        // Get or create Durable Object stub using clinic ID from request
        // For now, use a single shared instance per app (can extend for multi-clinic later)
        const id = env.PHYSIO_DATA_STORE.idFromName("default");
        const stub = env.PHYSIO_DATA_STORE.get(id);

        // Call sync method on DO
        const response = await stub.sync(req);

        return new Response(JSON.stringify(response), {
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      } catch (error) {
        console.error("Sync error:", error);
        return new Response(
          JSON.stringify({
            error: "Sync failed",
            message: error instanceof Error ? error.message : "Unknown error",
          }),
          { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }

    // Get current data endpoint
    if (url.pathname === "/api/data" && request.method === "GET") {
      try {
        const id = env.PHYSIO_DATA_STORE.idFromName("default");
        const stub = env.PHYSIO_DATA_STORE.get(id);
        const response = await stub.getData();

        return new Response(JSON.stringify(response), {
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      } catch (error) {
        console.error("Get data error:", error);
        return new Response(
          JSON.stringify({
            error: "Failed to get data",
            message: error instanceof Error ? error.message : "Unknown error",
          }),
          { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }

    return new Response("Not Found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
