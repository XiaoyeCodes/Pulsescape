# Three.js 优雅系列

在工作室的「效果库」下拉框中选择 **Three.js · 优雅系列**。打开某个效果后，「参数」显示该场景的中文调节项。下方的「独立演示」和「五阶段教学」会在新标签页打开当前效果。项目自带的十个经典效果继续使用各自原有的模式。

![五种优雅场景的实际渲染帧](elegant-gallery.webp)

## 五个场景

| 场景     | 造型、材质与音频映射                                                                                                                                                                                                              | 观察方法                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 液态水滴 | 64 级细分二十面体。3D simplex noise 沿法线轻推表面，有限差分更新照明法线。45 mm 镜头、透射玻璃、四个只进入折射采样的虚光源和柔影共同形成琥珀外观。低频调制位移，中频调制流速，高频轻微收紧粗糙度。拍点从顶部送出约 1.2 秒的涟漪。 | 旋转观察内部暖光和边缘反光的相对位移，调整折射率。         |
| 丝绸飘带 | 三张 400×24 的细分网格沿七个控制点构成的 Catmull–Rom 路径运动。双面 sheen、织纹、丝带间的近距遮蔽和柔化的末端表现叠层。频谱沿布面展开，鼓点触发持续约 2 秒的风波。BokehPass 的深度材质使用相同的顶点变形。                        | 从侧后观察布条的翻面，缩放时焦距跟随旋转中心。             |
| 静水涟漪 | 半径 60 的水面圆盘在雾中消失。八槽环形缓冲保存涟漪中心、年龄和强度，法线由衰减行波和细波叠加。Fresnel 和观察方向决定暖色圆盘的倒影，反面的天光仍会勾出波峰。                                                                      | 低位看破碎的倒影，升高视角看波峰同心圆。                   |
| 浑天仪   | 最多五道香槟金圆环以独立轴和周期转动，四元数平滑倾角。低频轻调速度，中频轻调倾角，高频延长点迹。拍点从中心向一道轨道送出光点。圆环和轨道光点的亮度限制在 Bloom 阈值以下。                                                         | 从正面、侧面与背面比较环的交叉，再拉近看中心光和金属高光。 |
| 光尘     | 沿观察射线在有界三维光束内做 20 步积分。光轴径向与两端都平滑衰减。2,000–4,000 粒微尘受 curl 场推动，离开光束变暗，离焦时增大并变淡。每 23 粒中有 1 粒受高频轻微提亮。                                                             | 从侧面看束形，再沿光束方向观察光学厚度和散景。             |

## 镜头和色彩

左键拖动或单指拖动旋转，滚轮缩放，右键拖动平移。双指同时支持缩放和平移。OrbitControls 使用 0.06 阻尼，平移目标限于中心附近 ±0.28 的范围。开始操作后自动环绕立即停下，松手四秒后用 1.5 秒缓入恢复。双击或点击演示页的「复位视角」会沿球面插值，在 1.2 秒内回到初始机位。横向与纵向构图偏移由相机的 view offset 完成。

| 场景     | 相机距离 | 极角范围 |
| -------- | -------- | -------- |
| 液态水滴 | 2.2–6    | 20°–100° |
| 丝绸飘带 | 3–9      | 35°–145° |
| 静水涟漪 | 4–25     | 50°–86°  |
| 浑天仪   | 2–7      | 5°–175°  |
| 光尘     | 3–10     | 30°–150° |

默认调色板从暖橙 `#FF7A3D` 与冷灰蓝生成低饱和材质。模块只读所传配色的前两项，以 1.2 秒插值到新颜色。RoomEnvironment 的 PMREM 提供各观察方向的环境反射。物理材质使用 ACES 与 sRGB 输出。默认后期的 Bloom 强度 0.18、阈值 1.0，细颗粒强度 0.028。工作室中可单独关闭辉光。

## 五阶段教学

运行 `pnpm install` 和 `pnpm dev` 后打开对应路径。每一行都是项目内独立的 HTML 和 TypeScript 入口，直接访问即可运行。页面内有原理、三项动手实验和一个常见错误。每个入口都能切换五种效果，共享同一套几何、灯光、音频和资源释放代码。完整独立演示位于 `/elegant/index.html`，这些入口也随静态构建一起交付。

| 阶段 | 启动路径                      | 本阶段实际运行的内容                                                       |
| ---- | ----------------------------- | -------------------------------------------------------------------------- |
| 1    | `/elegant/stage-1/index.html` | 中性测试球、摄影棚灯光、环境与 OrbitControls。先转动相机认识亮面和轮廓光。 |
| 2    | `/elegant/stage-2/index.html` | 加入所选场景的真实造型，使用 lil-gui 控制中文参数。                        |
| 3    | `/elegant/stage-3/index.html` | 观察所选材质与光源的关系，在水滴、布面和金属之间对照。                     |
| 4    | `/elegant/stage-4/index.html` | 加入实际音频输入。可拖入音乐或显式开启麦克风，监听增益保持零。             |
| 5    | `/elegant/stage-5/index.html` | 完整处理链、景深、可开关的高光辉光与性能实验。                             |

任一入口可加 `?effect=liquid`、`silk`、`water`、`astrolabe` 或 `dust` 来指定场景。源码见 [演示控制器](../elegant/demo.ts)、[中文课程](../elegant/lessons.ts) 和 [模块目录](../src/visuals/elegant)。

## 在其他页面使用

`createElegantEffect(id)` 返回文档约定的 `EffectModule`。宿主提供动画时钟与容器尺寸。初始化时创建画布，调用 `dispose()` 后释放它。下例假设页面包含可见的 `#preview` 容器。

```ts
import { createElegantEffect } from './src/visuals/elegant/module'
import { silentFrame } from './src/visuals/elegant/audio'

const host = document.querySelector<HTMLElement>('#preview')!
const drop = createElegantEffect('liquid')
drop.init(host, { palette: ['#ff7a3d', '#98a9b2'], params: { ior: 1.45 } })
const silent = silentFrame()
const resize = new ResizeObserver(() =>
  drop.resize(host.clientWidth, host.clientHeight),
)
resize.observe(host)
let previous = 0,
  elapsed = 0,
  raf = 0
function draw(now: number) {
  const dt = previous ? Math.min(0.1, (now - previous) / 1000) : 0
  previous = now
  elapsed += dt
  drop.update(dt, elapsed, silent)
  raf = requestAnimationFrame(draw)
}
raf = requestAnimationFrame(draw)
window.addEventListener(
  'pagehide',
  () => {
    cancelAnimationFrame(raf)
    resize.disconnect()
    drop.dispose()
  },
  { once: true },
)
```

将 Web Audio 的 `AudioNode` 传给 `createAudioAnalyser(source)`，每帧用 `analyser.read(dt)` 替换上例的 `silent`。FFT 为 2048 点，返回 64 档对数频谱与平滑的低、中、高频和能量。attack 约 0.12 秒，release 约 0.8 秒。停止时调用 `analyser.dispose()`，输入流由宿主停止。工作室已有 Worklet 分析器，适配层在其结果上使用同一慢包络，避免重复分析。

`getParamSchema()` 给出每个场景的 5 或 6 项中文参数。`setInteractive(false)` 用于缩略图，`setPalette()`、`setParams()` 和 `resetView()` 可在运行中调用。像素比上限为 1.5，持续低帧率时调低内部渲染分辨率，页面隐藏时暂停绘制。

## 视觉与资源复核

[视角对照图](elegant-views.webp) 展示五种场景的默认视角、背面最近距离、侧后方最远距离和关闭 Bloom 后的画面。测试从允许范围之外输入相机位置，由 OrbitControls 夹回极角和距离边界。逐帧记录包含相机距离、极角和暗像素占比。暗像素占比用于辅助检查留白，视觉主体与标题区同时由渲染图核对。[逐视角记录](elegant-views.json)

使用 `pnpm build` 和 `pnpm bench --elegant` 可以复测五场景帧率、真实 GPU 绘制调用和切换 20 次后的资源差值。开发服务运行时，`node scripts/elegant-art.mjs` 与 `node scripts/elegant-views.mjs` 可重新生成实景预览和视角复核文件。[本机性能记录](benchmark-elegant.json)
