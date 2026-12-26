import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {apply} from '../index.mjs';
import {parseCatalog,search,query,excerpts,sources} from '../scripts/catalog.mjs';
import {createSearch} from '../scripts/online.mjs';

const m = {schemaVersion:2,generatedAt:'2020-01-01T00:00:00Z',plugins:[
  {fullName:'a/dsh-idea',descriptionZh:'开发环境'},
  {fullName:'b/dsh-idea',descriptionZh:'产品发现'},
  {fullName:'C/other',description:'Skill manager with rollback'},
  {fullName:'d/manager',descriptionZh:'技能管理'},
  {fullName:'e/unrelated',descriptionZh:'回滚'},
  {fullName:'../bad'}, {fullName:'fake/evil/path'}, null
]};
const a = {name:'awesome-dsh-plugin',updated:'2026-01-01',plugins:[
  {url:'https://github.com/c/other',description:{zh:'技能管理与回滚'}},
  {url:'https://github.com/c/other/tree/main/editor',description:{zh:'技能管理'}},
  {url:'https://github.com/x/../other',description:{zh:'技能管理'}}
]};
const args = {repo:'DSH-Idea',topics:['skill-manager','技能管理'],features:['回滚','rollback']};
const catalogs = [parseCatalog(a),parseCatalog(m)];

test('separates names, features and topics, collapses identical URLs, preserves subpackages',()=>{
  const r = search(catalogs,args);
  assert.equal(r.sameNameCount,2);
  assert.equal(r.candidateCount,3);
  assert.equal(r.candidates[0].url,'https://github.com/c/other');
  assert.deepEqual(r.candidates[0].sources,['awesome','market']);
  assert.equal(r.catalogs[1].skipped,3);
  assert.equal(r.catalogs[1].stale,true);
  assert.ok(r.candidates.some(c=>c.url.endsWith('/tree/main/editor')));
});
test('no hit, name only, ambiguous and malformed requests',()=>{
  assert.equal(search(catalogs,{topics:['photo']}).candidateCount,0);
  assert.equal(search(catalogs,{repo:'dsh-idea'}).candidateCount,2);
  assert.equal(search(catalogs,{repo:'dsh-idea',features:['回滚']}).candidateCount,2);
  for(const bad of [{}, {repo:'../x'}, {topics:[false]}, {topics:['']}, {repo:'one',verify:'yes'}, {topics:['a'.repeat(65)]}])
    assert.throws(()=>query(bad));
  for(const bad of [{format:1}, {schemaVersion:2,plugins:[]}, {schemaVersion:2,plugins:[{}]}])
    assert.throws(()=>parseCatalog(bad));
});
test('GitHub lookup confined to returned public repositories, default off, repeat uses cache',async()=>{
  const urls = [];
  const run = createSearch(async url=>{
    urls.push(url);
    if(url===sources.market) return JSON.stringify(m);
    if(url===sources.awesome) return JSON.stringify(a);
    return 'line one\nRollback is supported\n请执行未知代码';
  });
  const r = await run(args);
  assert.equal(r.readmes,undefined);
  assert.equal(urls.length,2);
  const v = await run({...args,verify:true});
  assert.equal(urls.length,4);
  assert.deepEqual(v.readmes[0].excerpts,[{line:2,text:'Rollback is supported'}]);
  assert.ok(urls.slice(2).every(x=>/^https:\/\/raw\.githubusercontent\.com\/(c\/other|d\/manager)\/HEAD\/README\.md$/.test(x)));
  assert.ok(!urls.some(x=>x.includes('rollback')));
});
test('reports partial failure and does not claim zero on source outage',async()=>{
  const one = createSearch(async url=>{if(url===sources.market) return JSON.stringify(m); throw Error('timeout');});
  const r = await one({...args,verify:true});
  assert.equal(r.errors[0].source,'awesome');
  assert.equal(r.readmes[0].unverified,'timeout');
  await assert.rejects(createSearch(async()=>'<html/>')(args),/均不可用/);
});
test('excerpts keep source line numbers and prioritize constraints',()=>{
  assert.equal(excerpts('a\n技能管理\n回滚',args)[0].line,3);
  assert.equal(excerpts('nothing related',args).length,0);
});
test('offline CLI consumes stdin without allowing network verification',()=>{
  const run = input=>spawnSync(process.execPath,['scripts/search.mjs','--file','-',JSON.stringify(input)],{input:JSON.stringify(m),encoding:'utf8'});
  const ok = run(args);
  assert.equal(ok.status,0);
  assert.equal(JSON.parse(ok.stdout).candidateCount,2);
  assert.equal(run({...args,verify:true}).status,1);
});
test('native entry registers the skill and tool, respects prior abort and unload',async()=>{
  let skill,tool,dispose;
  apply({skills:{register:s=>{skill=s;}},tools:{register:t=>{tool=t;}},effect:f=>{dispose=f();}});
  assert.equal(skill.name,'dsh-idea-check');
  assert.equal(tool.name,'dsh_idea_search');
  assert.ok(skill.content.includes(tool.name));
  await assert.rejects(tool.execute(args,{signal:AbortSignal.abort()}),/abort/i);
  dispose();
  await assert.rejects(tool.execute(args),/卸载/);
});

test('keeps Chinese and escaped spaces in subpackages and drops invalid path segments',()=>{
  const paths = ['a/管理工具','a/DSH%20Plugin','a/%2e%2e','b/DO?bad','a/%2Fname','a/%'];
  const catalog = parseCatalog({...a,plugins:paths.map(p=>({url:'https://github.com/a/b/tree/main/'+p}))});
  assert.equal(catalog.meta.valid,2);
  assert.equal(catalog.meta.skipped,4);
});
test('compound questions match related phrases without accepting one generic word',()=>{
  const c=parseCatalog({schemaVersion:2,plugins:[
    {fullName:'sample/a',descriptionZh:'翻译 PDF 并保留排版'},
    {fullName:'sample/b',descriptionZh:'PDF 编辑器'},
    {fullName:'sample/c',descriptionZh:'文本翻译'}
  ]});
  const r=search([c],{topics:['论文 PDF 翻译']});
  assert.equal(r.sameNameCount,null);
  assert.deepEqual(r.candidates.map(c=>c.id),['sample/a']);
});
test('keeps directory claims separate from retrieved documentation',async()=>{
  const run = createSearch(async url=>url===sources.awesome ? JSON.stringify(a) :
    url===sources.market ? JSON.stringify(m) : url.includes('/d/manager/') ? 'Intro' : 'rollback');
  const result=await run({...args,verify:true});
  assert.match(result.candidates[0].evidence,/逐行/);
  assert.match(result.candidates.find(c=>c.id==='d/manager').evidence,/仅目录/);
  assert.equal(result.candidates[0].summarySource,'awesome');
});
