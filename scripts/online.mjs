import {parseCatalog, query, search, sources, excerpts} from './catalog.mjs';

export async function download(url, maxBytes, timeout) {
  const res = await fetch(url, {signal:AbortSignal.timeout(timeout), redirect:'error', credentials:'omit'});
  if (!res.ok || !res.body) {
    await res.body?.cancel();
    throw Error('HTTP ' + res.status);
  }
  let size = 0;
  const chunks = [];
  for await (const part of res.body) {
    size += part.length;
    if (size > maxBytes) throw Error('超过响应大小上限');
    chunks.push(part);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function createSearch(request = download) {
  const cache = new Map();
  async function load(source) {
    const saved = cache.get(source);
    if (saved && Date.now() - saved.time < 15*60000) return saved.catalog;
    const raw = await request(sources[source], 160*1024*1024, 60000);
    const catalog = parseCatalog(JSON.parse(raw), source);
    cache.set(source, {catalog,time:Date.now()});
    return catalog;
  }
  return async input => {
    const q = query(input);
    const catalogs = [], errors = [];
    await Promise.all(Object.keys(sources).map(async source => {
      try { catalogs.push(await load(source)); }
      catch (e) { errors.push({source, reason:e instanceof SyntaxError ? '无效 JSON' : e.message}); }
    }));
    if (!catalogs.length) throw Error('两个目录均不可用，不能判断是否有替代。' + JSON.stringify(errors));
    catalogs.sort((a,b)=>a.source.localeCompare(b.source));
    const result = {...search(catalogs, q), errors, checkedAt:new Date().toISOString()};
    if (q.verify) {
      const ids = [...new Map(result.candidates.map(x=>[x.id.toLowerCase(),x.id])).values()].slice(0,3);
      result.readmes = await Promise.all(ids.map(async id => {
        const url = 'https://raw.githubusercontent.com/'+id+'/HEAD/README.md';
        try {
          const body = await request(url, 2*1024*1024, 12000);
          return {id,url,scope:'仓库根目录，非子包实测', excerpts:excerpts(body,q)};
        } catch (e) { return {id,url,unverified:e.message}; }
      }));
    }
    for (const c of result.candidates) {
      const doc = result.readmes?.find(r=>r.id.toLowerCase() === c.id.toLowerCase());
      c.evidence = doc?.excerpts?.length
        ? 'summary 仅为目录。只可将 readmes 中逐行可核对的内容归于 README。'
        : '仅目录摘要，未取得 README 证据。';
    }
    return result;
  };
}
