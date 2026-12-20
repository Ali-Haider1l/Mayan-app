'use client';
import { useEffect, useState } from 'react';
type Content = { id: string; title: string; slug: string; description?: string; releaseYear?: number; type: string };
const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';
export default function Home() {
  const [items, setItems] = useState<Content[]>([]); const [query, setQuery] = useState(''); const [loading, setLoading] = useState(true);
  useEffect(() => { fetch(API + '/catalog?limit=48').then(r => r.ok ? r.json() : []).then(setItems).catch(() => setItems([])).finally(() => setLoading(false)); }, []);
  const filtered = items.filter(x => x.title.toLowerCase().includes(query.toLowerCase())); const hero = filtered[0];
  return <main><header className="topbar"><a className="brand" href="/">MAYAN<span>+</span></a><nav><a href="#movies">Movies</a><a href="#series">Series</a><a href="#live">Live TV</a></nav><input aria-label="Search titles" placeholder="Search movies and series" value={query} onChange={e => setQuery(e.target.value)} /></header>
    {hero && <section className="hero"><div className="hero-copy"><p className="eyebrow">THE MAYAN COLLECTION</p><h1>{hero.title}</h1><p>{hero.description ?? 'Discover stories worth staying in for.'}</p><a className="primary" href={'/watch/' + hero.slug}>▶ Watch now</a></div><div className="hero-art"><span>FEATURED</span></div></section>}
    <section id="movies" className="section"><div className="section-head"><h2>Explore Mayan</h2><span>{loading ? 'Loading catalogue…' : filtered.length + ' titles'}</span></div><div className="grid">{filtered.map(item => <a className="tile" key={item.id} href={'/watch/' + item.slug}><div className="poster"><span>{item.type}</span><b>{item.title.slice(0,1)}</b></div><strong>{item.title}</strong><small>{item.releaseYear ?? 'Mayan Original'}</small></a>)}</div>{!loading && filtered.length === 0 && <p className="empty">No titles found yet. Publish content from the Admin CMS.</p>}</section>
    <footer>© {new Date().getFullYear()} Mayan Streaming · Only licensed and authorized content.</footer></main>;
}
