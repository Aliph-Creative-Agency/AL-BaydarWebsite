import sharp from 'sharp'
import { mkdir, copyFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
const dir = 'originals/',
  out = 'public/media/'
await mkdir(out, { recursive: true })
await copyFile('originals/logo.png', out + 'baydar-square.png')
for (const name of [
  'albaydar-spaces-backdrop.webp',
  'albaydar-wordmark-clean.png',
  'albaydar-multilingual-wordmark.png',
  'albaydar-about-poster.jpg',
  'workshop-coffee.jpg',
  'workshop-calligraphy.jpg',
  'workshop-photography.jpg',
  'pano-main-hall.jpg',
  'pano-al-khabia.jpg',
  'pano-al-hasad.jpg',
  'pano-al-ghars.jpg',
])
  await copyFile(dir + name, out + name)
for (const name of ['about-community', 'about-guidance', 'about-craft', 'H-01-Locaiton']) {
  for (const width of [720, 1600])
    await sharp(dir + name + '.jpg')
      .rotate()
      .resize(width)
      .webp({ quality: 82 })
      .toFile(out + name + width + '.webp')
}
const ffmpeg =
  process.env.FFMPEG ||
  (process.platform === 'win32' ? 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe' : 'ffmpeg')
for (const ext of ['mp4', 'webm']) {
  const codec =
    ext === 'mp4'
      ? ['-vcodec', 'libx264', '-crf', '24', '-movflags', '+faststart', '-acodec', 'aac']
      : [
          '-vcodec',
          'libvpx-vp9',
          '-crf',
          '32',
          '-b:v',
          '0',
          '-row-mt',
          '1',
          '-speed',
          '4',
          '-acodec',
          'libopus',
        ]
  execFileSync(
    ffmpeg,
    [
      '-loglevel',
      'error',
      '-y',
      '-i',
      dir + 'albaydar-about.mp4',
      '-map_metadata',
      '-1',
      '-vf',
      'scale=720:1280',
      '-threads',
      '4',
      ...codec,
      '-b:a',
      '96k',
      out + 'story.' + ext,
    ],
    { stdio: 'inherit' },
  )
}
