# 复现与验收

[返回首页](../README.md) · [在线查看器](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=zh) · [生成与绑定](architecture.md) · [游戏接入](runtime.md) · [English](reproduction.en.md)

## 在线体验与离线测试

在支持 WebGL2 的浏览器中[打开查看器](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=zh)即可使用。右上角可切换中英文。离线使用时，下载并解压仓库，双击 [index.html](../index.html)。本地文件之间使用普通脚本引用，透明度遮罩也已内嵌。无需启动服务、登录或提供密钥。

[![左侧按网格显示大肥鱼，右侧可选择部件、调整转头和摆尾等参数](../media/mesh.png)](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=zh)

查看器复用 [R1 网格](../src/grid.js) 和 [顶点着色器](../src/head.vert.js)。[调试界面](../src/inspector.js) 使用合成的测试动作与单通道透明度遮罩。遮罩宽高分别取原裁片的四分之一向上取整，颜色由图例指定。小网格线在缩小时淡出，避免摩尔纹。可用它检查关节和绘制顺序，彩色贴图接缝仍要在完整播放器里看。

在仓库根目录使用 Node.js 20 或更高版本运行以下命令，不用安装第三方依赖。

```sh
node --test
```

测试覆盖部件与裁片范围、网格索引、遮罩对应关系、连续换脸、口型位布局、插值和停止条件。它们不依赖原画，也不会生成彩色分层。

如需复测界面，可另装 Playwright 和 Chromium。若已设置 `BROWSER_PATH` 指向兼容浏览器，可跳过浏览器下载。[浏览器测试](../tools/check-inspector.cjs) 会检查双语切换、姿态和镜头、窄屏布局及 WebGL2 失效提示。前一条测试命令打开本地文件，后一条访问 GitHub Pages。

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tools/check-inspector.cjs
node tools/check-inspector.cjs --live
```

## 仅在持有 R1 制作源时重建彩色试演

本仓库没有附带下列 PNG。已有素材时，将输入放在仓库外或被忽略的 `private/` 目录。`api` 是历史文件夹名，以下脚本不会调用在线服务。

```text
private/
  master.png
  api/
    01-rear.png
    02-front.png
    03-face.png
    04-costume.png
```

五张输入都是 2160 × 3840 RGBA PNG。母图 SHA-256 为 `82153d091276e4fafa7b5049f6c7852f77480b362dd0b798da17e61f804c5338`。仅有其他角色的图片时，先按[绑定说明](architecture.md)重新标点并改写相关分区、投影和采样参数。

```sh
npm install --no-save --package-lock=false sharp @napi-rs/canvas playwright
node tools/split.cjs private
node tools/pack.cjs private dist/rebuilt/rig
```

- [split.cjs](../tools/split.cjs) 在 `dist/rebuilt/` 下输出 `native/`、`rig/` 和 `proof/`，写入前会创建目录。裁片生成后重新解码，检查母图回拼。重复运行会更新对应产物。
- [pack.cjs](../tools/pack.cjs) 核对母图摘要、画布与部件顺序，把完整素材和 [播放器](../src/player.js) 写入 `dist/stage.html`。如果已经有 `private/rig/manifest.json` 和配套 PNG，可以直接执行 `node tools/pack.cjs private`，无需安装依赖或重新拆层。
- [masks.cjs](../tools/masks.cjs) 是可选步骤。执行 `node tools/masks.cjs dist/rebuilt/rig`，在 `dist/masks.js` 生成低分辨率透明度遮罩，供对照 [公开示例](../example/masks.js)。它只导出覆盖率。
- `dist/` 包含彩色原画或可还原原画的图层，已加入忽略列表。手工打包时也应排除它。

运行彩色页面复测，需要 Playwright 的 Chromium 或本机兼容浏览器。已安装浏览器时可将 `BROWSER_PATH` 设为可执行文件路径，跳过浏览器下载。

```sh
npx playwright install chromium
node tools/check.cjs
```

[check.cjs](../tools/check.cjs) 在本地打开 `dist/stage.html`，拦截 HTTP 请求，输出 `dist/proof/qa.json`、六档眼口图、组合姿态和桌面与窄屏截图。本次复测使用 Node.js 24、sharp 0.35.5、@napi-rs/canvas 0.1.100、Playwright 1.62.1 和无界面 Edge。

## R1 验收记录

[部件清单](../example/rig.js) 和 [本次重建的 QA 结果](../example/qa.json) 可直接查看。

| 检查 | 方法 | 本例结果 |
| --- | --- | --- |
| 可见层回拼 | 重新读取裁片，检查重叠、所有像素的透明度及非透明像素的颜色 | 3,695,529 个非透明像素，差异 0 |
| 组合姿态 | 3 档偏航 × 2 档俯仰 × 2 档侧倾 × 2 档呼吸 | 24 组 |
| 试演取样 | 26 秒，每秒取 6 个时刻 | 156 帧 |
| 局部覆盖 | 每帧按原图尺寸读回 x=860…1219、y=375…1039，合计 360 × 665 个像素 | 180 次读回最低 alpha 为 255，低于 227 的像素数为 0 |
| 交互 | 对照原画、暂停、半速、切镜、背景、动作、试读与停嘴，检查 390 像素宽视口 | 无页面异常或横向溢出 |

`native` 回拼通过并不意味着 GPU 的静止画面与母图逐像素相同。运动层有补边和透明度调整。覆盖检查局限于脸颈内部窗口，无法发现颜色错误、发丝轮廓抖动、双层嘴线或眼睑中段不自然。需要在黑白底上以原尺寸检查开眼、半闭、闭眼、半张嘴及骤停，再用正常对话尺寸和半速播放复核。

## README 动图怎样制作

[GIF](../media/dafeiyu.gif) 源自既有 1440 × 1440、30 fps 的无声试演。先取 20.60 秒至片尾的半身镜头，再取 6.85～10.05 秒的全身镜头。原录制的全身镜头额外加强过摆尾。导出为 480 × 480、每帧 80 ms、108 帧、无限循环。原视频未随包发布。

持有原片时，在仓库根目录把下面的 `trial.mp4` 换成实际输入路径即可重新编码到新文件。

```sh
ffmpeg -i trial.mp4 -filter_complex "[0:v]trim=start=20.6,setpts=PTS-STARTPTS[a];[0:v]trim=start=6.85:end=10.05,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0,fps=25/2,scale=480:-1:flags=lanczos,split[x][y];[x]palettegen=stats_mode=full[p];[y][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" -an -loop 0 preview.gif
```
