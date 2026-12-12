# FrameLens

基于 Electron 和 FFmpeg 的本地视频逐帧分析工具，用于复核动画卡顿、对比相邻帧和导出问题截图。

## 开发运行

在 app 目录执行 `npm install` 和 `npm start`。Windows 开发环境需先将免安装包的 resources/ffmpeg.exe 复制到仓库根目录。Linux 使用 PATH 中的 ffmpeg。

## 验证

打开 demo.mp4。默认阈值下应检测到 F15 至 F25 的重复画面，以及 F40 到 F41 的 200 ms 间隔。F26 是恢复变化的帧。

左右方向键逐帧，空格播放或暂停，M 标记。用 A、B 选取两帧，再按 C 对比。时间戳和帧率取自视频，无法单独证明 Unity 渲染卡顿。

## Windows 打包

使用已有免安装包作为运行时，在仓库根目录用 PowerShell 执行 `.\build.ps1 -Runtime 'D:\tools\FrameLens'`。输出在 dist 目录。详见 [构建说明](BUILD.txt) 和 [使用说明](README.txt)。
