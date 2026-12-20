import { Worker } from 'bullmq';
import { PrismaClient, MediaJobStatus, ContentStatus, AssetKind } from '@prisma/client';
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const redisUrl = new URL(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379');
const connection = { host: redisUrl.hostname, port: Number(redisUrl.port || 6379), username: redisUrl.username || undefined, password: redisUrl.password || undefined, db: redisUrl.pathname.length > 1 ? Number(redisUrl.pathname.slice(1)) : 0, ...(redisUrl.protocol === 'rediss:' ? { tls: {} } : {}) };
const prisma = new PrismaClient();
const bucket = process.env.MEDIA_BUCKET;
if (!bucket) throw new Error('MEDIA_BUCKET is required');
const s3 = new S3Client({ region: process.env.AWS_REGION ?? 'auto', endpoint: process.env.S3_ENDPOINT || undefined,
  credentials: process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY ? { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY } : undefined });

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.FFMPEG_PATH ?? 'ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let error = '';
    child.stderr.on('data', chunk => { error = (error + chunk.toString()).slice(-12000); });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve() : reject(new Error(`FFmpeg exited ${code}: ${error}`)));
  });
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path)); else files.push(path);
  }
  return files;
}

async function uploadTree(root, prefix) {
  const files = await walk(root);
  for (const file of files) {
    const key = `${prefix}/${relative(root, file).replaceAll('\\\\', '/')}`;
    const ext = file.split('.').pop()?.toLowerCase();
    const contentType = ext === 'm3u8' ? 'application/vnd.apple.mpegurl' : ext === 'mpd' ? 'application/dash+xml' : ext === 'ts' ? 'video/mp2t' : 'application/octet-stream';
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: await readFile(file), ContentType: contentType }));
  }
  return files;
}

async function processJob(payload) {
  const { jobId, contentId, sourceKey } = payload;
  const job = await prisma.mediaJob.findUnique({ where: { id: jobId } });
  if (!job || job.status === MediaJobStatus.SUCCEEDED) return;
  const root = await mkdtemp(join(tmpdir(), 'mayan-media-'));
  try {
    await prisma.mediaJob.update({ where: { id: jobId }, data: { status: MediaJobStatus.PROCESSING, attempts: { increment: 1 }, error: null } });
    await prisma.content.update({ where: { id: contentId }, data: { status: ContentStatus.PROCESSING } });
    const source = join(root, 'source.bin');
    const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: sourceKey }));
    const bytes = await object.Body.transformToByteArray();
    await writeFile(source, bytes);
    const hls = join(root, 'hls');
    const dash = join(root, 'dash');
    await mkdir(hls); await mkdir(dash);
    await runFfmpeg(['-y', '-i', source, '-map', '0:v:0?', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-b:a', '128k', '-f', 'hls', '-hls_time', '6', '-hls_playlist_type', 'vod', '-hls_segment_filename', join(hls, 'segment_%05d.ts'), join(hls, 'master.m3u8')]);
    await runFfmpeg(['-y', '-i', source, '-map', '0:v:0?', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-b:a', '128k', '-f', 'dash', '-seg_duration', '6', '-use_template', '1', '-use_timeline', '1', join(dash, 'manifest.mpd')]);
    const prefix = `packaged/${contentId}/${jobId}`;
    await uploadTree(hls, `${prefix}/hls`);
    await uploadTree(dash, `${prefix}/dash`);
    await prisma.mediaAsset.createMany({ data: [
      { contentId, kind: AssetKind.HLS_MANIFEST, storageKey: `${prefix}/hls/master.m3u8`, mimeType: 'application/vnd.apple.mpegurl', isPrimary: true },
      { contentId, kind: AssetKind.DASH_MANIFEST, storageKey: `${prefix}/dash/manifest.mpd`, mimeType: 'application/dash+xml' },
    ] });
    await prisma.mediaJob.update({ where: { id: jobId }, data: { status: MediaJobStatus.SUCCEEDED, outputKey: prefix } });
    await prisma.content.update({ where: { id: contentId }, data: { status: ContentStatus.DRAFT } });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await prisma.mediaJob.update({ where: { id: jobId }, data: { status: MediaJobStatus.FAILED, error: message.slice(0, 8000) } });
    await prisma.content.update({ where: { id: contentId }, data: { status: ContentStatus.DRAFT } }).catch(() => undefined);
    console.error('Media job failed', jobId, message);
    throw error;
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}


console.log('Mayan media worker started; waiting for BullMQ jobs');
const worker = new Worker('mayan-media-transcode', async job => processJob(job.data), { connection, concurrency: Number(process.env.MEDIA_WORKER_CONCURRENCY ?? 2) });
worker.on('failed', (job, error) => console.error('Media job failed', job?.id, error));
process.on('SIGTERM', async () => { await worker.close(); await prisma.$disconnect(); process.exit(0); });
process.on('SIGINT', async () => { await worker.close(); await prisma.$disconnect(); process.exit(0); });
