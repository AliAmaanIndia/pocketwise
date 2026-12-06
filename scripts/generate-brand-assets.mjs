import fs from 'node:fs'
import sharp from 'sharp'

fs.mkdirSync('assets', { recursive: true })
fs.mkdirSync('public', { recursive: true })

const iconOnlySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="55%" stop-color="#152C4E" />
      <stop offset="100%" stop-color="#0F766E" />
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)" />
  <g transform="translate(248, 248) scale(22)" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
  </g>
</svg>`

const iconBgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="55%" stop-color="#152C4E" />
      <stop offset="100%" stop-color="#0F766E" />
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)" />
</svg>`

// Centered inside Android adaptive icon 66% safe zone
const iconFgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <g transform="translate(296, 296) scale(18)" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
  </g>
</svg>`

const splashSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <defs>
    <radialGradient id="glow" cx="50%" cy="46%" r="42%">
      <stop offset="0%" stop-color="#14B8A6" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#0F172A" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="badge" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#152C4E" />
      <stop offset="100%" stop-color="#0D9488" />
    </linearGradient>
  </defs>
  <rect width="2732" height="2732" fill="#0F172A" />
  <rect width="2732" height="2732" fill="url(#glow)" />
  <rect x="1146" y="1060" width="440" height="440" rx="108" fill="url(#badge)" stroke="#2DD4BF" stroke-opacity="0.35" stroke-width="6" />
  <g transform="translate(1234, 1148) scale(11)" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
  </g>
  <text x="1366" y="1628" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="112" letter-spacing="-2">
    <tspan fill="#FFFFFF">Pocket</tspan><tspan fill="#2DD4BF">Wise</tspan>
  </text>
  <text x="1366" y="1698" text-anchor="middle" font-family="sans-serif" font-weight="500" font-size="40" fill="#94A3B8">
    Student Money Companion
  </text>
</svg>`

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="100%" stop-color="#0F766E" />
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)" />
  <g transform="translate(14, 14) scale(1.5)" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
  </g>
</svg>`

fs.writeFileSync('public/favicon.svg', faviconSvg)
await sharp(Buffer.from(iconOnlySvg)).png().toFile('assets/icon-only.png')
await sharp(Buffer.from(iconBgSvg)).png().toFile('assets/icon-background.png')
await sharp(Buffer.from(iconFgSvg)).png().toFile('assets/icon-foreground.png')
await sharp(Buffer.from(splashSvg)).png().toFile('assets/splash.png')
await sharp(Buffer.from(splashSvg)).png().toFile('assets/splash-dark.png')
console.log('Generated PocketWise source icon & splash assets.')
