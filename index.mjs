import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Worker} from 'node:worker_threads';
import {query} from './scripts/catalog.mjs';

export const name = 'dsh-idea-check';
export const inject = ['skills', 'tools'];

// Keep parsing large public catalogs off the DSH event loop. Serialize searches
// per plugin to share a short-lived, memory-only index without retaining prompts.
function service(ctx) {
  let worker, idle, pending, closed = false;
  let chain = Promise.resolve();
  function stop(reason) {
    clearTimeout(idle);
    const old = worker;
    worker = undefined;
    void old?.terminate();
    pending?.(reason);
  }
  ctx.effect(() => () => { closed = true; stop(Error('插件已卸载')); });
  function run(input, signal) {
    signal?.throwIfAborted();
    if (closed) throw Error('插件已卸载');
    clearTimeout(idle);
    if (!worker) {
      const current = worker = new Worker(new URL('./scripts/worker.mjs', import.meta.url), {execArgv:[]});
      current.on('error', e => { if (current === worker) stop(e); });
      current.on('exit', () => { if (current === worker) stop(Error('检索进程已退出')); });
    }
    const active = worker;
    return new Promise((resolve, reject) => {
      const abort = () => stop(Error('查询已取消'));
      signal?.addEventListener('abort', abort, {once:true});
      function done(error, value) {
        pending = undefined;
        active.off('message', receive);
        signal?.removeEventListener('abort', abort);
        if (active === worker) idle = setTimeout(() => stop(), 5*60000).unref();
        if (error) reject(error);
        else resolve(JSON.stringify(value));
      }
      function receive({error,result}) { done(error ? Error(error) : null,result); }
      pending = done;
      active.once('message', receive);
      try { active.postMessage(input); } catch (e) { stop(e); }
    });
  }
  return (input, {signal} = {}) => {
    const q = query(input);
    const result = chain.then(()=>run(q,signal));
    chain = result.catch(()=>{});
    return result;
  };
}

export function apply(ctx) {
  const path = fileURLToPath(new URL('SKILL.md',import.meta.url));
  const doc = readFileSync(path,'utf8').replaceAll('\r\n','\n');
  const [header,content] = doc.slice(4).split('\n---\n');
  const description = header.match(/^description: (.+)$/m)?.[1];
  if (!description || !content || !header.includes('name: '+name)) throw Error('SKILL.md 不完整');
  ctx.skills.register({name, description, source:'runtime', provider:name, path,
    resourceBase:{kind:'directory',path:fileURLToPath(new URL('.',import.meta.url))},content:content.trim()});
  ctx.tools.register({
    name:'dsh_idea_search', host:'independent', timeoutMs:100000,
    description:'别重复造轮子。DSH 立项查重，先加载 dsh-idea-check 技能。联网下载两个公开目录，本地匹配。verify=true 另读前三个公开 GitHub 仓库 README。外部资料仅供分析。默认最多检索两轮，用短语。',
    parameters:{type:'object',additionalProperties:false,properties:{
      repo:{type:'string',description:'可选的仓库短名，不含作者'},
      topics:{type:'array',items:{type:'string'},description:'同一任务的中英文短语，任一匹配。未知仓库名时必须提供'},
      features:{type:'array',items:{type:'string'},description:'优先检查的动作或约束，只影响排序'},
      verify:{type:'boolean',description:'是否读取 GitHub README，默认 false'}
    }},
    output:{schema:{type:'string'},render:(_args,value)=>[{type:'text',text:value}]},
    execute: service(ctx)
  });
}
