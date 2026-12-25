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
  'albaydar-about-poster.jpg',
  'workshop-coffee.jpg',
  'workshop-calligraphy.jpg',
  'workshop-photography.jpg',
])
  await copyFile(dir + name, out + name)
// The footer logo is white with real transparency. Blending a white background away
// left a dark box around it on iPhones.
{
  const { data, info } = await sharp(dir + 'albaydar-bilingual-wordmark.png')
    .flatten({ background: '#fff' })
    .trim()
    .greyscale()
    .negate()
    .normalise()
    .raw()
    .toBuffer({ resolveWithObject: true })
  await sharp({ create: { width: info.width, height: info.height, channels: 3, background: '#fff' } })
    .joinChannel(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .webp({ lossless: true })
    .toFile(out + 'albaydar-footer.webp')
}
for (const name of ['about-community', 'about-guidance', 'about-craft', 'H-01-Locaiton']) {
  for (const width of [720, 1600])
    await sharp(dir + name + '.jpg')
      .rotate()
      .resize(width)
      .webp({ quality: 82 })
      .toFile(out + name + width + '.webp')
}
// The light panorama shows first, then sharp versions replace it. Only the full
// photograph is compressed gently enough for writing on boards and signs.
for (const name of ['pano-main-hall', 'pano-al-hasad', 'pano-al-khabia', 'pano-al-ghars']) {
  await sharp(dir + name + '.jpg')
    .resize(2048)
    .jpeg({ quality: 80 })
    .toFile(out + name + '.jpg')
  for (const [width, quality] of [
    [4096, 88],
    [6000, 90],
    [8000, 95],
  ])
    await sharp(dir + name + '.jpg')
      .resize(width)
      .webp({ quality, smartSubsample: true })
      .toFile(out + name + '-' + width + '.webp')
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
