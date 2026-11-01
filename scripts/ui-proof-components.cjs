const path = require('node:path')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

async function renderUiProof() {
  const { createServer } = await import('vite')
  const loader = await createServer({ root: path.resolve(__dirname, '..'), server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { Button } = await loader.ssrLoadModule('/src/components/ui/button.tsx')
    const { Input } = await loader.ssrLoadModule('/src/components/ui/input.tsx')
    const { Card } = await loader.ssrLoadModule('/src/components/base/card/card.tsx')
    const { SegmentedControl } = await loader.ssrLoadModule('/src/components/application/tabs/segmented-control.tsx')
    const { Toggle } = await loader.ssrLoadModule('/src/components/base/toggle/toggle.tsx')
    const e = React.createElement
    return renderToStaticMarkup(e('main', { 'data-ds-ui': '', style: { maxWidth: 960, padding: 24, margin: 'auto' } },
      e('h1', { style: { fontSize: 28, marginBottom: 16 } }, 'DevSched / Forest + Cream'),
      e(Card, { className: 'tw:flex tw:flex-col tw:gap-4' },
        e('h2', null, 'Shared controls'),
        e('p', null, 'Actual local components rendered against all compiled application styles.'),
        e('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 12 } },
          ...['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'].map(variant => e(Button, { key: variant, variant, 'data-contrast-control': variant }, variant))),
        e(Input, { placeholder: 'Search coursework', 'aria-label': 'Search coursework' }),
        e(Toggle, { label: 'Email notifications', checked: false, readOnly: true }),
        e(SegmentedControl, { options: [{ id: 'all', label: 'All tasks' }, { id: 'personal', label: 'Personal tasks' }], value: 'all', onChange: () => {} })),
      e(Card, { className: 'tw:flex tw:gap-3 tw:mt-4', 'data-proof': 'compatible-row' }, e('span', null, 'Notification icon'), e('span', null, 'Notification message'))))
  } finally { await loader.close() }
}
module.exports = { renderUiProof }
