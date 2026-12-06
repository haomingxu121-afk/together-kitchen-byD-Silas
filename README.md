# 一起厨房 · 水彩厨房

> 知乎黑客松参赛作品

选食材、看做法、生成采购清单——一个可以在浏览器里直接玩的水彩风厨房。

## 在线体验

- **国内加速（推荐）**：https://passing-buzzard-d8f548ska11577b0-1408432768.tcloudbaseapp.com/
- GitHub Pages：https://haomingxu121-afk.github.io/together-kitchen-byD-Silas/

## 项目结构

```
.
├── index.html              入口页（<html data-zhihu-api> 开启知乎导入）
├── kitchen.js              主程序（2.19MB，含全部业务模块）
├── kitchen-data.json       食谱、食材与音频清单
├── style.css               主样式
├── theme-*.css             主题皮肤（8 套）
├── _worker.js              Cloudflare Pages Function：/api/zhihu/* 代理
├── _routes.json            Pages 路由声明（只接管 /api/zhihu/*）
├── assets/                 食材、菜品、场景图片（webp）+ 音频
│   ├── audio/              背景音乐与音效（10 个 mp3，5.4MB）
│   └── opening/            开场插画
├── artbook/                图鉴素材（cutouts / layers）
├── reading/                本地食谱与资料页（375 页）
├── server/                 知乎代理的服务端适配
│   ├── pages.mjs           Cloudflare Pages 入口
│   └── cloudbase/          CloudBase 云函数适配（index.js + pack.py）
├── src/                    源码模块（39 个 .js，未压缩）
├── tools/                  构建与回归脚本（20 个）
└── docs/                   验收报告、产品介绍
```

## 知乎导入接口

`_worker.js` 把 `/api/zhihu/{find,resolve,import}` 转发到 `developer.zhihu.com`，
需要平台侧环境变量 **`ZHIHU_ACCESS_SECRET`** 才能工作：

- **Cloudflare Pages**：Settings → Environment variables 添加该变量，直接部署本目录即可
- **CloudBase 云函数**：用 `server/cloudbase/pack.py` 打包，入口 `index.main`，Node.js 20+，
  另需 `KITCHEN_ALLOWED_ORIGINS` 指定站点域名

未配置时接口返回 `503 {code:'not_configured'}`，前端会自动降级为「粘贴原文」模式，
不影响其余功能。

## 本地运行

纯静态站点，不需要构建。任选一种：

```bash
# Python
python3 -m http.server 8080

# Node
npx serve .
```

然后打开 http://localhost:8080

> 必须通过 HTTP 服务访问，直接双击 `index.html`（file:// 协议）部分功能不可用。

## 技术要点

- **零依赖、纯静态**：没有框架、没有构建步骤，1783 个文件直接部署
- **图片按需加载**：1335 张 webp 独立存放，首屏只拉当前可见的部分，关键路径约 2.8MB
- **离线优先**：`kitchen-data.json` 内置食谱与食材知识，无后端也能完整运行
- **水彩主题**：8 套 CSS 皮肤，可运行时切换
- **声音设计**：昼夜两套背景音乐 + 烹饪/饮水/宠物音效，首次交互后按需加载
- **单一入口**：所有模块打包进 `kitchen.js`，避免首屏发起数十个请求

## 部署

线上版本托管在腾讯云云开发（CloudBase）静态网站托管，上海节点：

```bash
tcb hosting deploy . -e <env-id>
```

GitHub Pages 直接从 `main` 分支根目录发布即可。
