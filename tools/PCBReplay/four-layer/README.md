# PCBReplay 四层版

在浏览器打开本目录的 [index.html](index.html) 即可离线使用。下载时保留同目录的脚本、样式和 MP3。双层版入口仍在[上一级目录](../)。

## 成片

以下两版均为 1080 × 1920 竖屏 MP4，带中文字幕。点击片名查看文件，或点击下载保存原视频。

| 版本 | 时长 | 下载 |
| --- | --- | --- |
| [普通话解说与配乐](four-layer.mp4) | 1 分 44 秒 | [下载完整版](https://github.com/nanihaikeyidai/tools/raw/refs/heads/main/tools/PCBReplay/four-layer/four-layer.mp4) |
| [2 倍速配乐版](four-layer-2x.mp4) | 52 秒 | [下载快放版](https://github.com/nanihaikeyidai/tools/raw/refs/heads/main/tools/PCBReplay/four-layer/four-layer-2x.mp4) |

## 录播

1. 点击「试播」和「进入循环试播」，或用 `index.html?live=1` 直接进入竖屏循环。当前操作区域随镜头移动到画面中间。
2. 点击「开启解说」首次同时开启普通话和配乐，之后两者可以独立开关。旁白期间配乐降低约 8 dB。移动光标或轻触画面可显示全屏和暂停按钮。
3. 双窗口模式下，用同一浏览器的主窗口控制进度，录制新窗口。网页不向直播平台推流。若只需要成片，可以直接运行下方的导出命令。

## 查看四层布局

点击 L1 到 L4 可暂停并查看单层完成状态。点击「分解」查看叠层，再点击步骤恢复相应时间点。点击「初始布局」对照器件位置。页面仅绘制程序生成的示例，无需底图。

| 层 | 演示内容 |
| --- | --- |
| L1 | W5500、两路 RS-485、局部连接与地铜 |
| L2 | 网口控制和两路串口信号 |
| L3 | 12 V、5 V 和 3.3 V 三个独立供电区域 |
| L4 | 地铜和接地过孔 |

示例板的高度缩减约 5.6%，底部端子和右下安装孔一起上移。Q1、Q2 使用 SOT-23 示意，光耦附近预留禁铺区。器件位置、封装和网络均为演示数据。代码没有进行电气校验、隔离认证或 DRC，不可直接用于制板。

## 导出 MP4

从 `tools/PCBReplay` 运行以下命令。使用 Node.js 20 或更高版本、支持 libx264 和 AAC 的 FFmpeg 及中文字体，例如 Noto Sans CJK SC。

```sh
npm install
npm test
npm run video:portrait
npm run video:fast
```

两个输出都是 1080 × 1920、24 fps，遇到同名文件将停止。指定文件名可运行 `node four-layer/export.cjs output.mp4 1`，最后一个参数可选 1 或 2。

| 文件 | 时长 | 声音 |
| --- | --- | --- |
| four-layer.mp4 | 104 秒 | 中文解说和配乐 |
| four-layer-2x.mp4 | 52 秒 | 正常速度的纯配乐，画面和字幕加速 |

## 修改内容

- `scene.js` 保存器件、镜头、逐步走线、图层和字幕。时间单位为秒。局部器件动画用 `oldPhase` 映射到原来的时间轴。
- `app.js` 负责交互、两个窗口的进度同步和音频开关。浏览器和 `export.cjs` 共用绘图代码。
- `narration.mp3` 是普通话合成解说。替换时请保留 104 秒总长及字幕时间点。网页使用 `music.mp3`，快放版使用 `ambient.mp3`。
- `music.py` 包含原创配乐的合成和音量控制代码。需要重新生成配乐时，在空目录下用安装了 NumPy 和 SciPy 的 Python 运行该脚本。脚本读取其同目录下的旁白，用 FFmpeg 将两条配乐写入当前工作目录，默认不覆盖现有文件。
- `test.cjs` 检查字幕时间、前后跳转的画面一致性、信号端点和示例铜区采样。测试范围限于动画。

原创代码沿用上级目录的 [MIT 许可证](../LICENSE)。
