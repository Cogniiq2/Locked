// Contact sheet: node design/qa/sheet.cjs out a b c d
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs')
;(async () => {
  const [out, ...names] = process.argv.slice(2)
  const dir = path.join(__dirname, 'renders')
  const html = `<body style="margin:0;background:#888;display:flex;gap:16px;padding:16px;align-items:flex-start">${names.map(n => `<img style="max-height:${process.env.H || 1700}px" src="data:image/png;base64,${fs.readFileSync(path.join(dir, n + '.png')).toString('base64')}">`).join('')}</body>`
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 400 } })
  await p.setContent(html); await p.waitForTimeout(300)
  const el = await p.$('body'); const box = await p.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight])
  await p.setViewportSize({ width: box[0], height: box[1] })
  await el.screenshot({ path: path.join(__dirname, 'sheets', out + '.png') }); await b.close()
})()
