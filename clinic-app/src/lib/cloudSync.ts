/**
 * CloudSync - Manages synchronization of clinic data with Cloudflare Durable Objects
 * Uses Last-Write-Wins (LWW) conflict resolution based on timestamps
 */

export interface SyncRequest {
  data: unknown;
  timestamp: number;
  clientId: string;
}

export interface SyncResponse {
  data: unknown;
  timestamp: number;
  conflict: boolean;
}

export class CloudSync {
  private workerUrl: string = "";
  private clientId: string = "";
  private lastSyncTime: number = 0;
  private syncInProgress: boolean = false;
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  private onConflictCallback: ((cloudData: unknown) => void) | null = null;

  /**
   * Initialize CloudSync with worker URL and unique client ID
   */
  init(workerUrl: string, clientId: string): void {
    this.workerUrl = workerUrl;
    this.clientId = clientId;
    console.log(
      `[CloudSync] Initialized with worker: ${workerUrl}, clientId: ${clientId}`
    );
  }

  /**
   * Register callback for conflict resolution
   */
  onConflict(callback: (cloudData: unknown) => void): void {
    this.onConflictCallback = callback;
  }

  /**
   * Sync local data to cloud
   * Returns true if sync succeeded without conflict, false if conflict detected
   */
  async syncData(data: unknown): Promise<boolean> {
    // When deployed to Cloudflare Pages, use relative URLs (same origin)
    const apiBase = this.workerUrl || window.location.origin;

    if (this.syncInProgress) {
      console.log("[CloudSync] Sync already in progress, skipping");
      return false;
    }

    this.syncInProgress = true;

    try {
      const request: SyncRequest = {
        data,
        timestamp: Date.now(),
        clientId: this.clientId,
      };

      const response = await fetch(`${apiBase}/api/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        console.error(
          `[CloudSync] Sync failed with status ${response.status}`
        );
        return false;
      }

      const result = (await response.json()) as SyncResponse;
      this.lastSyncTime = Date.now();

      if (result.conflict) {
        console.log(
          "[CloudSync] Conflict detected, cloud has newer data",
          result.data
        );
        if (this.onConflictCallback) {
          this.onConflictCallback(result.data);
        }
        return false;
      }

      console.log("[CloudSync] Sync successful, no conflict");
      return true;
    } catch (error) {
      console.error("[CloudSync] Sync error:", error);
      return false;
    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * Pull latest data from cloud
   */
  async pullData(): Promise<unknown> {
    const apiBase = this.workerUrl || window.location.origin;
    console.log("[CloudSync] Pulling from", apiBase);

    try {
      const response = await fetch(`${apiBase}/api/data`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        console.error(
          `[CloudSync] Pull failed with status ${response.status}`
        );
        return null;
      }

      const result = (await response.json()) as SyncResponse;
      console.log("[CloudSync] Pulled data from cloud:", result);
      return result.data;
    } catch (error) {
      console.error("[CloudSync] Pull error:", error);
      return null;
    }
  }

  /**
   * Start automatic sync timer with callback to get current data
   */
  startAutoSync(intervalMs: number = 30000, getDataFn?: () => unknown): void {
    if (this.syncTimer) {
      console.warn("[CloudSync] Auto sync already running");
      return;
    }

    console.log(
      `[CloudSync] Starting auto sync with interval ${intervalMs}ms`
    );

    this.syncTimer = setInterval(() => {
      if (getDataFn) {
        const data = getDataFn();
        this.syncData(data).catch((e: any) =>
          console.error("[CloudSync] Auto sync failed:", e)
        );
      }
    }, intervalMs);
  }

  /**
   * Stop automatic sync
   */
  stopAutoSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
      console.log("[CloudSync] Auto sync stopped");
    }
  }

  /**
   * Get last sync time (useful for UI)
   */
  getLastSyncTime(): number {
    return this.lastSyncTime;
  }

  /**
   * Check if sync is in progress
   */
  isSyncing(): boolean {
    return this.syncInProgress;
  }
}

// Singleton instance
export const cloudSync = new CloudSync();
