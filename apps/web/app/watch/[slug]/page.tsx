'use client';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';
type DrmInfo = { enabled?: boolean; system?: string; licenseUrl?: string; requestToken?: string };
export default function WatchPage() {
  const { slug } = useParams<{ slug: string }>(); const video = useRef<HTMLVideoElement>(null);
  const [token, setToken] = useState(''); const [refreshToken, setRefreshToken] = useState(''); const [profileId, setProfileId] = useState(''); const [contentId, setContentId] = useState(''); const [manifest, setManifest] = useState(''); const [drm, setDrm] = useState<DrmInfo | null>(null); const [error, setError] = useState(''); const [title, setTitle] = useState('Mayan Player');
  useEffect(() => { fetch(API + '/catalog/' + encodeURIComponent(slug)).then(r => r.ok ? r.json() : Promise.reject(new Error('Title not found'))).then(x => { setTitle(x.title); setContentId(x.id); }).catch(e => setError(e.message)); }, [slug]);
  async function refreshAccess() { try { const response = await fetch(API + '/auth/token/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken }) }); const data = await response.json(); if (!response.ok) throw new Error(data.message ?? 'Token refresh failed'); setToken(data.accessToken); setRefreshToken(data.refreshToken); setError('Access token refreshed'); } catch (e) { setError(e instanceof Error ? e.message : 'Refresh failed'); } }
  async function play() {
    setError('');
    try {
      const response = await fetch(API + '/playback/sessions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ profileId, contentId }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message ?? 'Playback could not start'); setDrm(data.drm ?? null); setManifest(data.manifestUrl);
    } catch (e) { setError(e instanceof Error ? e.message : 'Playback error'); }
  }
  useEffect(() => { let player: { destroy: () => Promise<void> } | undefined; let alive = true;
    async function attach() { if (!manifest || !video.current) return; try {
      const shakaModule = await import('shaka-player'); const shaka = shakaModule.default; const instance = new shaka.Player(video.current); player = instance;
      if (drm?.enabled && drm.licenseUrl) {
        const key = drm.system === 'WIDEVINE' ? 'com.widevine.alpha' : drm.system === 'PLAYREADY' ? 'com.microsoft.playready' : drm.system === 'FAIRPLAY' ? 'com.apple.fps.1_0' : '';
        if (!key) throw new Error('Unsupported DRM system: ' + drm.system);
        instance.configure({ drm: { servers: { [key]: drm.licenseUrl } } });
        if (drm.requestToken) instance.getNetworkingEngine()?.registerRequestFilter((type, request) => { if (type === shaka.net.NetworkingEngine.RequestType.LICENSE) request.headers['Authorization'] = 'Bearer ' + drm.requestToken; });
      }
      await instance.load(manifest); if (!alive) await instance.destroy();
    } catch (e) { setError(e instanceof Error ? e.message : 'Player failed'); } }
    void attach(); return () => { alive = false; if (player) void player.destroy(); };
  }, [manifest, drm]);
  return <main className="watch-page"><a className="brand" href="/">MAYAN<span>+</span></a><h1>{title}</h1><div className="player"><video ref={video} controls autoPlay playsInline /></div><section className="play-auth"><label>Access token<input value={token} onChange={e => setToken(e.target.value)} placeholder="Paste your Mayan access token" /></label><label>Refresh token<input value={refreshToken} onChange={e => setRefreshToken(e.target.value)} placeholder="Paste refresh token" /></label><button onClick={refreshAccess}>Refresh access token</button><label>Profile ID<input value={profileId} onChange={e => setProfileId(e.target.value)} placeholder="Your profile UUID" /></label><button onClick={play}>Start secure playback</button></section>{error && <p className="error">{error}</p>}<p className="hint">Playback requires an active account entitlement and a configured secure playback edge or licensed provider.</p></main>;
}
