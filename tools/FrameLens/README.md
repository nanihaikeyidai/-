# FrameLens

桌面版和本机浏览器版都可将单个视频直接拖到窗口内自动分析。切换视频前请先导出需要保留的标记。
## 浏览器预览

双击便携包的 FrameLens-Web.cmd，或运行 `.\framelens.cmd web`。可在本机浏览器内逐帧复盘、对比、分析、打标及导出。详见 [浏览器工作台](CLI.md#浏览器工作台)。

## Agent 命令行

解压带 CLI 的便携包，在 PowerShell 运行 `.\framelens.cmd analyze .\demo.mp4 --fps 30`。详见 [命令和 JSON 约定](CLI.md)。

基于 Electron 和 FFmpeg 的本地视频逐帧分析工具，用于复核动画卡顿、对比相邻帧和导出问题截图。

## v1.3 · 逐帧预览与开发分析

测试人员按 M 一键标记。开发人员用 Shift + 方向键跳帧，P / N 切换标记，L 循环播放。选择“锁 A”固定基准帧，再逐帧移动 B。支持透明叠加、滑动擦除、左右并排及差值。

- 光流（实验功能）支持固定区域、位移、方向、逐帧速度、周期速度、加速度、反向提示和 CSV 导出。
- Perfetto（实验功能）用可识别的共同事件做单点校时，联动查看视频帧、切片和 CPU 调度。详见 [操作说明和限制](README.txt)。

## 开发运行

以下命令从仓库根目录开始。Windows 上先将 FrameLens 免安装包中的 `resources/ffmpeg.exe` 复制到 `tools/FrameLens/ffmpeg.exe`。Linux 使用 PATH 中的 ffmpeg。导出视频需支持 libopenh264 和 drawtext。

```sh
cd tools/FrameLens/app
npm install
npm start
```

OpenCV.js 通过 npm 安装。Windows 源码模式请将 v1.3 免安装包中的 `resources/trace_processor_shell.exe` 放在与 ffmpeg.exe 相同的目录。Linux 请将 Perfetto Trace Processor v59.1 的 trace_processor_shell 加入 PATH。只有导入 Trace 时才需要它。

运行测试前，切换到 `tools/FrameLens/`。

## 验证

运行 `node analysis-test.cjs` 检查运动统计和 Trace 解析。传入 OpenCV.js 路径可同时检查合成图像位移，例如 `node analysis-test.cjs ./app/node_modules/@techstark/opencv-js/dist/opencv.js`。

打开 demo.mp4。默认阈值下应检测到 F15 至 F25 的重复画面，以及 F40 到 F41 的 200 ms 间隔。F26 是恢复变化的帧。

左右方向键逐帧，空格播放或暂停，M 标记。用 A、B 选取两帧，再按 C 对比。时间戳和帧率取自视频，无法单独证明 Unity 渲染卡顿。

## Windows 打包

使用 v1.3 免安装包作为运行时，在 `tools/FrameLens/` 目录用 PowerShell 执行 `.\build.ps1 -Runtime 'D:\tools\FrameLens'`。输出在 dist 目录。详见 [构建说明](BUILD.txt) 和 [使用说明](README.txt)。

## FrameLens 1.2 · 区间分析与 ZIP 测试包

1. 选择原片。在右侧输入动画原本应该达到的 FPS，默认 30。视频 FPS 来自时间戳，无需手填。
2. 拖动波形两侧的绿色把手，松开自动分析。也可以逐帧定位后点击“设起点”和“设终点”。范围含首尾两帧。“全片”恢复完整范围。
3. 调整区间、FPS 或相似判定会重算自动标记，保留全片手动标记。对自动结果点 × 可排除误报。已写入视频的红框不能删除，请用原片重新分析。
4. 选择“导出测试包 ZIP”自动生成完整输入文件 original（保留扩展名）、整段标注视频 marked.mp4 和 report.json。ZIP 保留原始字节，不对视频做额外压缩。区间只控制分析，分享前请检查区间外画面、原音频和元数据。
5. 收到 ZIP 后解压，用工具打开 marked.mp4 恢复标记，打开 original 重新分析。若导入的是已标注视频，只能打包该输入文件，无法还原无标注原片。

算法与报告
每个动画周期为 1000 / 动画 FPS 毫秒。恒定帧率下，同一画面通常允许连续出现 ceil(视频 FPS / 动画 FPS) 帧，至少一帧。实际根据首张和末张相似画面的 PTS 差是否达到一个动画周期判断，容差取 1 ms、周期的 3%、典型视频帧间隔的 8% 中的最小值。选区不足四个正间隔时用全片中位数作为参考。时间戳跳变独立标记，并中断相似画面统计。
例如 60 FPS 录屏、30 FPS 动画，连续出现两帧相同画面是正常的。连续十帧相同画面约持续 166.7 ms，超出正常约 133.3 ms。多停时长用保持时长减去动画周期与录像典型间隔中的较大值。跨边界的静止段只统计区间内可见部分。选择预期持续运动的区间，正常静止、局部动作和编码噪声都可能影响结果。
报告采用从 1 起的帧号和从 0 起的相对毫秒。video 为输入信息，analysis 为分析参数和范围，markers 包含来源、红框首尾、对比帧及时间。estimatedExcessMs 是估计多停时长，extraVideoFrames 为超出允许数量的录像帧数。对于已内嵌标记的输入不重新分析，analysis 为空。sha256 可验证视频完整性。

## 标注视频

打开原视频，检查右侧标记，点 × 排除误报。按 M 标记当前帧。点击右上角“导出标注视频”另存整段 MP4。
每一帧的左下角都会显示帧号和相对时间 HH:MM:SS.mmm。手动标记和异常间隔只框当前帧。疑似停帧从停住的第一帧框到最后一帧，恢复运动的帧供对比使用。右侧显示实际红框范围。
导出使用原视频重新编码为 H.264，保留第一条音轨并转 AAC。不要移动原文件。请用原始文件保留画质，标注版用于复核。
将导出的 MP4 作为文件直接发给同事。用 1.1 再打开可恢复内嵌列表，点击标记跳到红框首帧。可新增手动标记再导出。已写入画面的标记无法移除，要删除或重新分析请打开原片。
聊天软件压缩、剪辑或重新封装可能移除内嵌索引，帧号和红框仍随画面保留。单帧红框在正常播放时很短，可用慢放或逐帧查看。
验证样片 FrameLens-demo.mp4 有三处标记，F15–25、F41、F75。demo.mp4 为无标注原片。


导出回读测试可运行 `node roundtrip.cjs 路径/ffmpeg.exe`，使用随包提供的 FFmpeg（支持 libopenh264 和 drawtext）。

运行区间测试 `node segment-test.cjs`。
