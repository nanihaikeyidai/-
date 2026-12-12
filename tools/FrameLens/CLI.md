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

## 浏览器工作台

解压便携包，双击 FrameLens-Web.cmd，保持命令行窗口运行。网页右上角打开视频，或从欢迎页选择两张图片。已有视频可拖到启动脚本上。只用浏览器界面，无需打开桌面窗口。

```powershell
.\framelens.cmd web
.\framelens.cmd web ".\demo.mp4" --fps 30
.\framelens.cmd analyze ".\demo.mp4" --fps 30 --out ".\case-web"
.\framelens.cmd web ".\demo.mp4" --result ".\case-web\result.json" --compare "1,2"
```

- --result 配合分析时的同名原片使用，恢复选段、动画帧率、标记、A/B 对比和已有的光流及 Trace 选段数据。打开前会检查文件名、帧数、分辨率、时长和标记时间，请自行确认视频内容一致。测试包解压后直接打开 marked.mp4 即可恢复内嵌标记。report.json 与 result.json 格式不同。
- 点击右侧标记定位，点击卡片的“对比”查看 A/B。左右键逐帧，Shift 加左右键跳帧，M 打标。每次导出在工作目录 FrameLens-exports 下新建子目录，也可用 --out 指定根目录。刷新或切换视频会清除未导出的修改。一个服务实例共享一个视频，请使用单个标签页。
- 仅监听 127.0.0.1。默认随机端口，--port 8765 可固定端口。--no-open 禁止自动打开浏览器。启动完成后读取 stdout 首行 JSON 的 url 字段，保持进程运行。网址包含随机会话路径，请勿分享。Ctrl+C 结束。浏览器与 CLI 须在同一台机器，视频通过本机回环连接传给 CLI，解码需要临时磁盘空间。
- 源码方式可用 node app/cli.js web，运行环境与 analyze 相同。网页由本地 CLI 提供，不能单独双击 index.html 使用。
