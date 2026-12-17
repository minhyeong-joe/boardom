import { createContext } from 'react'
import type { Language } from './translations'

export const LanguageContext = createContext<Language>('en')
