import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../database/prisma.service';

function redisConnection() {
  const url = new URL(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379');
  return { host: url.hostname, port: Number(url.port || 6379), username: url.username || undefined, password: url.password || undefined, db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0, ...(url.protocol === 'rediss:' ? { tls: {} } : {}) };
}

@Injectable()
export class MediaService implements OnModuleDestroy {
  private readonly queue = new Queue('mayan-media-transcode', { connection: redisConnection() });
  private readonly s3: S3Client;
  private readonly bucket = process.env.MEDIA_BUCKET;
  constructor(private readonly redis: RedisService, private readonly prisma: PrismaService) {
    this.s3 = new S3Client({ region: process.env.AWS_REGION ?? 'auto', endpoint: process.env.S3_ENDPOINT || undefined,
      credentials: process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY ? { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY } : undefined });
  }
  async createUploadUrl(input: { contentId: string; fileName: string; contentType: string }) {
    if (!this.bucket) throw new ServiceUnavailableException('Media storage is not configured');
    const content = await this.prisma.content.findUnique({ where: { id: input.contentId }, select: { id: true } });
    if (!content) throw new ServiceUnavailableException('Content record does not exist');
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const key = 'source/' + input.contentId + '/' + randomUUID() + '-' + safeName;
    const command = new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: input.contentType });
    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: 600 });
    return { uploadUrl, objectKey: key, expiresInSeconds: 600, method: 'PUT' };
  }
  listJobs() { return this.prisma.mediaJob.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }); }
  async enqueueTranscode(contentId: string, sourceKey: string) {
    if (!sourceKey.startsWith('source/' + contentId + '/')) throw new ServiceUnavailableException('Source object does not belong to this content');
    const job = await this.prisma.mediaJob.create({ data: { contentId, sourceKey } });
    await this.queue.add('transcode', { jobId: job.id, contentId, sourceKey }, { jobId: job.id, attempts: 3, backoff: { type: 'exponential', delay: 5000 }, removeOnComplete: 1000, removeOnFail: 5000 });
    return { jobId: job.id, status: job.status };
  }
  async onModuleDestroy() { await this.queue.close(); }
}
