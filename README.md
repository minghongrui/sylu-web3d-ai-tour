# 沈阳理工大学 · 兵工校园导览

- **在线预览（GitHub Pages）**：[https://minghongrui.github.io/sylu-web3d-ai-tour/](https://minghongrui.github.io/sylu-web3d-ai-tour/)
- **GitHub 仓库**：[https://github.com/minghongrui/sylu-web3d-ai-tour](https://github.com/minghongrui/sylu-web3d-ai-tour)

在本目录运行 `npm run dev`，浏览器打开 [本机预览](http://127.0.0.1:5178/)。若端口已在使用，先检查是否已经运行同一工程。新机器先用 Node.js 22 和 `npm ci` 安装锁定依赖。

- `npm test` 检查地标、地图范围、导览指令和重复网格的空间变换。
- `npm run build` 生成静态目录 `dist/`。项目已配置 `base: './'` 与相对资源路径（`./models/`、`./draco/`、`./assets/`、`./data/`），兼容子路径与根路径部署。
- 推送到 `main` 分支后，`.github/workflows/deploy.yml` 会自动构建并部署到 GitHub Pages（`git add . && git commit -m "Update Rxx" && git push`）。
- 开发服务运行期间，可用 `npm run preview -- --port 5190` 单独检查构建结果。

## 操作

- 点地标、地图上的圆点或列表项飞往目的地。镜头抵达后计入打卡，切换目的地会取消上一次飞行。详情页的左右箭头按当前筛选类别切换。
- 鸟瞰状态拖动旋转、滚轮缩放、右键平移。点「鸟瞰」可返回全校视角。漫步时使用 WASD 或触控方向键，拖动画面环视。
- 「思政巡礼」按十站顺序循环。可暂停、继续或跳站。切换到上一站或下一站会恢复播放。双目模式可在浏览器中体验分屏。
- 导览默认用本地知识库。可输入「带我去志学堂」「切换到黄昏带我看琴湖」「开启全校自动思政巡礼」。在线模式需自行配置，原有配置会写入浏览器本地存储。演示机建议使用离线模式。
- 「打卡」可查看进度或答题。原有「演示模式：一键全亮」会写入当前浏览器打卡记录，建议用单独浏览器配置文件演示。

## 维护

- `src/data/landmarks.js` 管理机位和地图标定。地图依据 REG_TopDownPlan 的 Blender 相机推算，更换底图后需同步修改范围。
- `src/scene/staticCampus.js` 按网格、材质、投影设置和空间区域合并静态物件。动态物件应放到静态根节点之外。更改投影物或光源时同步将 `renderer.shadowMap.needsUpdate` 置为 true。
- R28 新增 `src/scene/r28Cleanup.js`：移除图书馆南侧覆盖环路的遗留 `R13_A10_SouthPavedPlaza` 大平板，统一压低 13 处高出沥青路面的早期矩形广场/垫板以消除切穿道路现象，并分离新二食堂（B21）、科学会堂（B09）、利合宾馆（B20）、13 号实验室（B22）屋顶与一食堂广场条纹的共面深度冲突。Blender 同步脚本见 `scripts/build_r28_blender.py`。
- R27 在校园地标面板增加 17 个建筑近景。campus_r27.glb 同步新增构件和中文招牌，加载失败时保留原招牌。[逐栋实拍核验](../SYLU_3D_Workspace/photoreal_9plus/R27/README.md)。
- R26 已加载 shells_r25.glb 与 science_r26.glb。新增屋面、幕墙及科学会堂近景。[实拍对比及测试](../SYLU_3D_Workspace/photoreal_9plus/R26/README.md)。
- R23 同步艺帆馆双柱及钢桁架、志学堂夜景和近景机位。[实拍对照](../SYLU_3D_Workspace/photoreal_9plus/R22/README.md)。
- R21 已同步南门、校训石、志学堂、艺帆馆地形和道路批次。见 [模型与复核记录](../SYLU_3D_Workspace/photoreal_9plus/R21/README.md)。
- R18 沿用原始校园 GLB，另加载 architecture_r17.glb 和 gate_r18.glb。前者按材质清单替换旧构件，后者补充北门并分离迎新拱门。北大门详情卡可切换迎新和日常场景。详见 [母版与校验](../SYLU_3D_Workspace/photoreal_9plus/R18/README.md)。
- 修改前的主要源码在 [备份](output/web3d-before.tar.gz) 中，含 src、index.html、package.json、vite.config.js。回看旧版时可解压到新目录，配合现有 public 和对应依赖使用。

## 本机验证（以下性能采样早于 R17、R18）

Chrome 无头模式，1440 × 900，白天默认鸟瞰，加载稳定后连续三次各采样 3 秒。旧版与新版分别使用各自默认机位。统计的是 requestAnimationFrame 的每秒回调次数，受系统负载和浏览器调度影响。

| 版本 | 第一次 | 第二次 | 第三次 |
| --- | ---: | ---: | ---: |
| 修改前开发版 | 10.2 | 10.8 | 10.4 |
| 修改后开发版 | 42.7 | 42.1 | 42.7 |
| 修改后构建版 | 40.6 | 40.8 | 41.5 |

静态校园网格对象从 4,574 个减少到 3,324 个。此统计不含另行加载的植被，也不等于每帧实际绘制调用数。手机使用浏览器窄视口验证，未在真机或头显上测试。在线大模型接口未接入实测。
