import {readFileSync} from 'node:fs';
import {parseCatalog, query, search} from './catalog.mjs';
import {createSearch} from './online.mjs';
try {
  const [mode,...args] = process.argv.slice(2);
  if (mode !== '--online' && mode !== '--file' || args.length !== (mode === '--online' ? 1 : 2))
    throw Error('用法：node scripts/search.mjs [--online | --file 文件] 查询JSON');
  const input = query(JSON.parse(args.at(-1)));
  if (mode === '--file' && input.verify) throw Error('--file 仅离线查询，请去掉 verify');
  const result = mode === '--online' ? await createSearch()(input) :
    search([parseCatalog(JSON.parse(readFileSync(args[0] === '-' ? 0 : args[0], 'utf8')))], input);
  console.log(JSON.stringify(result, null, 2));
} catch (e) {
  console.error(e instanceof SyntaxError ? '查询或目录不是有效的 JSON' : e.message);
  process.exitCode = 1;
}
