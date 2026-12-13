'use strict';
const path = require('node:path');
const { spawn } = require('node:child_process');
const { pipeline } = require('node:stream/promises');
const { createCanvas } = require('@napi-rs/canvas');
const { createVideoRenderer, duration } = require('./scene.js');

async function main() {
  const [file = 'four-layer.mp4', rate = '1'] = process.argv.slice(2);
  const speed = Number(rate);
  if (![1, 2].includes(speed) || !/\.mp4$/i.test(file)) {
    throw Error('Usage: node four-layer/export.cjs output.mp4 [1|2]');
  }
  const fps = 24;
  const frame = createVideoRenderer(createCanvas, speed);
  async function* frames() {
    for (let i = 0; i < duration * fps / speed; i++) {
      yield Buffer.from(frame(i * speed / fps).data());
    }
  }
  const audio = name => path.join(__dirname, name + '.mp3');
  // Keep narration at normal speed. The short edit has its own unattenuated bed.
  const tracks = speed === 1 ? [
    '-i', audio('music'), '-i', audio('narration'), '-filter_complex',
    '[2:a]pan=stereo|c0=c0|c1=c0[voice];[1:a][voice]amix=inputs=2:normalize=0[mix]',
    '-map', '0:v', '-map', '[mix]'
  ] : [
    '-i', audio('ambient'), '-map', '0:v', '-map', '1:a',
    '-af', 'afade=t=out:st=' + (duration / speed - 2) + ':d=2'
  ];
  const ffmpeg = spawn('ffmpeg', [
    '-nostdin', '-loglevel', 'error', '-n', '-f', 'rawvideo', '-pix_fmt', 'rgba',
    '-s', '1080x1920', '-r', String(fps), '-i', 'pipe:0', ...tracks,
    '-t', String(duration / speed), '-vf', 'scale=out_color_matrix=bt709,format=yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-threads', '5', '-preset', 'veryfast', '-crf', '16',
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', path.resolve(file)
  ], { stdio: ['pipe', 'ignore', 'inherit'] });
  const result = new Promise((resolve, reject) => {
    ffmpeg.once('error', reject);
    ffmpeg.once('close', code => code === 0 ? resolve() : reject(Error('FFmpeg exit ' + code)));
  });
  await Promise.all([result, pipeline(frames(), ffmpeg.stdin)]);
  console.log('Wrote', file);
}
main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
