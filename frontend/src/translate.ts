import dictionary from './locale.json'
import { lang } from './market'
const lookup: Record<string, string[]> = dictionary
export function t(value: string) {
  const locale = lang()
  return locale === 'ru'
    ? value
    : (lookup[value]?.[locale === 'kk' ? 0 : 1] ?? value)
}
