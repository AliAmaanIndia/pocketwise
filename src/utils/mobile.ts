import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { Keyboard, KeyboardResize } from '@capacitor/keyboard'
import { SplashScreen } from '@capacitor/splash-screen'
import { StatusBar, Style } from '@capacitor/status-bar'

export const MOBILE_AUTH_SCHEME = 'com.pocketwise.app'
export const MOBILE_AUTH_HOST = 'auth'
export const MOBILE_AUTH_PATH = '/callback'
export const MOBILE_AUTH_CALLBACK_URL = `${MOBILE_AUTH_SCHEME}://${MOBILE_AUTH_HOST}${MOBILE_AUTH_PATH}`

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform()
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

/**
 * Uses the dedicated Android deep link when running inside the native APK,
 * while preserving exact web origin redirects on Vercel and localhost.
 */
export function getAuthRedirectUrl(
  webPath: '/login' | '/reset-password'
): string {
  if (isNativePlatform()) {
    return MOBILE_AUTH_CALLBACK_URL
  }
  return `${window.location.origin}${webPath}`
}

/**
 * Strictly validates that an incoming deep link matches PocketWise's dedicated
 * mobile auth callback URL before extracting any auth codes or parameters.
 */
export function isValidMobileAuthCallbackUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    const normalizedPath = parsed.pathname.replace(/\/+$/, '') || '/'
    return (
      parsed.protocol === `${MOBILE_AUTH_SCHEME}:` &&
      parsed.hostname.toLowerCase() === MOBILE_AUTH_HOST &&
      normalizedPath === MOBILE_AUTH_PATH
    )
  } catch {
    return false
  }
}

function scrollFocusedFieldIntoView(): void {
  const active = document.activeElement
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement
  ) {
    window.requestAnimationFrame(() => {
      active.scrollIntoView({ block: 'center', behavior: 'auto' })
    })
  }
}

export async function initializeNativeAndroidUI(): Promise<() => void> {
  if (!isNativeAndroid()) return () => {}

  document.documentElement.classList.add('android-native')

  try {
    await StatusBar.setOverlaysWebView({ overlay: false })
    await StatusBar.setBackgroundColor({ color: '#0F172A' })
    await StatusBar.setStyle({ style: Style.Dark })
  } catch {
    // Non-fatal if status bar plugin is unavailable
  }

  try {
    await Keyboard.setResizeMode({ mode: KeyboardResize.Native })
    await Keyboard.setScroll({ isDisabled: false })
  } catch {
    // Non-fatal if keyboard plugin is unavailable
  }

  const cleanups: Array<() => void> = []

  try {
    const showHandle = await Keyboard.addListener('keyboardWillShow', () => {
      document.documentElement.classList.add('keyboard-open')
    })
    cleanups.push(() => void showHandle.remove())

    const didShowHandle = await Keyboard.addListener('keyboardDidShow', () => {
      document.documentElement.classList.add('keyboard-open')
      scrollFocusedFieldIntoView()
    })
    cleanups.push(() => void didShowHandle.remove())

    const hideHandle = await Keyboard.addListener('keyboardWillHide', () => {
      document.documentElement.classList.remove('keyboard-open')
    })
    cleanups.push(() => void hideHandle.remove())

    const didHideHandle = await Keyboard.addListener('keyboardDidHide', () => {
      document.documentElement.classList.remove('keyboard-open')
    })
    cleanups.push(() => void didHideHandle.remove())
  } catch {
    // Non-fatal if keyboard listeners are unavailable
  }

  return () => {
    document.documentElement.classList.remove('keyboard-open')
    for (const fn of cleanups) {
      fn()
    }
  }
}

export async function hideNativeSplashScreen(): Promise<void> {
  if (!isNativePlatform()) return
  try {
    await SplashScreen.hide({ fadeOutDuration: 200 })
  } catch {
    // Ignore if already hidden
  }
}

export async function registerAndroidBackButton(
  onBack: () => boolean
): Promise<() => void> {
  if (!isNativeAndroid()) {
    return () => {}
  }

  const handle = await CapacitorApp.addListener('backButton', () => {
    const handled = onBack()
    if (!handled) {
      void CapacitorApp.minimizeApp().catch(() => {
        void CapacitorApp.exitApp()
      })
    }
  })

  return () => {
    void handle.remove()
  }
}
