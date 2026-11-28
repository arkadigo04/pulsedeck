import { prisma } from "@/lib/prisma";
import { publishPost } from "@/lib/publisher";

export interface SchedulerState {
  started: boolean;
  isRunning: boolean;
  lastRunAt: string | null;
  lastProcessedCount: number;
  lastError: string | null;
  intervalId?: ReturnType<typeof setInterval>;
}

const globalForScheduler = globalThis as unknown as {
  __pulseDeckScheduler?: SchedulerState;
};

function getState(): SchedulerState {
  if (!globalForScheduler.__pulseDeckScheduler) {
    globalForScheduler.__pulseDeckScheduler = {
      started: false,
      isRunning: false,
      lastRunAt: null,
      lastProcessedCount: 0,
      lastError: null,
    };
  }
  return globalForScheduler.__pulseDeckScheduler;
}

export interface ProcessDueResult {
  skipped: boolean;
  processed: number;
  published: number;
  failed: number;
}

export async function processDuePosts(): Promise<ProcessDueResult> {
  const state = getState();
  if (state.isRunning) {
    return { skipped: true, processed: 0, published: 0, failed: 0 };
  }

  state.isRunning = true;
  state.lastError = null;
  let processed = 0;
  let published = 0;
  let failed = 0;

  try {
    const now = new Date();
    const duePosts = await prisma.post.findMany({
      where: {
        status: "SCHEDULED",
        scheduledAt: { lte: now },
      },
      orderBy: { scheduledAt: "asc" },
      select: { id: true },
    });

    for (const item of duePosts) {
      processed += 1;
      try {
        const result = await publishPost(item.id);
        if (result?.status === "PUBLISHED") {
          published += 1;
        } else {
          failed += 1;
        }
      } catch (err) {
        failed += 1;
        console.error(`[PulseDeck Scheduler] Error publishing post ${item.id}:`, err);
      }
    }

    state.lastProcessedCount = processed;
    return { skipped: false, processed, published, failed };
  } catch (err) {
    state.lastError = err instanceof Error ? err.message : "Scheduler error";
    console.error("[PulseDeck Scheduler] Unexpected error:", err);
    return { skipped: false, processed, published, failed };
  } finally {
    state.isRunning = false;
    state.lastRunAt = new Date().toISOString();
  }
}

export function startScheduler(): void {
  const state = getState();
  if (state.started) {
    return;
  }

  state.started = true;
  state.intervalId = setInterval(() => {
    void processDuePosts();
  }, 60_000);

  if (typeof state.intervalId.unref === "function") {
    state.intervalId.unref();
  }

  console.info("[PulseDeck Scheduler] Background cron started (interval: 60s)");
}

export function getSchedulerStatus() {
  const state = getState();
  return {
    active: state.started,
    isRunning: state.isRunning,
    lastRunAt: state.lastRunAt,
    lastProcessedCount: state.lastProcessedCount,
    lastError: state.lastError,
  };
}
