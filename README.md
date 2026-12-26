# 别重复造轮子 · dsh-idea-check

[English](README.en.md) · [MIT 许可证](LICENSE) · [下载 v0.1.0](https://github.com/setLylToxlx/dsh-idea-check/releases/tag/v0.1.0) · 风向标出品 · DeepSeek Harness 插件与独立 Skill

想做一个 DSH 插件，哪些功能可以省掉？说出想法和一个不能妥协的条件，拿到现成项目、关键反例和一次低成本验证建议。

> 用「别重复造轮子」查一下，我想写个 DSH 技能管理器，更新时必须保留本地修改，失败能回退。允许查公开目录和 GitHub README。值得自己写吗？

**示例建议**　先拿一次性技能测试现成方案。[Very12345](https://github.com/Very12345/dsh-skill-manager) 的文档写明更新时可保留本地修改并回退。[cnhenaihui](https://github.com/cnhenaihui/dsh-skill-manager) 描述了版本历史和同步前快照。两者在同文件冲突时的实际表现都要验证。用半小时分别试正常更新、同文件冲突和失败回退。三项都通过就取消自研，有数据丢失先停用。只做了资料核对，未执行候选插件。

![DSH Web 技能选择器](assets/web.png)

## 安装一种即可

**DSH 桌面端**　从插件页添加插件，填入 `github:setLylToxlx/dsh-idea-check`或本地解压后的插件根目录绝对路径，按宿主提示启用。桌面端与命令行 web 配置分开。若当前版本不支持本地路径，使用下方独立技能方式。

**DSH Web 或 Headless**　从 GitHub 直接安装可用下方命令。

```sh
dsh plugin --profile web add github:setLylToxlx/dsh-idea-check
```

也可[下载 TGZ 安装包](https://github.com/setLylToxlx/dsh-idea-check/releases/tag/v0.1.0)后，在文件所在目录运行对应命令。将文件名换成实际版本。也可直接使用含 package.json 的插件根目录绝对路径。

```sh
dsh plugin --profile web add "$PWD/dsh-idea-check-0.1.0.tgz"
# 或用于一次性命令
dsh plugin --profile headless add "$PWD/dsh-idea-check-0.1.0.tgz"
```

**独立 Skill**　[下载并解压技能 ZIP](https://github.com/setLylToxlx/dsh-idea-check/releases/tag/v0.1.0)，将整个 dsh-idea-check 目录放入项目的 `.dsh/skills/`。检查路径为 `.dsh/skills/dsh-idea-check/SKILL.md`，旁边有 scripts。需要文件技能提供方、Node.js 22+ 和脚本执行能力。原生版直接注册工具，独立版通过脚本检索。相同名字只保留一个安装来源。

## 如何使用

在 Web 新会话中输入 `/dsh-idea-check` 或「用 dsh-idea-check 帮我查重」并描述任务。原生版可查看是否先加载了技能，再调用 dsh_idea_search。需要 DSH 已配置可用模型，模型用量按自身服务计。技能自身不要求 API 密钥。若只想分析手上材料，请说「不要联网，只根据以下资料判断」。

- **查同名与功能替代**　检索 [Awesome DSH Plugin](https://awesome-dsh-plugin.com/plugins.json) 和 [DSH Market](https://dsh.market/plugins.json)。短名按仓库计，候选按链接合并，保留子包。任务同义词决定候选，约束词只影响顺序。返回前 8 项和来源缺口。
- **核实原话**　开启 verify 后，最多查前三个不同仓库根目录的 README.md。每个返回至多 3 条相关摘录和行号。文档缺失、默认语言差异、子包说明和版本变化都可能影响检索。需要时核对原文。
- **做取舍**　结合市场选品和毛选产品评审中的调查研究、具体分析与实践检验，找出当前制约和最强反证。给出复用、贡献、试做或暂缓建议。零命中、Star 和作者承诺都无法证明市场需求。

## 数据与权限

插件启动时只读取自带技能。原生检索调用会下载上述两份公开目录，首次约 120 MiB 未压缩，实际随目录变化。脚本在工作线程里解析，索引仅留内存，15 分钟过期，空闲 5 分钟释放。搜索词在本地匹配。可选的核实请求只把候选的公开 owner/repo 发往 raw.githubusercontent.com。插件没有遥测，不执行候选代码，不读写用户配置。DSH 会按自己的模型和会话策略处理提问与结果。需要完全离线时，使用下方本地脚本。

单个目录失败时保留另一份并报告错误，两个均失败时停止检索。日期为快照时间，超过 7 天、缺日期或日期异常时标为 stale。支持中英文子串和多词近似匹配。带空格的短语允许至少两个不同词且达到三分之二的词命中，词序可变。换同义词可能改变结果。

## 命令行复查

在插件或技能目录下执行。--file 只读指定文件，支持用 - 读标准输入。--online 每次启动单独下载目录。以下为 macOS 或 Linux 示例。

```sh
node scripts/search.mjs --file ./plugins.json '{"repo":"dsh-idea","topics":["产品发现","创业点子"]}'
node scripts/search.mjs --online '{"topics":["PDF 翻译","BabelDOC","PDF2zh"],"features":["公式","排版"],"verify":true}'
```

## 移除与开发

在装入的配置中移除插件，例如 `dsh plugin --profile web remove dsh-idea-check`。独立技能移出项目扫描目录即可。源码版运行 `npm test` 和 `npm pack --dry-run`，无构建步骤和第三方运行依赖。
