import { createSignal, type Accessor, createEffect } from 'solid-js'
import { useClipboard, useEventListener } from 'solidjs-use'
import IconRefresh from './icons/Refresh'
import type { ChatMessage } from '@/types'

interface Props {
  role: ChatMessage['role']
  message: Accessor<string> | string
  showRetry?: Accessor<boolean>
  onRetry?: () => void
}

let cachedMd: any

async function ensureMarkdown(copiedAccessor: Accessor<boolean>) {
  if (!cachedMd) {
    const [markdownItMod, katexMod, mdHighlightMod, hljsCoreMod, jsLang, tsLang, jsonLang, bashLang, xmlLang, cssLang, mdLang] = await Promise.all([
      import('markdown-it'),
      import('markdown-it-katex'),
      import('markdown-it-highlightjs'),
      import('highlight.js/lib/core'),
      import('highlight.js/lib/languages/javascript'),
      import('highlight.js/lib/languages/typescript'),
      import('highlight.js/lib/languages/json'),
      import('highlight.js/lib/languages/bash'),
      import('highlight.js/lib/languages/xml'),
      import('highlight.js/lib/languages/css'),
      import('highlight.js/lib/languages/markdown'),
      import('katex/dist/katex.min.css'),
      import('highlight.js/styles/atom-one-dark.css'),
    ]) as any

    const MarkdownIt = markdownItMod.default
    const mdKatex = katexMod.default
    const mdHighlight = mdHighlightMod.default

    const hljs = hljsCoreMod.default
    hljs.registerLanguage('javascript', jsLang.default)
    hljs.registerLanguage('typescript', tsLang.default)
    hljs.registerLanguage('json', jsonLang.default)
    hljs.registerLanguage('bash', bashLang.default)
    hljs.registerLanguage('xml', xmlLang.default)
    hljs.registerLanguage('css', cssLang.default)
    hljs.registerLanguage('markdown', mdLang.default)

    const md = MarkdownIt({
      linkify: true,
      breaks: true,
    }).use(mdKatex as any).use(mdHighlight as any, { hljs })

    const fence = md.renderer.rules.fence!
    md.renderer.rules.fence = (...args: any[]) => {
      const [tokens, idx] = args
      const token = tokens[idx]
      const rawCode = fence(...args)
      return `<div relative>
      <div data-code=${encodeURIComponent(token.content)} class="copy-btn gpt-copy-btn group">
          <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 32 32"><path fill="currentColor" d="M28 10v18H10V10h18m0-2H10a2 2 0 0 0-2 2v18a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2Z" /><path fill="currentColor" d="M4 18H2V4a2 2 0 0 1 2-2h14v2H4Z" /></svg>
            <div class="group-hover:op-100 gpt-copy-tips">
              ${copiedAccessor() ? 'Copied' : 'Copy'}
            </div>
      </div>
      ${rawCode}
      </div>`
    }

    cachedMd = md
  }

  return cachedMd
}

export default ({ role, message, showRetry, onRetry }: Props) => {
  const roleClass = {
    system: 'bg-gradient-to-r from-gray-300 via-gray-200 to-gray-300',
    user: 'bg-gradient-to-r from-purple-400 to-yellow-400',
    assistant: 'bg-gradient-to-r from-yellow-200 via-green-200 to-green-300',
  }
  const [source] = createSignal('')
  const { copy, copied } = useClipboard({ source, copiedDuring: 1000 })

  useEventListener('click', (e) => {
    const el = e.target as HTMLElement
    let code = null

    if (el.matches('div > div.copy-btn')) {
      code = decodeURIComponent(el.dataset.code!)
      copy(code)
    }
    if (el.matches('div > div.copy-btn > svg')) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-asserted-optional-chain
      code = decodeURIComponent(el.parentElement?.dataset.code!)
      copy(code)
    }
  })

  const [html, setHtml] = createSignal('')

  createEffect(() => {
    const content = typeof message === 'function' ? message() : message
    // Defer heavy markdown libraries until content needs rendering
    ensureMarkdown(copied).then((md) => {
      setHtml(md.render(content || ''))
    })
  })

  return (
    <div class="py-2 -mx-4 px-4 transition-colors md:hover:bg-slate/3">
      <div class="flex gap-3 rounded-lg" class:op-75={role === 'user'}>
        <div class={`shrink-0 w-7 h-7 mt-4 rounded-full op-80 ${roleClass[role]}`} />
        <div class="message prose break-words overflow-hidden" innerHTML={html()} />
      </div>
      {showRetry?.() && onRetry && (
        <div class="fie px-3 mb-2">
          <div onClick={onRetry} class="gpt-retry-btn">
            <IconRefresh />
            <span>Regenerate</span>
          </div>
        </div>
      )}
    </div>
  )
}
