// design/tokens.json (피그마에서 가져온 값) → src/styles/tokens.css
// 실행: npm run tokens  (npm run dev / build 때도 자동 실행돼요)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const t = JSON.parse(readFileSync(resolve(root, 'design/tokens.json'), 'utf8'))

const lines = []
lines.push('/* 자동 생성 파일 — 직접 고치지 말고 design/tokens.json 을 고친 뒤 npm run tokens */')
lines.push(':root {')
lines.push(`  --font-family: ${t.font.fallback};`)
lines.push(`  --letter-spacing: ${t.font.letterSpacing};`)
for (const [k, v] of Object.entries(t.color)) lines.push(`  --color-${k}: ${v};`)
for (const [k, v] of Object.entries(t.radius)) lines.push(`  --radius-${k}: ${v}px;`)
for (const [k, v] of Object.entries(t.space)) lines.push(`  --space-${k}: ${v}px;`)
for (const [k, v] of Object.entries(t.text)) {
  const key = k.toLowerCase()
  lines.push(`  --text-${key}-size: ${v.size}px;`)
  lines.push(`  --text-${key}-weight: ${v.weight};`)
  lines.push(`  --text-${key}-lh: ${v.lineHeight};`)
}
lines.push('}')
lines.push('')
for (const k of Object.keys(t.text)) {
  const key = k.toLowerCase()
  lines.push(`.t-${key} { font-size: var(--text-${key}-size); font-weight: var(--text-${key}-weight); line-height: var(--text-${key}-lh); letter-spacing: var(--letter-spacing); }`)
}
lines.push('')

writeFileSync(resolve(root, 'src/styles/tokens.css'), lines.join('\n'))
console.log(`tokens.css 생성: 색 ${Object.keys(t.color).length}개, 텍스트 스타일 ${Object.keys(t.text).length}개`)
