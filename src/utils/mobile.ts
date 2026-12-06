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

export async function initializeNativeAndroidUI(): Promise<void> {
  if (!isNativeAndroid()) return

  try {
    await StatusBar.setOverlaysWebView({ overlay: false })
    await StatusBar.setBackgroundColor({ color: '#0F172A' })
    await StatusBar.setStyle({ style: Style.Dark })
  } catch {
    // Non-fatal if status bar plugin is unavailable
  }

  try {
    await Keyboard.setResizeMode({ mode: KeyboardResize.Body })
    await Keyboard.setScroll({ isDisabled: false })
  } catch {
    // Non-fatal if keyboard plugin is unavailable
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
