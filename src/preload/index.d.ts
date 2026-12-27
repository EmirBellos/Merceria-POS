import type { PosApi } from './index'

declare global {
  interface Window {
    readonly posApi: PosApi
  }
}

export {}
