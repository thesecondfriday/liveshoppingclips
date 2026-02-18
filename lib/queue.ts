import { Queue } from 'bullmq';

let connection: { host: string; port: number; password?: string } | undefined;

function getRedisConnection() {
  if (connection) return connection;

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error('REDIS_URL environment variable is not set');
  }

  const url = new URL(redisUrl);
  connection = {
    host: url.hostname,
    port: parseInt(url.port || '6379'),
    password: url.password || undefined,
  };

  return connection;
}

export const QUEUE_NAME = 'stream-processing';

let _queue: Queue | null = null;

export function getQueue(): Queue {
  if (!_queue) {
    _queue = new Queue(QUEUE_NAME, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 1,
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 50 },
      },
    });
  }
  return _queue;
}

export interface StreamJobData {
  jobId: string;
  userId: string;
  streamUrl: string;
}

export async function addStreamJob(data: StreamJobData): Promise<string> {
  const queue = getQueue();
  const job = await queue.add('process-stream', data, {
    jobId: data.jobId,
  });
  return job.id!;
}
