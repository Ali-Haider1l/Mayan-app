import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

type ProviderConfig = { baseUrl?: string; apiKeyEnv?: string; allowedHosts?: string[] };
@Injectable()
export class ProviderService {
  constructor(private readonly prisma: PrismaService) {}
  list() { return this.prisma.contentProvider.findMany({ orderBy: { name: 'asc' } }); }
  create(input: { code: string; name: string; adapterType: string; config?: object; isActive?: boolean }) {
    return this.prisma.contentProvider.create({ data: { ...input, config: input.config as any } });
  }
  update(id: string, input: { name?: string; adapterType?: string; config?: object; isActive?: boolean }) {
    return this.prisma.contentProvider.update({ where: { id }, data: { ...input, config: input.config as any } });
  }
  async resolvePlayback(input: { providerId: string; providerContentId: string; userId: string; deviceId: string; profileId: string; countryCode: string }) {
    const provider = await this.prisma.contentProvider.findFirst({ where: { id: input.providerId, isActive: true } });
    if (!provider) throw new ServiceUnavailableException('Licensed provider is not active');
    if (provider.adapterType !== 'HTTP_JSON') throw new ServiceUnavailableException('No adapter registered for this provider type');
    const config = (provider.config ?? {}) as unknown as ProviderConfig;
    if (!config.baseUrl || !config.apiKeyEnv || !/^MAYAN_PROVIDER_[A-Z0-9_]+$/.test(config.apiKeyEnv) || !Array.isArray(config.allowedHosts) || !config.allowedHosts.every(host => typeof host === 'string')) throw new ServiceUnavailableException('Provider adapter configuration is incomplete');
    let base: URL;
    try { base = new URL(config.baseUrl); } catch { throw new ServiceUnavailableException('Provider base URL is invalid'); }
    if (base.protocol !== 'https:' || !config.allowedHosts.includes(base.hostname)) throw new ServiceUnavailableException('Provider host is not allowlisted');
    const secret = process.env[config.apiKeyEnv];
    if (!secret) throw new ServiceUnavailableException('Provider credential is not configured in the server environment');
    let response: Response;
    try {
      response = await fetch(new URL('/playback/sessions', base), { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + secret }, body: JSON.stringify(input), signal: AbortSignal.timeout(8000) });
    } catch { throw new ServiceUnavailableException('Licensed provider is unreachable'); }
    if (!response.ok) throw new ServiceUnavailableException('Licensed provider refused playback');
    const data = await response.json() as { manifestUrl?: unknown; format?: unknown; expiresAt?: unknown; drm?: { system?: unknown; licenseUrl?: unknown; requestToken?: unknown } };
    if (typeof data.manifestUrl !== 'string' || (data.format !== 'HLS' && data.format !== 'DASH') || typeof data.expiresAt !== 'string') throw new ServiceUnavailableException('Provider playback response is invalid');
    let manifest: URL;
    try { manifest = new URL(data.manifestUrl); } catch { throw new ServiceUnavailableException('Provider manifest URL is invalid'); }
    if (manifest.protocol !== 'https:' || !config.allowedHosts.includes(manifest.hostname)) throw new ServiceUnavailableException('Provider manifest host is not allowlisted');
    const expiresAt = new Date(data.expiresAt);
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) throw new ServiceUnavailableException('Provider playback response has expired');
    let drm: { enabled: boolean; system?: string; licenseUrl?: string; requestToken?: string } = { enabled: false };
    if (data.drm) {
      if (!['WIDEVINE', 'PLAYREADY', 'FAIRPLAY'].includes(String(data.drm.system)) || typeof data.drm.licenseUrl !== 'string') throw new ServiceUnavailableException('Provider DRM response is invalid');
      const license = new URL(data.drm.licenseUrl);
      if (license.protocol !== 'https:' || !config.allowedHosts.includes(license.hostname)) throw new ServiceUnavailableException('DRM license host is not allowlisted');
      drm = { enabled: true, system: data.drm.system, licenseUrl: license.toString(), ...(typeof data.drm.requestToken === 'string' ? { requestToken: data.drm.requestToken } : {}) };
    }
    return { providerCode: provider.code, manifestUrl: manifest.toString(), format: data.format.toUpperCase() === 'DASH' ? 'DASH' : 'HLS', expiresAt, drm };
  }
}
