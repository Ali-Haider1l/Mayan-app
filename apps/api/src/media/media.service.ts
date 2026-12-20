import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../database/prisma.service';
@Injectable()
export class MediaService {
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
    const key = `source/${input.contentId}/${randomUUID()}-${safeName}`;
    const command = new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: input.contentType });
    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: 600 });
    return { uploadUrl, objectKey: key, expiresInSeconds: 600, method: 'PUT' };
  }
  async enqueueTranscode(contentId: string, sourceKey: string) {
    const job = await this.prisma.mediaJob.create({ data: { contentId, sourceKey } });
    await this.redis.enqueue('mayan:media:jobs', { jobId: job.id, contentId, sourceKey });
    return { jobId: job.id, status: job.status };
  }
}
