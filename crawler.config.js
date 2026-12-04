// Algolia Crawler 配置（版本化副本）
//
// 唯一事实来源是 Crawler 后台的 Editor：
//   https://dashboard.algolia.com/apps/LQ0ZTS4SKC/crawler → 选择 crawler → Editor
// 本文件仅作仓库留档，切勿提交真实 apiKey；粘贴到后台 Editor 时保留后台原有的 apiKey 行即可。
new Crawler({
    appId: 'LQ0ZTS4SKC',
    apiKey: 'REPLACE_WITH_BACKEND_API_KEY',
    indexPrefix: '',
    rateLimit: 8,
    maxDepth: 10,
    maxUrls: 500,
    schedule: 'at 03:00 every 1 day',

    // 原 js_render: true；VitePress 为静态构建产物，建议设为 false 提速并省额度
    // 若页面存在必须被检索的客户端异步正文，再改回 true
    renderJavaScript: false,

    // 原 start_urls / sitemap_urls（新版原生解析 sitemap，无需单独配置 sitemap_alternate_links）
    startUrls: ['https://sentibeitaokong.github.io/CoreFront-EndConcepts/'],
    sitemaps: [
        'https://sentibeitaokong.github.io/CoreFront-EndConcepts/sitemap.xml',
    ],
    discoveryPatterns: [
        'https://sentibeitaokong.github.io/CoreFront-EndConcepts/**',
    ],
    // 原 stop_urls，补充排除 404 页面
    exclusionPatterns: [
        'https://sentibeitaokong.github.io/CoreFront-EndConcepts/404.html',
    ],
    ignoreCanonicalTo: false,

    actions: [
        {
            // 原 index_name
            indexName: 'CoreFront-EndConcepts',
            pathsToMatch: [
                'https://sentibeitaokong.github.io/CoreFront-EndConcepts/**',
            ],
            recordExtractor: ({$, helpers}) => {
                // 1. 移除代码块、SVG 流程图、目录大纲与页脚噪声（行内 <code> 会保留，不影响搜 API/源码名）
                $(
                    ".header-anchor, .VPDocAside, .VPDocFooter, button.copy, span.lang, .line-numbers-wrapper, div[class*='language-'], pre, svg, script, style"
                ).remove();

                // 2. 关闭 aggregateContent，避免同一标题下的多段正文拼成一条超大记录
                const records = helpers.docsearch({
                    recordProps: {
                        lvl0: {
                            selectors:
                                ".VPSidebarItem.level-0.has-active > .item .text, .VPSidebarItem.level-0.is-active > .item .text",
                            defaultValue: "Documentation",
                        },
                        lvl1: ".vp-doc h1",
                        lvl2: ".vp-doc h2",
                        lvl3: ".vp-doc h3",
                        lvl4: ".vp-doc h4",
                        lvl5: ".vp-doc h5",
                        content: ".vp-doc p, .vp-doc li, .vp-doc td",
                    },
                    aggregateContent: false,
                    recordVersion: "v3",
                });

                const lang = $("html").attr("lang") || "zh-CN";
                // 800 个汉字约 2.4KB，加上中文 URL 编码和 hierarchy 字段也稳居 10KB 上限内
                const CHUNK_SIZE = 800;

                // 3. 完整拆分超长正文（不截断丢内容），同时保证每条记录的 objectID 唯一
                return records.flatMap((record) => {
                    const base = {...record, lang};
                    if (typeof base.content !== "string") {
                        return [base];
                    }

                    const text = base.content.replace(/\s+/g, " ").trim();
                    if (text.length <= CHUNK_SIZE) {
                        return [{...base, content: text}];
                    }

                    const chunks = [];
                    for (let i = 0; i < text.length; i += CHUNK_SIZE) {
                        const partIndex = i / CHUNK_SIZE;
                        chunks.push({
                            ...base,
                            objectID: `${base.objectID}-p${partIndex}`,
                            content: text.slice(i, i + CHUNK_SIZE),
                        });
                    }
                    return chunks;
                });
            },
        },
    ],

    // 首次从旧爬虫切换过来时，聚合去噪会导致记录数骤降，建议先放宽到 90 避免触发 Blocked，
    // 跑通并建立新基线后再改回 30~50
    safetyChecks: {
        beforeIndexPublishing: {maxLostRecordsPercentage: 90},
    },

    // 仅在“新建索引”时应用；同步到后台前若已有旧索引，请先删除再抓取
    initialIndexSettings: {
        'CoreFront-EndConcepts': {
            // 保留原 custom_settings 中的分面字段，补齐 DocSearch v3 必需的 type，移除误配的 searchableAttributes
            attributesForFaceting: [
                'type',
                'lang',
                'tags',
                'hierarchy.lvl0',
                'hierarchy.lvl1',
            ],
            attributesToRetrieve: [
                'hierarchy',
                'content',
                'anchor',
                'url',
                'url_without_anchor',
                'type',
                'lang',
            ],
            attributesToHighlight: ['hierarchy', 'content'],
            attributesToSnippet: ['content:10'],
            camelCaseAttributes: ['hierarchy', 'content'],
            searchableAttributes: [
                'unordered(hierarchy.lvl0)',
                'unordered(hierarchy.lvl1)',
                'unordered(hierarchy.lvl2)',
                'unordered(hierarchy.lvl3)',
                'unordered(hierarchy.lvl4)',
                'unordered(hierarchy.lvl5)',
                'unordered(hierarchy.lvl6)',
                'content',
            ],
            distinct: true,
            attributeForDistinct: 'url',
            customRanking: [
                'desc(weight.pageRank)',
                'desc(weight.level)',
                'asc(weight.position)',
            ],
            ranking: [
                'words',
                'filters',
                'typo',
                'attribute',
                'proximity',
                'exact',
                'custom',
            ],
            highlightPreTag: '<span class="algolia-docsearch-suggestion--highlight">',
            highlightPostTag: '</span>',
            minWordSizefor1Typo: 3,
            minWordSizefor2Typos: 7,
            allowTyposOnNumericTokens: false,
            minProximity: 1,
            ignorePlurals: true,
            advancedSyntax: true,
            attributeCriteriaComputedByMinProximity: true,
            removeWordsIfNoResults: 'allOptional',
            // 适配前端源码标识符（如下划线命名）与中英混合分词
            separatorsToIndex: '_',
            indexLanguages: ['zh', 'en'],
            queryLanguages: ['zh', 'en'],
        },
    },
})
