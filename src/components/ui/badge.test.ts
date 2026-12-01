import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Badge, type BadgeVariant } from '@/components/ui/badge'

const render = (variant?: BadgeVariant) =>
  renderToStaticMarkup(Badge({ variant, children: 'Nhãn' }))

describe('Badge', () => {
  it('is neutral by default', () => {
    expect(render()).toContain('bg-surface-muted text-foreground')
  })

  it('keeps sold-out and adds attention with the same inverted colours (Gate 2 M6 decision 2)', () => {
    expect(render('sold-out')).toContain('bg-foreground text-background')
    expect(render('attention')).toContain('bg-foreground text-background')
    expect(render('attention')).not.toContain('bg-surface-muted')
  })
})
