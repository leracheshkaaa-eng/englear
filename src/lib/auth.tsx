import { createContext, useContext, useEffect, useState } from 'react'
import { setSpeechAccent, supabase } from './supabase'
import { claimAdmin, DEFAULT_SETTINGS, getProfile, getSettings, recordPlacement, saveSettings, type PlacementResult, type Profile, type Role, type Settings } from './api'
import { currentLanguage, setLanguage, setNativeLanguage } from '../i18n'
import { isLanguageCode } from '../i18n/languages'
import { CEFR_LEVELS, PLACEMENT_KEY, PLACEMENT_RESULT_KEY, firstSource } from './config'

type AuthState = {
  loading: boolean
  userId: string | null
  email: string | null
  profile: Profile | null
  role: Role | 'guest'
  settings: Settings
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: {
    email: string
    password: string
    nickname: string
    avatar: string
    interfaceLanguage: string
  }) => Promise<{ needsConfirmation: boolean }>
  signOut: () => Promise<void>
  /** true after the user opened a password-reset link: the app asks for a new password */
  recovering: boolean
  sendPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  refresh: () => Promise<void>
  updateSettings: (s: Partial<Settings>) => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [email, setEmail] = useState<string | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [recovering, setRecovering] = useState(false)

  async function loadFor(uid: string | null, mail: string | null) {
    setUserId(uid)
    setEmail(mail)
    if (uid) {
      // The profile is created by a DB trigger right after signup; on a brand-new
      // account the row can lag a beat, so retry once before giving up.
      let p = await getProfile(uid)
      if (!p) {
        await new Promise((r) => setTimeout(r, 500))
        p = await getProfile(uid)
      }
      // Admin self-heal: if this account's email matches the configured
      // ADMIN_EMAIL, the server promotes it to admin (safe, checked server-side).
      if (!p || p.role !== 'admin') {
        const promoted = await claimAdmin().catch(() => false)
        if (promoted) p = (await getProfile(uid)) ?? p
      }
      // A valid session must never be treated as a guest: fall back to a minimal
      // profile so the user stays authenticated even if the read is delayed.
      setProfile(
        p ?? { id: uid, full_name: mail?.split('@')[0] ?? '', role: 'student', avatar: 'cat', teacher_request: 'none' },
      )
      const s = await getSettings(uid)
      // A placement test taken as a guest: its level goes to the account at sign-in.
      try {
        const placed = localStorage.getItem(PLACEMENT_KEY)
        localStorage.removeItem(PLACEMENT_KEY)
        if (placed && (CEFR_LEVELS as readonly string[]).includes(placed) && placed !== s.english_level) {
          s.english_level = placed
          saveSettings(uid, { english_level: placed }).catch(() => {})
        }
      } catch {
        /* no storage */
      }
      // ...and the whole result goes to the team's placement results.
      try {
        const raw = localStorage.getItem(PLACEMENT_RESULT_KEY)
        localStorage.removeItem(PLACEMENT_RESULT_KEY)
        if (raw) recordPlacement('guest', JSON.parse(raw) as PlacementResult).catch(() => {})
      } catch {
        /* no storage or a broken value */
      }
      setNativeLanguage(s.native_language)
      setSpeechAccent(s.accent)
      setSettings(s)
      // A language chosen in the profile (sign-up or settings) wins over detection.
      if (isLanguageCode(s.interface_language) && s.interface_language !== currentLanguage()) {
        await setLanguage(s.interface_language)
      }
    } else {
      setProfile(null)
      setNativeLanguage(null)
      setSpeechAccent(null)
      setSettings(DEFAULT_SETTINGS)
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      await loadFor(data.session?.user.id ?? null, data.session?.user.email ?? null)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      loadFor(session?.user.id ?? null, session?.user.email ?? null)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const value: AuthState = {
    loading,
    userId,
    email,
    profile,
    role: profile?.role ?? 'guest',
    settings,
    async signIn(mail, password) {
      const { error } = await supabase.auth.signInWithPassword({ email: mail, password })
      if (error) throw error
    },
    async signUp({ email: mail, password, nickname, avatar, interfaceLanguage }) {
      const { data, error } = await supabase.auth.signUp({
        email: mail,
        password,
        // interface_language is stored in user_settings by the handle_new_user trigger
        options: { data: { full_name: nickname, avatar, interface_language: interfaceLanguage, source: firstSource() } },
      })
      if (error) throw error

      // Case A — "Confirm email" is OFF: signUp returns a live session immediately.
      if (data.session) {
        await loadFor(data.session.user.id, data.session.user.email ?? mail)
        return { needsConfirmation: false }
      }

      // Case B — no session was returned. This usually means email confirmation
      // is required. Try an immediate password sign-in; it succeeds only when
      // confirmation is actually off (e.g. session just wasn't echoed back).
      const { data: signedIn } = await supabase.auth
        .signInWithPassword({ email: mail, password })
        .catch(() => ({ data: { session: null } }) as any)
      if (signedIn?.session) {
        await loadFor(signedIn.session.user.id, signedIn.session.user.email ?? mail)
        return { needsConfirmation: false }
      }

      // Genuinely needs email confirmation — report it instead of pretending success.
      return { needsConfirmation: true }
    },
    async signOut() {
      await supabase.auth.signOut()
    },
    recovering,
    async sendPasswordReset(mail) {
      // the link brings the user back here; Supabase signs them in and fires PASSWORD_RECOVERY
      const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: location.origin + '/' })
      if (error) throw error
    },
    async updatePassword(password) {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      setRecovering(false)
    },
    async refresh() {
      if (userId) await loadFor(userId, email)
    },
    async updateSettings(s) {
      if (!userId) return
      const next = { ...settings, ...s }
      if ('native_language' in s) setNativeLanguage(next.native_language)
      if ('accent' in s) setSpeechAccent(next.accent)
      setSettings(next)
      await saveSettings(userId, s)
    },
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
