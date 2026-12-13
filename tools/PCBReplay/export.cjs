'use strict';

// Node streams raw frames to FFmpeg. No browser or screen capture is needed.
const { spawn } = require('node:child_process');
const { pipeline } = require('node:stream/promises');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { createVideoRenderer, duration } = require('./scene.js');

async function main() {
  const [output = 'replay.mp4', speedArg = '2', sizeArg = '1920', file] = process.argv.slice(2);
  const speed = Number(speedArg);
  const width = Number(sizeArg);
  const fps = 24;
  if (![0.5, 1, 1.5, 2, 3, 4].includes(speed) || ![960, 1280, 1920].includes(width)) {
    throw Error('Usage: node export.cjs output.mp4 [0.5|1|1.5|2|3|4] [960|1280|1920] [local-image]');
  }
  const image = file ? await loadImage(require('node:fs').readFileSync(file)) : null;
  if (image && (image.width !== 1536 || image.height !== 1239)) {
    throw Error('Expected a 1536 x 1239 local reference image');
  }
  const draw = createVideoRenderer(createCanvas, width, image);
  async function* frames() {
    // Hold the final layout for one additional second.
    for (let i = 0; i < fps * (duration / speed + 1); i++) {
      const frame = draw(Math.min(duration, i * speed / fps), speed);
      yield Buffer.from(frame.data());
    }
  }

  const ffmpeg = spawn('ffmpeg', [
    '-nostdin', '-loglevel', 'error', '-n', '-f', 'rawvideo', '-pix_fmt', 'rgba',
    '-s', width + 'x' + (width * 9 / 16), '-r', String(fps), '-i', 'pipe:0',
    '-vf', 'scale=out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264',
    '-preset', 'veryfast', '-crf', width === 960 ? '23' : '15', '-movflags', '+faststart', output
  ], { stdio: ['pipe', 'ignore', 'inherit'] });
  const result = new Promise((resolve, reject) => {
    ffmpeg.once('error', reject);
    ffmpeg.once('close', code => code === 0 ? resolve() : reject(Error('FFmpeg exit ' + code)));
  });
  await Promise.all([result, pipeline(frames(), ffmpeg.stdin)]);
  console.log('Wrote', output);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
