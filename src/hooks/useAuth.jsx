import { createContext, useContext, useEffect, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { auth, googleProvider } from '../firebase.js'
import { ensureUserDoc, isSuperAdminEmail, watchUser } from '../services/users.js'
import { getLocalUser, makeLocalStudent, makeLocalTeacher, setLocalUser } from '../services/localDemo.js'

const AuthContext = createContext(null)

// users/{uid}를 실시간 구독한다 — 로컬 체험 모드에서는 localStorage 계정으로 즉시 로그인된다.
export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, role: null, userInfo: null, loading: true })

  useEffect(() => {
    const local = getLocalUser()
    if (local) {
      setState({
        user: local,
        role: local.role || 'student',
        userInfo: { name: local.displayName, studentNo: local.studentNo || '', role: local.role || 'student' },
        loading: false,
      })
      return
    }
    let unsubUser = null
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsubUser?.()
      unsubUser = null
      if (!user) return setState({ user: null, role: null, userInfo: null, loading: false })
      try {
        await ensureUserDoc(user)
      } catch (e) {
        console.error('사용자 문서 생성 실패', e)
      }
      unsubUser = watchUser(user.uid, (info) => {
        const verifiedAdmin = isSuperAdminEmail(user.email) && Boolean(user.emailVerified)
        const role = verifiedAdmin ? 'super_admin' : info?.role || 'student'
        setState({ user, role, userInfo: info, loading: false })
      })
    })
    return () => {
      unsubAuth()
      unsubUser?.()
    }
  }, [])

  const signInLocalTeacher = (name = '김선생') => {
    const u = makeLocalTeacher(name)
    setLocalUser(u)
    setState({ user: u, role: 'teacher', userInfo: { name: u.displayName, role: 'teacher' }, loading: false })
    return u
  }

  const signInLocalStudent = ({ studentNo, name, group = 0, code }) => {
    const u = makeLocalStudent({ studentNo, name, group, code })
    setLocalUser(u)
    setState({
      user: u,
      role: 'student',
      userInfo: { name: u.displayName, studentNo: u.studentNo, group: u.group, role: 'student' },
      loading: false,
    })
    return u
  }

  const signInWithGoogle = () => {
    setLocalUser(null)
    return signInWithPopup(auth, googleProvider)
  }
  const signIn = (email, password) => {
    setLocalUser(null)
    return signInWithEmailAndPassword(auth, email.trim(), password)
  }

  const signUp = async (email, password, name = '') => {
    const trimmedName = name.trim()
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
    if (trimmedName) {
      await updateProfile(cred.user, { displayName: trimmedName })
    }
    try {
      await ensureUserDoc(cred.user, trimmedName)
    } catch (e) {
      console.error('사용자 문서 갱신 실패', e)
    }
    sendEmailVerification(cred.user).catch(() => {})
    return cred
  }

  const resetPassword = (email) => sendPasswordResetEmail(auth, email.trim())

  const resendVerification = async () => {
    if (!auth.currentUser) return
    await sendEmailVerification(auth.currentUser)
  }

  const refreshUser = async () => {
    if (!auth.currentUser) return false
    await auth.currentUser.reload()
    await auth.currentUser.getIdToken(true)
    const refreshed = auth.currentUser
    await ensureUserDoc(refreshed)
    const verifiedAdmin = isSuperAdminEmail(refreshed.email) && Boolean(refreshed.emailVerified)
    setState((prev) => ({
      ...prev,
      user: refreshed,
      role: verifiedAdmin ? 'super_admin' : prev.userInfo?.role || 'student',
    }))
    return Boolean(refreshed.emailVerified)
  }

  const needsAdminVerification = Boolean(state.user && isSuperAdminEmail(state.user.email) && !state.user.emailVerified)

  const logout = () => {
    if (state.user?.isLocal) {
      setLocalUser(null)
      setState({ user: null, role: null, userInfo: null, loading: false })
      return Promise.resolve()
    }
    return signOut(auth)
  }

  const value = {
    ...state,
    isAdmin: state.role === 'super_admin',
    isTeacher: state.role === 'teacher' || state.role === 'super_admin',
    isLocal: Boolean(state.user?.isLocal),
    needsAdminVerification,
    signInLocalTeacher,
    signInLocalStudent,
    signInWithGoogle,
    signIn,
    signUp,
    resetPassword,
    resendVerification,
    refreshUser,
    logout,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
