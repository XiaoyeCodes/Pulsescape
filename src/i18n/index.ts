import { create } from 'zustand'
export type Lang = 'en' | 'zh'
const initial: Lang =
  typeof navigator !== 'undefined' &&
  navigator.language.toLowerCase().startsWith('zh')
    ? 'zh'
    : 'en'
export const useLanguage = create<{ lang: Lang }>(() => ({ lang: initial }))
export const tr = (en: string, zh: string) =>
  useLanguage.getState().lang === 'zh' ? zh : en
export function useText() {
  const lang = useLanguage((s) => s.lang)
  return (en: string, zh: string) => (lang === 'zh' ? zh : en)
}
export function toggleLanguage() {
  useLanguage.setState((s) => ({ lang: s.lang === 'en' ? 'zh' : 'en' }))
}
