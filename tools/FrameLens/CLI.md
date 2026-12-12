# FrameLens 1.3 · Agent CLI

完整解压 Windows x64 便携包，在 PowerShell 中进入 FrameLens 目录。双击 FrameLens.exe 仍打开桌面版。命令行使用包内 Electron 的 Node 模式，无需额外安装 Node 或启动窗口。

## 先分析，再取证

```powershell
.\framelens.cmd --help
.\framelens.cmd analyze ".\demo.mp4" --fps 30
```

先读 markers，再用返回的实际帧号取证。以下数字适用于练习视频 CityRun.mp4。输出目录必须是新路径，每次任务使用独立目录。

```powershell
.\framelens.cmd analyze ".\CityRun.mp4" --fps 30 --start 45 --end 100 --mark 61 --frames "60,61,78,79" --compare "61,79" --mode blend --alpha 0.5 --export "zip,video,evidence" --out ".\case01"
.\framelens.cmd analyze ".\CityRun.mp4" --fps 30 --start 45 --end 100 --roi "200,250,600,220" --trace ".\SimulatedTrace.json" --offset-ms 500 --out ".\case02" --summary
```

## 给 Agent 的调用约定

- 成功退出码 0，stdout 为一个 UTF-8 JSON 对象，ok 为 true。空 markers 也代表执行成功。参数错误返回 2，处理失败返回 1，错误对象写入 stderr。失败时不要使用残留的部分导出文件。
- 自动化优先使用参数数组直接启动包内 FrameLens.exe，环境变量 ELECTRON_RUN_AS_NODE=1，首个参数为 resources/app/cli.js 的绝对路径。避免将文件名拼接成 shell 命令。只处理可信本地文件。
- 帧号从 1 开始，区间含两端。时间单位为毫秒，原点为首帧。markers 的 startFrame、endFrame 是红框范围，endMs 是末帧起始时间。compareA、compareB 是建议对比帧。停帧的 intervalOrHoldMs 表示保持时长。选段末尾没有恢复帧时 compareB 可能仍在停帧内。
- --fps 指动画帧率，默认 30。--threshold 可选 0.08、0.45（默认）、1.5。--start 和 --end 限定自动分析，仍解码整片。--mark 添加逗号分隔的手动标记，--manual-only 关闭自动标记。导入 FrameLens 标注 MP4 时保留全部内嵌记录，重新检测请用原片。
- --out 写完整 result.json。--summary 配合 --out 缩减标准输出中的光流与 Trace 明细。--frames 导出指定帧 JPEG 并返回时间和瞬时 FPS。--compare 接受两个帧号，输出 compare.png。--mode 可选 blend、diff、side、wipe，--alpha 设混合比例或分割位置（0 到 1）。
- --export 支持任意组合。evidence 导出截图和 CSV，video 导出 marked.mp4，zip 导出 review.zip，含完整原片、标注视频和 report.json。对外分享前核对完整音视频和元数据。光流和 Trace 明细另存于 result.json。
- --flow 分析全画面，--roi 用原图像素指定左上角 x,y,宽,高，至少 32×32，自动开启光流。motion 为 null 表示跟踪不足或时间无效。speed 单位为像素/秒，direction 以向右为零度，顺时针增加。突变提示不自动写入标记。指定 --out 时另存 flow.csv。
- --trace 必须提供 --offset-ms，等于对应事件的 Trace 相对时间减视频时间。负值写作 --offset-ms=-500。只返回与选段重叠的事件，videoStartMs、videoEndMs 已换算到视频时间轴。时间重叠不能证明因果。
- 源码开发可用 Node 24 执行 node app/cli.js analyze demo.mp4。Windows 资源按便携包布局放在 app 的上一级。Linux 需要 PATH 中有支持 libopenh264、drawtext 和 -/filter:v 的 FFmpeg，使用光流需 OpenCV.js，关联 Trace 需 trace_processor_shell。运行 node cli-test.cjs 检查导出和回读。

## Python 调用示例

```python
import json, os, subprocess
from pathlib import Path
root = Path("FrameLens").resolve()
cmd = [root / "FrameLens.exe", root / "resources/app/cli.js",
       "analyze", root / "demo.mp4", "--fps", "30"]
p = subprocess.run(cmd, env=dict(os.environ, ELECTRON_RUN_AS_NODE="1"),
                   capture_output=True, encoding="utf-8", timeout=300)
if p.returncode:
    raise RuntimeError(p.stderr)
print(json.loads(p.stdout)["markers"])
```
