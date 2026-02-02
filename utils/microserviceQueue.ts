export type MicroserviceTask<T = unknown> = () => Promise<T> | T;

export type MicroserviceTaskOptions = {
  priority?: number;
};

type QueueItem = {
  task: MicroserviceTask;
  priority: number;
  seq: number;
};

export const createMicroserviceQueue = () => {
  const tasks: QueueItem[] = [];
  let running = false;
  let currentRun: Promise<void> | null = null;
  let scheduled = false;
  let seq = 0;

  const shouldDebug = () => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('dxc_debug_ms') === '1';
    } catch {
      return false;
    }
  };

  const snapshot = () => ({
    queued: tasks.length,
    running,
    scheduled,
    seq
  });

  const emitDebug = (event: string, data?: any) => {
    if (!shouldDebug()) return;
    if (typeof window !== 'undefined') {
      const w = window as any;
      if (!Array.isArray(w.__DXC_MSQ_LOG)) w.__DXC_MSQ_LOG = [];
      w.__DXC_MSQ_LOG.push({ ts: Date.now(), event, data });
      w.__DXC_MSQ_STATE = snapshot();
    }
    console.warn('[DXC][MSQ]', event, data);
  };

  const pickNextIndex = () => {
    if (tasks.length === 0) return -1;
    let bestIndex = 0;
    let best = tasks[0];
    for (let i = 1; i < tasks.length; i += 1) {
      const current = tasks[i];
      if (current.priority < best.priority) {
        best = current;
        bestIndex = i;
        continue;
      }
      if (current.priority === best.priority && current.seq < best.seq) {
        best = current;
        bestIndex = i;
      }
    }
    return bestIndex;
  };

  const runNext = () => {
    if (currentRun) return currentRun;
    currentRun = (async () => {
      if (running) return;
      running = true;
      emitDebug('run-start', snapshot());
      while (tasks.length > 0) {
        const index = pickNextIndex();
        if (index < 0) break;
        const next = tasks.splice(index, 1)[0];
        try {
          emitDebug('task-start', { priority: next.priority, seq: next.seq, queued: tasks.length });
          await next.task();
          emitDebug('task-end', { priority: next.priority, seq: next.seq, queued: tasks.length });
        } catch (e) {
          console.error('Microservice task failed', e);
          emitDebug('task-error', e instanceof Error ? e.message : 'unknown error');
        }
      }
      running = false;
      currentRun = null;
      emitDebug('run-end', snapshot());
    })();
    return currentRun;
  };

  const enqueue = <T>(task: MicroserviceTask<T>, options: MicroserviceTaskOptions = {}) => {
    const priority = Number.isFinite(options.priority) ? (options.priority as number) : 5;
    tasks.push({ task: task as MicroserviceTask, priority, seq });
    seq += 1;
    emitDebug('enqueue', { priority, seq: seq - 1, queued: tasks.length });
    if (!scheduled) {
      scheduled = true;
      Promise.resolve().then(() => {
        scheduled = false;
        void runNext();
      });
    }
  };

  const drain = async () => {
    await runNext();
  };

  return { enqueue, drain };
};
