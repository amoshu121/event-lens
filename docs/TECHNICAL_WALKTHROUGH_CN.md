# Event Lens 技术面试讲解手册

> 适用代码基线：`703326f`（2026-08-20；本文档提交本身不改变产品逻辑）  
> 在线版本：https://event-lens-stocks.amoshu250.chatgpt.site/

这份文档的目标不是重复产品介绍，而是帮助你回答面试官最可能追问的技术问题：数据从哪里来、拐点如何识别、新闻如何筛选、事件怎样与行情对齐、指标和评分如何计算、系统为什么需要多层降级，以及目前实现有哪些局限。

## 1. 一句话介绍项目

Event Lens 是一个 **price-first（价格优先）事件研究原型**：用户输入任意美股代码或公司名，系统读取一年日线，先定位值得研究的价格窗口，再在这些窗口附近寻找 SEC 公告、公司新闻和宏观事件，最后计算事件发生前后的股票收益、相对 SPY 和行业 ETF 的超额收益、成交量异常，并把证据直接标在走势图上。

面试时最重要的一句话是：

> 系统识别的是事件与价格变化之间的时间关联，不声称证明了因果关系。

## 2. 总体架构与一次请求的完整链路

```mermaid
flowchart TD
    A["用户输入 ticker 或公司名"] --> B["SEC ticker autocomplete"]
    A --> C["GET /api/analyze"]
    C --> D["Yahoo: 股票、SPY、行业 ETF 日线"]
    C --> E["SEC EDGAR: 公司公告"]
    D --> F["按用户选择把一年分成 4/6/8/10/12 段，选显著价格窗口"]
    F --> G["Finnhub: 按窗口查询公司新闻"]
    G --> H["标题相关性、历史覆盖、去重与排序"]
    G -. "失败或覆盖不足" .-> I["缓存 / 内置档案 / Google / Yahoo RSS"]
    E --> J["统一事件集合"]
    H --> J
    I --> J
    J --> K["加入 Fed 宏观事件"]
    K --> L["生成没有匹配催化剂的反转信号"]
    L --> M["删除已被附近事件解释的 Signal"]
    M --> N["补全 SPY、行业相对收益和成交量指标"]
    N --> O["交互式图表、证据卡片和影响分析"]
```

服务端主入口是 [`app/api/analyze/route.ts:12-23`](../app/api/analyze/route.ts#L12-L23)，真正的编排顺序位于 [`app/lib/analysis.ts:80-85`](../app/lib/analysis.ts#L80-L85)：

1. `runAnalysis`：获取价格、SPY、行业 ETF 和 SEC 公告，建立基础结果。
2. `addHistoricalNews`：根据价格窗口获取并筛选历史新闻。
3. `addEventOverlays`：加入美联储事件和未匹配价格反转。
4. `removeMatchedSignals`：如果 Signal 附近后来找到了可信事件，就删除 Signal。
5. `enrichEventImpacts`：为所有来源补全统一的市场和行业相对指标。

核心返回类型定义在 [`app/types.ts:15-79`](../app/types.ts#L15-L79)。所有事件最终统一为 `EventItem`，来源只有四类：`SEC`、`NEWS`、`MACRO`、`SIGNAL`。`newsWindows` 查询参数会先通过 [`news-window-options.ts:1-12`](../app/lib/news-window-options.ts#L1-L12) 校验，只接受 4、6、8、10、12，缺省值为 8。

## 3. 数据来源

| 数据 | 当前来源 | 用途 | 关键代码 |
| --- | --- | --- | --- |
| 股票价格与成交量 | Yahoo Finance chart endpoint | 一年走势图、收益率、成交量、拐点 | [`analysis-engine.ts:84-106`](../app/lib/analysis-engine.ts#L84-L106) |
| 市场基准 | SPY | 市场相对收益 | [`analysis-engine.ts:298-318`](../app/lib/analysis-engine.ts#L298-L318)、[`market-impact.ts:82-90`](../app/lib/market-impact.ts#L82-L90) |
| 行业基准 | SPDR 行业 ETF | 行业相对收益 | [`config.ts:3-24`](../app/lib/config.ts#L3-L24) |
| 公司公告 | SEC EDGAR submissions | 8-K、10-Q、10-K 等官方证据 | [`analysis-engine.ts:152-203`](../app/lib/analysis-engine.ts#L152-L203) |
| 公司新闻 | Finnhub Company News | 价格窗口附近的历史新闻 | [`historical-news.ts:239-287`](../app/lib/historical-news.ts#L239-L287) |
| 新闻降级 | 缓存、内置档案、Google News RSS、Yahoo RSS | 主新闻源失败时保留可用性 | [`historical-news.ts:310-341`](../app/lib/historical-news.ts#L310-L341) |
| 宏观事件 | Federal Reserve monetary-policy RSS | FOMC 与货币政策背景 | [`event-overlays.ts:69-97`](../app/lib/event-overlays.ts#L69-L97) |
| 股票搜索 | SEC company tickers directory | ticker 和公司名自动补全 | [`ticker-search.ts:8-22`](../app/lib/ticker-search.ts#L8-L22) |

注意：当前价格实现读取的是 Yahoo `quote.close`，不是 `adjclose`。代码位置是 [`analysis-engine.ts:95-103`](../app/lib/analysis-engine.ts#L95-L103)。因此它是日收盘价序列；虽然请求同时带了 splits/dividends events，但当前没有应用复权因子。这一点应作为原型限制主动说明。

价格接口实际请求 2 年数据，之后只把最近 1 年放入最终 payload，见 [`analysis-engine.ts:88-89`](../app/lib/analysis-engine.ts#L88-L89) 和 [`analysis-engine.ts:312-315`](../app/lib/analysis-engine.ts#L312-L315)。多取的历史数据可以为一年区间起点附近的事件提供前一交易日和成交量背景；图表和新闻窗口仍然只使用最终的一年数据。

## 4. 两种“拐点”算法必须区分

项目里有两种容易混淆的价格点：

1. **Target windows**：帮助系统在全年分散地搜索新闻，不一定直接显示为 Signal。
2. **Unmatched turning points**：真正显示在图表上的灰色菱形 Signal，表示附近没有找到高置信催化剂。

### 4.1 用于搜索新闻的可配置 Target windows

实现位置：[`app/lib/historical-news.ts:145-168`](../app/lib/historical-news.ts#L145-L168)。窗口选项定义在 [`news-window-options.ts:1-12`](../app/lib/news-window-options.ts#L1-L12)，前端控件在 [`StockEventDashboardV2.tsx:177-185`](../app/StockEventDashboardV2.tsx#L177-L185)。

一年大约有 250 个交易日。用户可以把完整价格序列平均分成 **4、6、8、10 或 12 段**，默认 8 段；系统在每段选一个 `strength` 最大的交易日。分段的目的不是声称一年天然存在固定数量的市场阶段，而是把有限的新闻查询预算分布到全年，防止最近月份或单次财报主导结果。

对交易日 `i`：

```text
dayMove   = abs(close[i] / close[i-1] - 1)
before5   = close[i] / close[i-5] - 1
after5    = close[i+5] / close[i] - 1
reversal  = abs(before5) + abs(after5), 仅当 before5 与 after5 方向相反
volume    = max(0, volume[i] / avg(previous 20 sessions) - 1) * 0.025

strength = dayMove * 2.5 + reversal + volume
```

含义是：

- 单日绝对涨跌越大，分数越高；
- 前五日和后五日方向相反，说明可能是局部转折，增加分数；
- 当日成交量高于前 20 日均量时，进一步增加分数；
- 每个分段只保留最强的一天。

每个目标日生成一个 `date - 4 天` 到 `date + 5 天` 的日历窗口，见 [`historical-news.ts:156-166`](../app/lib/historical-news.ts#L156-L166)。Finnhub 会针对用户选择的每个窗口分别查询新闻。

为什么不是直接搜索全年所有新闻？

- 全年新闻数量大、噪声高；
- 免费 API 有速率限制；
- 价格窗口能让查询预算集中在最值得解释的时段；
- 分段可以让全年每个区间都有被搜索的机会，而不是只返回最新新闻；更多窗口覆盖更细，但请求时间也更长。

### 4.2 显示在图表上的 Unmatched turning points

实现位置：[`app/lib/event-overlays.ts:118-153`](../app/lib/event-overlays.ts#L118-L153)。

系统逐个扫描价格序列，一个点必须同时满足以下条件：

1. 至少有 5 个交易日的前后数据。
2. 前五日收益 `before` 和后五日收益 `after` 方向相反，即 `before * after < 0`。
3. 两段中至少一段绝对涨跌达到 **4.5%**。
4. 当日价格是前后共 9 个交易日窗口中的最高点或最低点。
5. 该日期前后 **2 个日历日**内没有已经找到的 SEC、NEWS 或 MACRO 事件。

候选分数为：

```text
signalScore = 31
            + (abs(before5) + abs(after5)) * 110
            + min(8, max(0, volumeMultiple - 1) * 5)
```

随后按分数从高到低选择，任意两个 Signal 必须相隔超过 **14 天**，最多保留 **5 个**，见 [`event-overlays.ts:147-151`](../app/lib/event-overlays.ts#L147-L151)。

这不是技术分析中的买卖信号，也不是预测模型。它只是在说：

> 这里出现了明显的局部反转，但当前证据集合中没有足够接近的高置信事件，请研究者进一步调查。

## 5. 新闻是怎样获取和筛选的

### 5.1 新闻源优先级

完整选择逻辑在 [`app/lib/historical-news.ts:310-341`](../app/lib/historical-news.ts#L310-L341)，顺序如下：

1. **6 小时 fresh cache**：已有合格历史结果就直接返回。
2. **Finnhub Company News**：主数据源，按用户选择的价格窗口数量查询。
3. **30 天 stale cache**：Finnhub 失败或覆盖不足时，保留上一次成功的历史结果。
4. **内置历史档案**：只为 5 个 Quick Picks 提供确定性的演示兜底。
5. **已有历史新闻**：如果上游已经存在足够宽的新闻集则复用。
6. **Google News RSS**：对最早窗口到最晚窗口做一次有边界的历史查询。
7. **Yahoo Finance RSS**：最后的 recent-only fallback；界面会明确标注它不代表全年覆盖。

内置档案定义在 [`historical-news-archive.ts:8`](../app/lib/historical-news-archive.ts#L8)，覆盖 AAPL、NVDA、MSFT、TSLA、JPM；它不是任意 ticker 的主要方案，任意 ticker 主要依靠 Finnhub。

Google fallback 不是逐窗口发很多次请求，而是把最早窗口的 `start` 到最晚窗口的 `end` 合并成一次有边界查询：

```text
q = (TICKER OR "normalized company name") stock after:YYYY-MM-DD before:YYYY-MM-DD
```

查询参数还固定为英文和美国地区，见 [`historical-news.ts:216-224`](../app/lib/historical-news.ts#L216-L224) 与 [`291-300`](../app/lib/historical-news.ts#L291-L300)。RSS parser 从每个 `<item>` 提取 `title`、`source`、`pubDate` 和 `link`，并解码 XML entity，见 [`171-194`](../app/lib/historical-news.ts#L171-L194)。Yahoo fallback 则调用按 ticker 的 Finance RSS；它通常只有近期内容，因此 provider label 明确包含 `recent fallback`，见 [`303-307`](../app/lib/historical-news.ts#L303-L307)。

### 5.2 Finnhub 查询为什么是串行的

实现位置：[`historical-news.ts:239-287`](../app/lib/historical-news.ts#L239-L287)。

- 每个价格窗口调用一次 `/api/v1/company-news`。
- 每次最多读取 60 条返回记录。
- 所选窗口按顺序请求，相邻请求等待 **1,050 ms**。
- 如果收到 HTTP 429，等待 **1,500 ms** 后重试一次。
- API key 只从服务端 `process.env.FINNHUB_API_KEY` 读取，不发送到浏览器。

串行请求会增加冷启动时间；8 个窗口通常约需 10-15 秒，12 个窗口可能更久。但它比并发突发请求稳定，也更符合免费额度的速率限制。

### 5.3 如何判断“全年覆盖足够”

实现位置：[`historical-news.ts:33-41`](../app/lib/historical-news.ts#L33-L41)。Finnhub 结果必须同时满足：

- 至少 **4 个不同新闻日期**；
- 最早与最晚新闻相隔至少 **120 天**；
- 覆盖窗口数至少为 `max(3, ceil(targetCount × 0.625))`。

对应门槛为：

| 用户选择窗口数 | 至少覆盖窗口数 |
| ---: | ---: |
| 4 | 3 |
| 6 | 4 |
| 8 | 5 |
| 10 | 7 |
| 12 | 8 |

不满足时，即使 Finnhub 返回了新闻，也会被视为“覆盖过窄”，转入 stale cache 或其他降级路径。这正是为了解决“全年只有一天新闻”的问题。

### 5.4 公司相关性筛选

实现位置：[`historical-news.ts:212-236`](../app/lib/historical-news.ts#L212-L236)。

处理步骤：

1. 公司名去掉 `Inc`、`Corp`、`Holdings` 等法律后缀。
2. 新闻标题统一转小写，只保留字母和数字并拆成单词集合。
3. 构造公司标识词：ticker、公司名词、显式品牌别名。
4. 只要标题包含一个完整标识词，就保留。

例如 Alphabet 的 ticker 是 GOOGL，但标题经常只写 Google，所以代码为 `GOOG/GOOGL -> google` 设置了别名。当前匹配是透明、可解释的 exact-token 规则，不是 embedding 或大语言模型。优点是便宜、稳定；缺点是别名表不完整时可能漏掉相关新闻。

### 5.5 新闻分类

实现位置：[`historical-news.ts:114-125`](../app/lib/historical-news.ts#L114-L125)。系统使用标题关键词规则，将新闻分为：

- Financial results
- M&A
- Product
- Partnership
- Leadership change
- Legal & regulatory
- Capital allocation
- Analyst action
- Company news

这也是可解释的启发式分类，不是训练出来的分类器。

### 5.6 候选新闻打分

实现位置：[`historical-news.ts:353-379`](../app/lib/historical-news.ts#L353-L379)。

进入打分前会先执行：

- 标题规范化去重；
- 公司相关性检查；
- 新闻日期必须落在当前一年区间；
- 新闻日期必须能在 4 个日历日内对齐到一个交易日。

新闻分数为：

```text
base = 34                    对有明确事件类别的公司新闻
     = 24                    普通 Company news
     = 22                    Analyst action

proximityBoost = max(5, 25 - distanceDays * 5), 仅当距离目标价格日 <= 4 天
returnBoost    = min(24, abs(raw T+1 stock return) * 3)
volumeBoost    = min(10, max(0, volumeMultiple - 1) * 6)

newsScore = base + proximityBoost + returnBoost + volumeBoost
```

这使公司财报、产品、监管等事件通常高于泛泛新闻，同时奖励靠近显著价格窗口、价格反应较大或成交量较高的新闻。

### 5.7 最终怎样从很多新闻中选择展示结果

实现位置：[`historical-news.ts:383-430`](../app/lib/historical-news.ts#L383-L430)。这是当前版本为了避免“新闻扎堆”而修改过的核心算法。

1. 展示上限为 `max(8, targetCount)`：4、6、8 个窗口时最多 8 条，10 个窗口最多 10 条，12 个窗口最多 12 条。
2. 每条候选新闻先分配到一个价格窗口：Finnhub 返回项保留它原始查询窗口的 `turn`；没有 `turn` 的候选分配给日期最近的窗口。
3. 每个窗口内部按 `score` 从高到低排序；窗口本身按 `strength` 从高到低排序。
4. **第一轮先覆盖窗口**：依次让尽可能多的不同窗口各贡献一条新闻，而不是直接从全年做全局 Top-N。
5. `dates` 集合保证 **同一个日期最多一条新闻**。
6. 如果尚未达到展示上限，第二轮按窗口 round-robin 轮流补充；`MAX_NEWS_PER_WINDOW = 2` 保证 **同一窗口最多两条**。
7. 如果候选不足，算法允许少于上限，不会为了凑数让某个日期或窗口无限补位。

这套策略把“质量排序”和“时间分散”分开处理：先保障覆盖，再在每个窗口内部比较质量。代价是它不是严格的全局最高分 Top-N，但更符合图表研究产品的可读性目标。

### 5.8 新闻最终怎样展示到页面

新闻筛选完成后，`addHistoricalNews` 会把旧 NEWS 事件替换为新结果，再与 SEC、MACRO、SIGNAL 共同组成统一的 `payload.events`，并按全局分数重新编号，见 [`historical-news.ts:433-453`](../app/lib/historical-news.ts#L433-L453)。前端并不是保存另一份独立新闻数据，而是从统一事件集合派生：

```text
news = payload.events.filter(sourceKind === "NEWS")
newsDisplayLimit = max(8, newsWindowCount)
```

对应代码在 [`StockEventDashboardV2.tsx:101-107`](../app/StockEventDashboardV2.tsx#L101-L107) 和 [`276-290`](../app/StockEventDashboardV2.tsx#L276-L290)。因此：

- 4、6、8 个窗口时新闻卡片最多展示 8 条；10 个窗口最多 10 条；12 个窗口最多 12 条。
- 每张卡片展示来源、日期、类别、标题、筛选原因摘要，并提供 `Analyze this event` 和原始来源链接。
- 点击新闻卡片会更新统一的 `selectedId`，滚动到影响分析区；图表 marker、SEC 条目和新闻卡共享同一选择状态。

走势图内部还有独立的来源配额：NEWS 最多 **10 个 marker**，见 [`InteractivePriceChart.tsx:10-27`](../app/components/InteractivePriceChart.tsx#L10-L27)。所以在 12-window 模式下，新闻列表可能展示 12 条，但图表只显示排名最高的 10 个 NEWS marker；这是为了限制视觉密度。marker 会定位到第一个 `price.date >= event.date` 的交易日，同一天来自不同来源的 marker 会横向错开，见 [`InteractivePriceChart.tsx:81-95`](../app/components/InteractivePriceChart.tsx#L81-L95)。点击 marker 后，页面立即展示选中事件摘要、原始证据链接、首个 session 反应和完整指标面板。

## 6. SEC 公告如何处理

### 6.1 支持的表单

表单白名单在 [`analysis-engine.ts:43`](../app/lib/analysis-engine.ts#L43)：

`8-K`、`10-Q`、`10-K`、`6-K`、`20-F`、`SC 13D`、`SC 13G` 及部分 amendment。

### 6.2 8-K Item 到事件类别的映射

映射表在 [`analysis-engine.ts:45-58`](../app/lib/analysis-engine.ts#L45-L58)，例如：

- `1.05`：Cybersecurity incident
- `2.01`：Acquisition or disposal
- `2.02`：Financial results
- `5.02`：Leadership change
- `8.01`：Other material event

分类优先级在 [`analysis-engine.ts:130-138`](../app/lib/analysis-engine.ts#L130-L138)。标题、摘要和 SEC 原文链接的组装位于 [`analysis-engine.ts:166-199`](../app/lib/analysis-engine.ts#L166-L199)。

### 6.3 SEC 基础权重

实现位置：[`analysis-engine.ts:140-150`](../app/lib/analysis-engine.ts#L140-L150)。示例：

- Cybersecurity 8-K item：68
- Financial-results 8-K item：64
- 10-K / 20-F：60
- 10-Q：58
- 普通 8-K：48

基础权重体现“官方、可能影响估值的信息”通常比普通新闻更可靠，但它仍只是排序启发式。

基础引擎会先为 SEC 事件计算影响和 materiality score，再按分数排序，最多保留 18 个基础事件，见 [`analysis-engine.ts:320-340`](../app/lib/analysis-engine.ts#L320-L340)。前端 SEC 表格为了控制页面长度只显示其中前 7 个，但其他高排名事件仍可能出现在图表和统一事件集合中。

## 7. Macro 事件如何加入

实现位置：[`app/lib/event-overlays.ts:69-116`](../app/lib/event-overlays.ts#L69-L116)。

- 来源是 Federal Reserve 官方 monetary-policy RSS。
- 只保留最近一年。
- 标题或描述必须包含 `FOMC`、`federal funds` 或 `monetary policy`。
- Feed 缓存 12 小时。
- 分数为 `43 + price response boost + volume boost`。
- 最终最多保留 4 条分数最高的宏观事件，见 [`event-overlays.ts:159-166`](../app/lib/event-overlays.ts#L159-L166)。

Macro 的定位只是市场背景。UI 在选择 Macro 时明确提示它不意味着该美联储公告造成了个股变化，代码在 [`StockEventDashboardV2.tsx:244-260`](../app/StockEventDashboardV2.tsx#L244-L260)。

## 8. 如何避免把已经找到新闻的拐点标为 Unmatched

这里有两层保护。

第一层：生成 Signal 时，如果已有事件距离该日期不超过 2 天，就不生成，见 [`event-overlays.ts:128-130`](../app/lib/event-overlays.ts#L128-L130)。

第二层：所有事件合并后，再用更宽的 **3 天窗口**重新检查。只要附近存在任何非 Signal 事件，就删除该 Signal，见 [`analysis.ts:9`](../app/lib/analysis.ts#L9) 和 [`analysis.ts:66-75`](../app/lib/analysis.ts#L66-L75)。

而且执行顺序保证先完成新闻匹配，再生成 Signal，见 [`analysis.ts:80-85`](../app/lib/analysis.ts#L80-L85)。对应回归测试在 [`tests/event-reconciliation.test.mjs:5-15`](../tests/event-reconciliation.test.mjs#L5-L15)。

## 9. 事件日期如何与交易日对齐

核心规则位于 [`market-impact.ts:43-65`](../app/lib/market-impact.ts#L43-L65)：

1. 找到第一个 `tradingDate >= eventDate` 的交易日。
2. 如果这个交易日距离事件日期超过 4 个日历日，则认为无法可靠对齐。
3. 收益起点是该交易日前一个交易日的收盘价。

这样周末发布的新闻通常会对齐到下周一。

需要准确理解 UI 中的 “T+1”：当前实现指 **第一个对齐交易日相对前一交易日收盘价的变化**，不一定是事件后的下一个完整交易日。如果新闻在交易日收盘后发布，只保存日期、不保存具体时间，系统仍可能对齐到当天。这是当前日频原型的一个限制。

## 10. 所有影响指标怎样计算

统一补全逻辑在 [`app/lib/market-impact.ts:43-90`](../app/lib/market-impact.ts#L43-L90)。设：

- `P-1`：事件对齐日前一个交易日的股票收盘价；
- `P0`：事件对齐日收盘价；
- `P2`：对齐日之后第二个交易日收盘价；
- SPY 和行业 ETF 使用相同日期。

### 10.1 Event close

```text
Event close = P0
```

### 10.2 T+1 stock return

```text
stockDay1 = (P0 / P-1 - 1) * 100
```

### 10.3 T+1 versus SPY

```text
abnormalDay1 = stockDay1 - spyDay1
```

这是简单 market-adjusted return，不是回归估计的 alpha。

### 10.4 T+3 versus SPY

```text
stockDay3 = (P2 / P-1 - 1) * 100
spyDay3   = 同期 SPY 收益
abnormalDay3 = stockDay3 - spyDay3
```

这里的 3 个 session 包括事件对齐日、下一个交易日和再下一个交易日。

### 10.5 T+1 versus sector ETF

```text
sectorAbnormalDay1 = stockDay1 - sectorEtfDay1
```

行业 ETF 映射在 [`config.ts:3-24`](../app/lib/config.ts#L3-L24)。没有配置的 ticker 使用 SPY，见 [`analysis-engine.ts:290-300`](../app/lib/analysis-engine.ts#L290-L300)；如果行业 ETF 请求失败也会退回 SPY，见 [`market-impact.ts:82-85`](../app/lib/market-impact.ts#L82-L85)。

### 10.6 Volume surprise

```text
volumeMultiple = eventSessionVolume / average(previous 20 session volumes)
```

实现见 [`market-impact.ts:69-78`](../app/lib/market-impact.ts#L69-L78)。例如 2.0x 表示事件日成交量是此前 20 个交易日均量的两倍。

### 10.7 Pre-event / Post-event 5D

前端辅助计算位于 [`client-utils.ts:40-50`](../app/lib/client-utils.ts#L40-L50)：

- Pre-event 5D：事件前一日收盘价相对再往前 5 个 session 的变化。
- Post-event 5D：从事件前一日收盘价到事件日及随后 4 个 session 的变化。

这些指标用于判断事件前是否已经提前上涨或下跌，以及事件后变化是否持续。

### 10.8 One-year return 与 max drawdown

- 一年收益：最后收盘价 / 第一个收盘价 - 1。
- 最大回撤：遍历价格序列，维护历史峰值，记录从峰值到后续价格的最小比例。

代码位置：[`analysis-engine.ts:269-277`](../app/lib/analysis-engine.ts#L269-L277) 和 [`analysis-engine.ts:342-356`](../app/lib/analysis-engine.ts#L342-L356)。

## 11. Materiality score 到底是什么

它是用于界面排序的 **relative heuristic index**，不是概率、预测收益或统计显著性。

不同来源使用不同基础权重和公式：

### SEC

[`analysis-engine.ts:262-266`](../app/lib/analysis-engine.ts#L262-L266)：

```text
SEC score = form/item base score
          + min(24, abs(T+1 vs SPY) * 2.8)
          + min(12, abs(T+3 vs SPY) * 1.2)
          + min(12, max(0, volumeMultiple - 1) * 7)
```

### News

[`historical-news.ts:353-365`](../app/lib/historical-news.ts#L353-L365)：类别基础分 + 价格窗口接近度 + 原始 T+1 涨跌 + 成交量。

### Macro

[`event-overlays.ts:99-115`](../app/lib/event-overlays.ts#L99-L115)：基础分 43 + 原始 T+1 反应 + 成交量。

### Signal

[`event-overlays.ts:118-143`](../app/lib/event-overlays.ts#L118-L143)：基础分 31 + 前后五日反转强度 + 成交量。

最终所有事件共同按 score 降序排列。由于来源公式并不完全相同，这个分数适合“在当前结果中优先展示什么”，不适合横跨公司或时间做严格量化比较。最终 SPY/行业指标补全后不会重新计算所有来源的 score，这是当前实现的工程取舍。

## 12. 去重与事件合并

实现位置：[`app/lib/analysis.ts:35-74`](../app/lib/analysis.ts#L35-L74)。

去重规则按来源不同：

- NEWS：规范化标题完全相同则去重。
- SEC：同类别且日期相差不超过 1 天则去重。
- MACRO：同一天只留一条。
- SIGNAL：不在这里按标题去重，而是在生成阶段做 14 天间隔控制。

去重后按 score 降序、日期降序重新编号。最终数据可能多于图表可显示数量，因此图表还有独立来源配额。

## 13. 图表如何控制事件密度和时间范围

实现位置：[`app/components/InteractivePriceChart.tsx`](../app/components/InteractivePriceChart.tsx)。

### 时间范围

[`InteractivePriceChart.tsx:7-15`](../app/components/InteractivePriceChart.tsx#L7-L15)：

- 1M：最近 23 个 session
- 3M：最近 66 个 session
- 6M：最近 132 个 session
- 1Y：全部一年数据

用户也可以直接选择自定义开始和结束日期，见 [`InteractivePriceChart.tsx:45-57`](../app/components/InteractivePriceChart.tsx#L45-L57) 与 [`InteractivePriceChart.tsx:123-129`](../app/components/InteractivePriceChart.tsx#L123-L129)。

### 图表事件配额

[`InteractivePriceChart.tsx:9-27`](../app/components/InteractivePriceChart.tsx#L9-L27)：

- SEC：最多 6 个
- NEWS：最多 10 个
- MACRO：最多 4 个
- SIGNAL：最多 5 个

配额避免某一种来源占满整张图。相同日期多个 marker 会横向错开 15 个 SVG 单位，见 [`InteractivePriceChart.tsx:81-95`](../app/components/InteractivePriceChart.tsx#L81-L95)。Macro 使用方形、Signal 使用菱形，其他事件使用圆形，见 [`InteractivePriceChart.tsx:115-119`](../app/components/InteractivePriceChart.tsx#L115-L119)。

所有 marker 支持点击、Enter、Space 和 aria-label，见 [`InteractivePriceChart.tsx:139-152`](../app/components/InteractivePriceChart.tsx#L139-L152)。

## 14. 股票搜索与“任意 ticker”支持

前端在输入停止 **180 ms** 后请求搜索 API，并取消上一次未完成请求，见 [`StockEventDashboardV2.tsx:82-99`](../app/StockEventDashboardV2.tsx#L82-L99)。

搜索 API：

- 限制输入最多 40 个字符；
- 只允许字母、数字、空格、点、`&` 和连字符；
- 搜索响应公开缓存 1 小时，并允许 24 小时 stale-while-revalidate。

代码位于 [`app/api/search/route.ts:3-13`](../app/api/search/route.ts#L3-L13)。

排序逻辑位于 [`ticker-search.ts:25-41`](../app/lib/ticker-search.ts#L25-L41)：精确 ticker 优先，其次是 Quick Pick/配置股票的 ticker 前缀、普通 ticker 前缀、公司名匹配等，最多返回 8 个。

如果 SEC ticker directory 暂时不可用，搜索会退回配置中的 20 只大盘股，见 [`ticker-search.ts:8-22`](../app/lib/ticker-search.ts#L8-L22)。但分析本身不限制在这 20 只股票：只要 ticker 能通过格式校验且 Yahoo 有价格，就可以分析。未知股票的行业显示为 `Unclassified`，行业基准退回 SPY。

## 15. 缓存、超时和失败降级

### 缓存层级

| 内容 | 时长 | 代码 |
| --- | ---: | --- |
| 基础股票分析 payload | 6 小时 | [`analysis-engine.ts:39-41`](../app/lib/analysis-engine.ts#L39-L41)、[`analysis-engine.ts:285-288`](../app/lib/analysis-engine.ts#L285-L288) |
| SEC ticker directory | 24 小时 | [`analysis-engine.ts:109-122`](../app/lib/analysis-engine.ts#L109-L122) |
| 新闻 fresh cache | 6 小时 | [`historical-news.ts:12-15`](../app/lib/historical-news.ts#L12-L15) |
| 新闻 stale cache | 30 天 | [`historical-news.ts:12-15`](../app/lib/historical-news.ts#L12-L15) |
| SPY / 行业 ETF | 6 小时 | [`market-impact.ts:15-36`](../app/lib/market-impact.ts#L15-L36) |
| Fed feed | 12 小时 | [`event-overlays.ts:69-96`](../app/lib/event-overlays.ts#L69-L96) |

新闻同时使用进程内 `Map` 和 Cloudflare Workers Cache API，见 [`historical-news.ts:43-108`](../app/lib/historical-news.ts#L43-L108)。缓存 key 是 `ticker:targetCount`，因此同一股票的 4-window 与 12-window 查询不会错误复用同一结果；内部 Cache API URL 还带有 `v5` 版本段，用于在缓存语义变化时隔离旧记录。其他 `Map` 缓存在 Worker 冷启动后可能消失，因此它们是性能优化，不是持久数据库。

### 为什么 API 响应仍然是 no-store

内部 provider 数据可以缓存，但最终 `/api/analyze` 响应明确禁止浏览器和 CDN 缓存，见 [`api/analyze/route.ts:4-10`](../app/api/analyze/route.ts#L4-L10)。前端也使用 `cache: "no-store"` 和 `clientVersion`，见 [`StockEventDashboardV2.tsx:51-59`](../app/StockEventDashboardV2.tsx#L51-L59)。

这样做是为了避免发布新算法后，用户仍拿到旧结构的组合响应。也就是说：**缓存原始 provider 结果来提高可靠性，但不缓存可能跨版本失效的最终页面 payload。**

### 网络策略

[`analysis.ts:11-32`](../app/lib/analysis.ts#L11-L32) 会安装一次 provider-aware fetch policy：

- 为 SEC 请求补充 JSON Accept 和 User-Agent；
- Yahoo 优先尝试 `query2.finance.yahoo.com`；
- 如果 query2 返回 429，再尝试原来的 query1 host。

主要请求都有 8-18 秒超时。SEC、行业 ETF、Fed 或新闻失败时尽量部分降级；SPY 因为是核心基准，完全不可用时会终止分析，见 [`analysis-engine.ts:298-310`](../app/lib/analysis-engine.ts#L298-L310)。

## 16. 前端状态与交互

主组件是 [`app/StockEventDashboardV2.tsx`](../app/StockEventDashboardV2.tsx)。

- ticker 或新闻窗口数改变后请求 `/api/analyze`，并用 `AbortController` 取消旧请求：[`51-80`](../app/StockEventDashboardV2.tsx#L51-L80)。
- 默认优先选择一条 NEWS，其次选择非 Signal 事件：[`65-70`](../app/StockEventDashboardV2.tsx#L65-L70)。
- 点击图表 marker、新闻或 SEC 公告都会更新同一个 `selectedId`：[`101-129`](../app/StockEventDashboardV2.tsx#L101-L129)。
- 选中事件卡展示原始证据链接和首个 session 的价格反应：[`218-240`](../app/StockEventDashboardV2.tsx#L218-L240)。
- 分析面板展示 9 个指标及解释：[`244-273`](../app/StockEventDashboardV2.tsx#L244-L273)。
- NEWS 和 SEC 分开呈现，避免把原始证据与影响分析混在一个列表中：[`276-301`](../app/StockEventDashboardV2.tsx#L276-L301)。

自然语言摘要由 [`client-utils.ts:53-75`](../app/lib/client-utils.ts#L53-L75) 基于确定性模板生成。它会说明方向、相对 SPY 表现、三日持续性、成交量和事件前走势，并在结尾强调 association-not-causation。当前没有调用 LLM，因此响应成本低、输出稳定且可复现。

## 17. 技术栈与部署

- Next.js 16、React 19、TypeScript 5.9：[`package.json`](../package.json)
- vinext + Vite：将 Next App Router 构建为 Cloudflare Worker 兼容输出。
- Vite 插件组合：[`vite.config.ts:36-58`](../vite.config.ts#L36-L58)
- Worker 入口：[`worker/index.ts:28-47`](../worker/index.ts#L28-L47)
- 生产 API key 通过服务端环境变量注入；`.env.example` 只保留空占位符。

仓库里存在 D1/Drizzle starter 文件，但当前 Event Lens 的分析链路没有使用数据库。核心状态来自外部 API 和缓存。面试时不要说项目已经使用数据库持久化新闻或用户数据。

另一个容易误解的文件是 [`app/lib/supplemental-news.ts`](../app/lib/supplemental-news.ts)。它是早期新闻补充方案，目前没有被主编排文件导入；当前活跃新闻路径只有 `historical-news.ts`。如果面试官看到它，可以直接说明这是未删除的旧实现，生产路径已经集中到新的 resilient historical provider。

## 18. 测试覆盖

运行命令：

```bash
npm run lint
npx tsc --noEmit
npm test
```

当前共有 **13 个**回归测试，重点包括：

- 新闻必须先匹配，之后才能生成 unmatched signal：[`event-reconciliation.test.mjs:5-15`](../tests/event-reconciliation.test.mjs#L5-L15)
- fresh/stale cache 与 Finnhub 速率控制：[`news-resilience.test.mjs:5-28`](../tests/news-resilience.test.mjs#L5-L28)
- Finnhub -> Google -> Yahoo 的降级顺序：[`news-resilience.test.mjs:30-43`](../tests/news-resilience.test.mjs#L30-L43)
- 窗口数从 UI 到 API 和服务端完整传递：[`news-resilience.test.mjs:45-60`](../tests/news-resilience.test.mjs#L45-L60)
- 新闻优先跨窗口分散、同日最多一条：[`news-resilience.test.mjs:62-72`](../tests/news-resilience.test.mjs#L62-L72)
- API key 只存在于忽略的本地环境文件：[`news-resilience.test.mjs:74-80`](../tests/news-resilience.test.mjs#L74-L80)
- 5 个 Quick Picks 的内置档案至少覆盖 4 个日期和 120 天：[`bundled-news-archive.test.mjs:5-19`](../tests/bundled-news-archive.test.mjs#L5-L19)
- 服务端渲染、无因果声明、防止旧响应跨部署和字符编码回归：[`rendered-html.test.mjs:16-53`](../tests/rendered-html.test.mjs#L16-L53)

需要诚实说明：其中很多测试是源码契约和回归测试，并不是对 Finnhub、Yahoo、Google、SEC 的实时端到端集成测试。外部服务仍需要生产监控和定期 smoke test。

## 19. 当前限制与下一步改进

### 数据与统计限制

1. 使用 raw close 而不是 adjusted close，拆股和分红可能影响长期变化。
2. 新闻只有日期，没有精确发布时间；无法正确区分盘前、盘中和盘后。
3. T+1/T+3 是简单 market-adjusted return，没有使用 market model、beta、波动率或显著性检验。
4. Materiality score 是手工启发式，不是经过回测校准的概率。
5. 事件窗口重叠时，无法隔离多个同时发生的公司、行业和宏观事件。
6. 行业 ETF 只为配置中的 20 只大盘股静态维护；其他 ticker 退回 SPY。

### 新闻限制

1. 标题相关性是 exact-token 规则，可能漏掉品牌别名或误收重名词。
2. 只使用标题和来源，没有 licensed full text、实体识别或语义 embedding。
3. Google/Yahoo RSS 可用性和历史深度不稳定。
4. 内置档案只为 Quick Picks 提供演示稳定性，不是可扩展的数据方案。

### 工程限制

1. 多数缓存是单 Worker 实例内存，不是全局持久缓存。
2. Finnhub 按用户选择的 4-12 个窗口串行请求，提高稳定性但增加冷请求延迟；窗口越多，延迟越明显。
3. `globalThis.fetch` provider wrapper 是有效的原型方案，但正式系统更适合显式 provider client，便于测试和观测。
4. SEC User-Agent 在 provider wrapper 中设置了固定值，而基础引擎也读取 `SEC_USER_AGENT`；正式版本应统一为一个配置入口。
5. `supplemental-news.ts` 和未使用的 D1 starter 文件应在正式交付前清理或明确标记为非活跃代码。
6. 公开分析 API 目前没有按访问者实施配额；正式产品应加入请求级限流、provider 成本保护和滥用监控。
7. 当前 NEWS 区域的辅助文案仍写着“同一天最多两条”，但服务端实际规则已经是“同一天最多一条、每窗口最多两条”；这是展示文案未同步的已知问题，不影响后端筛选结果。

### 优先改进顺序

如果面试官问“再给你两周会做什么”，建议回答：

1. 切换到 adjusted close，并保存新闻精确时间与市场时区。
2. 加入可观测性：provider 成功率、延迟、429 次数、fallback 使用率、新闻覆盖跨度。
3. 用公司实体/品牌词典加 embedding reranker 改进标题相关性，但保留规则作为可解释第一层。
4. 用历史事件集回测窗口阈值和 materiality 权重，报告 precision/recall。
5. 使用 market model 或 sector-factor model 计算预期收益和统计显著性。
6. 建立持久新闻缓存和定时预取，降低首次分析延迟。

## 20. 面试介绍话术

### 30 秒版本

> Event Lens 是一个价格优先的美股事件研究工具。它读取一年日线，并按用户选择把价格序列分成 4 到 12 个区间，在每段找到最显著的价格窗口，再查询附近的 SEC 公告、Finnhub 公司新闻和美联储事件。新闻经过公司名匹配、历史覆盖检查、去重、打分和跨窗口分散选择，之后所有事件都对齐到真实交易日，计算相对 SPY、行业 ETF 和成交量指标。系统保留无法解释的价格反转，但明确把它们标成 unmatched signal，而不是虚构原因。

### 2 分钟版本

> 我首先把问题定义为“怎样把全年价格变化与可信证据连接起来”，而不是“怎样展示一个新闻列表”。基础层从 Yahoo 获取股票、SPY 和行业 ETF 日线，从 SEC 获取官方公告。新闻层按用户选择把一年价格分成 4、6、8、10 或 12 段，每段选出由单日变化、五日反转和成交量共同决定的显著窗口，再按窗口串行查询 Finnhub。为了避免再次出现只有一天新闻的问题，结果必须覆盖至少四个日期、120 天和随窗口数量动态变化的最低覆盖数，否则进入 stale cache、内置演示档案、Google historical RSS 或 Yahoo recent-only fallback。
>
> 候选新闻还要通过 ticker、公司名或品牌别名的标题匹配，然后按事件类别、离价格窗口的距离、首日变化和成交量排序。选择时第一轮优先让不同窗口各贡献一条，第二轮才按窗口轮流补充；同一天最多一条、同一窗口最多两条，展示上限为 8 条或所选窗口数中的较大值。之后系统加入 Fed 宏观背景，并寻找前后五日方向相反、幅度至少 4.5%、同时是局部极值的未匹配反转。如果三天内后来找到 SEC、新闻或宏观事件，就删除 unmatched 标签。
>
> 最后每个事件对齐到第一个可用交易日，计算原始收益、相对 SPY 和行业 ETF 的收益、成交量倍数以及前后五日走势。整个产品只描述关联，不把时间接近当成因果关系。

## 21. 高频追问与回答

### 为什么用 price-first，而不是直接抓全年新闻？

因为全年新闻噪声很高，最新新闻还会挤压早期覆盖。价格窗口先定义研究重点，既控制 API 成本，也让全年各个区间都有机会被覆盖。

### 为什么同一天最多一条新闻、每个窗口最多两条？

财报日经常有大量重复转载；图表上的 marker 应代表值得调查的事件，而不是媒体报道数量，因此同一天只保留最高质量的一条。每个窗口最多两条则允许同一阶段存在两个不同日期、不同性质的催化剂，同时防止一个活跃月份占满整张图。算法先让不同窗口各贡献一条，再 round-robin 补第二条，所以新闻总量可以增加，但分布仍保持可读。

### 系统怎么证明某条新闻造成了涨跌？

它不证明。系统只测量日期对齐后的关联，并用 SPY 和行业 ETF 降低市场共同波动的影响。真正的因果识别还需要更精细时间戳、控制变量、事件窗口检验和统计显著性。

### 为什么 Signal 不是 bug？

因为强行给每个价格拐点分配一个新闻会制造虚假解释。Signal 明确展示“这里值得调查，但目前没有足够证据”，这是研究透明度设计。

### 为什么 Finnhub 慢？

系统需要查询用户选择的多个历史窗口，而免费接口容易触发速率限制。当前选择每 1.05 秒串行一次并对 429 重试，以延迟换稳定性；后续可以用持久缓存和后台预取改善。

### 这个系统是真正支持任意股票吗？

分析层不限制 Quick Picks：合法 ticker 且 Yahoo 有价格就可以运行，SEC 匹配和新闻覆盖则视外部数据可用性而定。没有行业映射的 ticker 会使用 SPY 作为回退基准。

### 这个项目中最重要的工程改进是什么？

把不稳定的 Google/Yahoo recent feed 改成 Finnhub 历史窗口主路径，并加入覆盖门槛、fresh/stale cache、速率控制和透明的 provider label。这解决的是线上真实运行与本地模拟不一致的问题。

## 22. 代码导航速查表

| 想讲的内容 | 文件与行号 |
| --- | --- |
| 总编排顺序 | [`app/lib/analysis.ts:80-85`](../app/lib/analysis.ts#L80-L85) |
| Yahoo 价格获取 | [`app/lib/analysis-engine.ts:84-106`](../app/lib/analysis-engine.ts#L84-L106) |
| SEC 解析与分类 | [`app/lib/analysis-engine.ts:130-203`](../app/lib/analysis-engine.ts#L130-L203) |
| 一年摘要与最大回撤 | [`app/lib/analysis-engine.ts:269-277`](../app/lib/analysis-engine.ts#L269-L277)、[`342-380`](../app/lib/analysis-engine.ts#L342-L380) |
| 新闻目标窗口 | [`app/lib/historical-news.ts:145-168`](../app/lib/historical-news.ts#L145-L168) |
| 公司标题匹配 | [`app/lib/historical-news.ts:212-236`](../app/lib/historical-news.ts#L212-L236) |
| Finnhub 速率控制 | [`app/lib/historical-news.ts:239-287`](../app/lib/historical-news.ts#L239-L287) |
| 新闻 provider 降级 | [`app/lib/historical-news.ts:310-341`](../app/lib/historical-news.ts#L310-L341) |
| 新闻打分与跨窗口选择 | [`app/lib/historical-news.ts:353-430`](../app/lib/historical-news.ts#L353-L430) |
| Fed 宏观事件 | [`app/lib/event-overlays.ts:69-116`](../app/lib/event-overlays.ts#L69-L116) |
| Unmatched turn | [`app/lib/event-overlays.ts:118-153`](../app/lib/event-overlays.ts#L118-L153) |
| 删除已匹配 Signal | [`app/lib/analysis.ts:66-75`](../app/lib/analysis.ts#L66-L75) |
| 市场与行业相对指标 | [`app/lib/market-impact.ts:43-90`](../app/lib/market-impact.ts#L43-L90) |
| 搜索自动补全 | [`app/lib/ticker-search.ts:25-41`](../app/lib/ticker-search.ts#L25-L41) |
| 图表范围与 marker | [`app/components/InteractivePriceChart.tsx:7-27`](../app/components/InteractivePriceChart.tsx#L7-L27)、[`81-152`](../app/components/InteractivePriceChart.tsx#L81-L152) |
| 前端选择与分析展示 | [`app/StockEventDashboardV2.tsx:51-129`](../app/StockEventDashboardV2.tsx#L51-L129)、[`203-301`](../app/StockEventDashboardV2.tsx#L203-L301) |

