# Pulsescape

浏览器端音乐可视化工作室。在本机打开音乐、观察节拍，调出自己的画面，再导出截图或带音轨的视频。**每次打开页面，扬声器监听都默认静音。** 播放、分析和录制都可以在静音状态下进行。

A browser-based music visualization studio with ten classic effects and five interactive 3D studies. Play local audio, orbit a scene, and export a still or a video with sound. Each new session starts with speaker monitoring muted.

![Pulsescape 工作室实机截图 · Pulsescape studio running in Chromium](docs/studio.png)

## 启动 · Quick start

使用 Node.js 20.15+ 或 22、pnpm 10。首次安装需要联网。Use Node.js 20.15+ or 22 and pnpm 10.

```sh
pnpm install
pnpm dev
```

打开终端显示的本机地址，默认是 [127.0.0.1:5173](http://127.0.0.1:5173/)。选择 **试听示例 / Play demo**，或将音频和文件夹拖入页面。**音频库 / Library** 中已有三首可切换的原创示例。需要监听时，手动点击播放器的扬声器图标。

Open the local URL printed by Vite. Choose **Play demo**, drop files or folders, or open **Library** to select a track. Click the speaker button when you want audible playback. Files, analysis, settings and exports stay in the browser.

## 工作室 · Studio

**1.2 新增「Three.js · 优雅系列」**。在效果库的引擎下拉框中选择该项，可切换液态水滴、丝绸飘带、静水涟漪、浑天仪和光尘。左拖旋转，滚轮缩放，右拖平移，双击平滑复位。每个场景支持独立调参、配色、保存、分享与录屏。

Choose **Three.js · Elegant** for five physically lit scenes with interactive cameras. The standalone demo accepts a dropped file or a microphone input and keeps the speaker output silent. Five independently runnable lessons build up the lighting, geometry, materials, audio and post-processing. [五个场景与教学入口 · Scene and lesson guide](docs/ELEGANT.md)

![优雅系列实际渲染 · Elegant collection, rendered by the five modules](docs/elegant-gallery.webp)

**效果库 → 全部引擎 → Three.js** 会把当前效果切换到 Three.js。随后点击缩略图即可在同一引擎里浏览全部十种效果，舞台右上角显示实际渲染引擎。选好配色和参数后，可以把引擎选择一并保存到预设或分享链接。

Choose **Effects → All engines → Three.js** to render the current scene with Three.js. All ten gallery entries support this mode. The original Canvas 2D and WebGL effects remain available in the same menu. Older shared scenes reopen with their original renderer.

![十种 Three.js 场景的实际渲染画面 · Frames rendered by the ten Three.js scenes](docs/three-gallery.webp)

| 功能 · Feature     | 操作 · How to use it                                                                                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 音源 · Inputs      | 支持 MP3、WAV、OGG、FLAC、AAC/M4A、WebM/Opus，读取标题、艺术家和封面。Use the microphone button or open **More inputs** for folders, an HTTP(S) audio URL, and tab/system capture on supported browsers.                 |
| 播放器 · Transport | 通过波形跳转，调整音量、静音、随机和循环。Drag queue rows or use their up/down buttons to reorder. Repeat cycles through off, list and one.                                                                              |
| 效果 · Effects     | 地形波、频谱柱、频谱环、相位示波器、粒子星云、霓虹隧道、流动墨水、分形万花筒、脉动球体、文字律动。Pick a thumbnail, change one of eight palettes, or tune the schema-generated controls and accent color.                |
| 后处理 · Post      | 辉光、色差、胶片颗粒、CRT 扫描线和拖影可独立叠加。Switch effects with an 800 ms crossfade. The output canvas includes all enabled passes.                                                                                |
| 节拍 · Timing      | 在 **参数 → 节拍设置** 中敲击测速、倍速/半速或微调 ±50 ms。Adjust onset sensitivity and six band gains. Enable **Auto VJ** and set its bar interval in **Controls**.                                                     |
| 预设 · Presets     | 在参数面板底部按名称保存、调用、删除预设，导入或导出 JSON。Saved presets use local storage. Share links carry the scene settings in the URL fragment.                                                                    |
| 导出 · Export      | **导出** 可保存 PNG 或录制 480p、720p、1080p WebM，可设置时长或提前停止。Recordings retain the stage aspect ratio and include source audio even while monitoring is muted.                                               |
| 显示 · Display     | 播放期间空闲 3 秒进入沉浸显示，移动指针或轻触可唤回。Swipe horizontally on the stage to change scenes. The language button switches English/Chinese. **Reduce flashing** initially follows the system motion preference. |

共享音频需要通过浏览器选择含音轨的标签页或窗口，并启用共享音频。麦克风和共享输入始终关闭本地监听，避免回授。直链音源的服务器需要允许跨域读取。文件解码取决于浏览器的媒体编解码器，失败时页面会给出提示。

For live capture, use localhost or HTTPS and allow the browser permission. Enable audio in the screen-sharing chooser. Browser and OS support determine which sources the chooser offers. Remote URLs must be readable through CORS. Stopping live input releases the capture tracks.

## 快捷键 · Keyboard

| 按键 · Key            | 操作 · Action                                                                   |
| --------------------- | ------------------------------------------------------------------------------- |
| Space                 | 播放 / 暂停 · Play / pause                                                      |
| ← / →                 | 后退 / 前进 5 秒 · Seek ±5 seconds                                              |
| ↑ / ↓                 | 调整音量 5% · Adjust volume by 5%                                               |
| 1–9                   | 选择画廊前九项 · Select the first nine gallery effects                          |
| R                     | 随机切换效果 · Random effect                                                    |
| F                     | 切换预览全屏 · Toggle stage fullscreen                                          |
| H                     | 隐藏 / 显示界面 · Hide / show controls                                          |
| D                     | 切换调试面板 · BPM, confidence, beat indicator, band levels, FPS and frame cost |
| Tab / Shift+Tab / Esc | 键盘导航、关闭对话框 · Navigate controls and dismiss dialogs                    |

## 构建与安装 · Build and install

```sh
pnpm build
pnpm preview
```

将整个 `dist/` 目录部署到 HTTPS 静态主机，支持子目录部署。首次联网访问且离线缓存完成后，应用、十种效果和三首示例都可离线启动。支持安装的浏览器可以通过地址栏安装 PWA。本地音乐可在离线会话中重新选择。

Deploy the contents of `dist/` to a static HTTPS host. A versioned service worker precaches the app shell, workers, effect modules, icons and gallery images. Open the site online once to populate the cache. File handles and the play queue are session-local. Presets persist across sessions.

## 测试 · Verification

首次运行浏览器测试，先安装锁定版本对应的 Chromium。Install the test browser once.

```sh
pnpm exec playwright install chromium
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm bench
pnpm bench --three
pnpm bench --elegant
```

Vitest runs synthetic PCM tests in Node and component tests in muted Chromium. Coverage gates apply to all runtime TypeScript and separately to the analysis directory. Playwright exercises the production build, including seven codec fixtures, context recovery, mobile gestures, offline reload, PNG signatures and decoded WebM audio. GitHub Actions runs the checks on pushes and pull requests.

**性能实测 · Performance.** Windows 11、Core i9-13900H、Intel Iris Xe、Chromium 143、D3D11、100 Hz。以 1920×1080 内部画布逐项测量，十种 Three.js 效果的平均帧率均约为 100 FPS。粒子场景单次绘制 100,000 个点。预热后连续切换 20 次，WebGL 上下文保持 1 个，受测 GPU 对象与 DOM 节点数前后一致。帧率随硬件、刷新率和浏览器变化。[Three.js 实测](docs/benchmark-three.json) · [原版实测](docs/benchmark.json) · [验收清单](docs/ACCEPTANCE.md)

Both benchmark modes record animation-frame intervals, GPU draw calls, allocation and deletion counts, DOM nodes and JS heap samples after garbage collection. The Three.js benchmark measured about 100 FPS for every scene on the machine above. Run `pnpm bench` and `pnpm bench --three` after a production build to repeat the measurements.

## 架构 · Architecture

```mermaid
flowchart LR
  F[Files / URL / synth worker] --> B[AudioBuffer]
  B --> P[Audio player]
  L[Microphone / display stream] --> P
  P --> M[Muted monitor]
  P --> A[AudioWorklet FFT + tempo]
  P --> R[Recording audio stream]
  B --> O[OfflineAudioContext + grid worker]
  A --> C[AudioFeatures + beat clock]
  O --> C
  C --> V[Canvas 2D / WebGL2 / Three.js preset]
  V --> S[Post-processing + crossfade]
  S --> X[Display / PNG / WebM]
  R --> X
```

React 18 和 Zustand 管理界面与低频设置。音频时钟、分析帧和渲染循环独立运行。The renderer reads the current features once per animation frame. React does not receive a spectrum-sized state update on every audio hop. [音频与渲染管线](docs/ARCHITECTURE.md) · [实现决策](docs/DECISIONS.md)

## 新增效果 · Add a preset

1. 在 `src/visuals/presets/<id>/index.ts` 导出返回 `VisualPreset` 的默认工厂。Implement `init`, `update`, `render`, `resize` and `dispose`. Use `RenderContext.colors()`, `values()` and `reduced()` to honor studio settings.
2. 在 `src/visuals/core/catalog.ts` 注册唯一 ID、双语名称、渲染器、参数和动态 `load`。Numeric schema entries specify a default, limits and step. The inspector, share decoder and JSON importer use the same schema.
3. 在 `update(features, dt)` 中记录音频输入，在 `render()` 中绘制。Release geometry, programs, textures, buffers and render targets when the preset is disposed. The sphere demonstrates shared renderer ownership.
4. 在 `src/visuals/presets/three/index.ts` 中为同一 ID 注册 Three.js 场景。Build its scene once, register disposable objects with `ThreeStage.own()`, then return a frame-update function. The two rendering modes share parameters and palettes.
5. 启动开发服务后运行 `node scripts/thumbnails.mjs` 和 `node scripts/thumbnails.mjs --three` 生成两套真实缩略图。Update the expected catalog size in the registry and browser tests, then run the tests and benchmark.

示例音频由振荡器、包络和确定性噪声生成。The test fixtures are short synthetic tones. Regenerate codec fixtures with FFmpeg using `node scripts/fixtures.mjs`.
