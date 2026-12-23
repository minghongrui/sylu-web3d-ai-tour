# AGENTS.md — 项目部署与协作说明

本文件供后续接手本项目的 AI 助手快速了解部署配置与路径约定。

## 在线部署信息
- **GitHub 仓库**：`https://github.com/minghongrui/sylu-web3d-ai-tour`（默认分支 `main`）
- **GitHub Pages 在线地址**：`https://minghongrui.github.io/sylu-web3d-ai-tour/`
- **自动部署工作流**：`.github/workflows/deploy.yml`（推送到 `main` 分支后自动执行 `npm ci && npm run build` 并发布 `dist/` 到 GitHub Pages）

## 路径约定（重要：防止破坏 GitHub Pages）
GitHub Pages 部署在子路径 `/sylu-web3d-ai-tour/` 下，而非站点根路径 `/`：
- `vite.config.js` 必须保留 `base: './'`。
- 所有指向 `public/` 的静态资源在代码中必须使用**相对路径**（`./models/...`、`./draco/...`、`./assets/...`、`./data/...`），**禁止**使用前导斜杠（如 `/models/...`、`/assets/...`），否则线上会出现 404。
- 单个提交到 Git 的模型文件须小于 100 MB（GitHub 单文件限制）；`node_modules/`、`dist/`、`output/` 已在 `.gitignore` 中忽略。

## 本地开发、测试与发布流程
```bash
# 本地预览（http://127.0.0.1:5178/）
npm run dev

# 局域网手机/平板预览
npx vite --host 0.0.0.0 --port 5178

# 每次修改后必须通过测试与构建
npm test && npm run build

# 推送更新（自动触发 GitHub Pages 重新部署，约 1 分钟生效）
git add . && git commit -m "Update Rxx" && git push
```
