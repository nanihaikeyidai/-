# 工具集合

本仓库按工具划分目录。每个工具独立管理源码、依赖、测试和打包脚本。

## 工具索引

| 工具 | 用途 | 技术栈 |
| --- | --- | --- |
| [FrameLens](tools/FrameLens/) | 逐帧对比、卡顿标注、光流分析与 Perfetto 时间关联 | Electron / FFmpeg / OpenCV |
| [PCBReplay](tools/PCBReplay/) | 回放 W5500 与双路 RS-485 的布局布线，导出 MP4 | HTML Canvas / Node.js / FFmpeg |

## 目录约定

- 新工具放在 `tools/<工具名>/`，并在上表登记。
- 在各工具目录内查看 README、安装依赖和运行测试。
- 可复用的代码放在 `shared/`，跨工具的自动化脚本放在 `scripts/`，有实际内容时再创建。
- 安装包、构建目录和运行时依赖不入库。测试素材使用合成样片，避免提交真实录屏、访问令牌或个人配置。

## FrameLens 快速检查

在仓库根目录执行以下命令。区间算法测试只需要 Node.js。

```sh
cd tools/FrameLens
node segment-test.cjs
```

[开发与打包说明](tools/FrameLens/README.md) · [测试人员使用说明](tools/FrameLens/README.txt) · [演示样片](tools/FrameLens/demo.mp4)
