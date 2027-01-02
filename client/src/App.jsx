import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import axios from 'axios'
import Magnet from '@/components/ReactBits/Magnet.jsx'
import {
  PROMETRIC_EXAM_DURATION_SECONDS,
  PROMETRIC_EXAM_NAME,
  PROMETRIC_EXAM_QUESTION_COUNT,
  getPrometricExamAvailability,
} from './prometricExam.js'
import { DashikiDivider, DashikiMotif } from './components/DashikiDecorations.jsx'
import { AnswerBadge, AccuracyTargetMascot, CategoryMascot } from './components/nursing-assets/CategoryMascots.tsx'
import { CelebrationFX, FlameStreak } from './components/nursing-assets/CelebrationFX.tsx'
import { NurseAvatar } from './components/nursing-assets/NurseAvatars.tsx'
import { NursingEquipmentIcon } from './components/nursing-assets/NursingEquipmentIcons.tsx'
import { NurseNiaMascot } from './components/nursing-assets/NurseNiaMascot.tsx'
import { LeadershipStar, MilestoneMascot, MochiCat, PipParrot, PulsePuppy } from './components/nursing-assets/StudyPets.tsx'
import { getEcosystemRoute } from './ecosystem.js'
import './App.css'
import './Ecosystem.css'

const RecruitmentWorkspace = lazy(() => import('./RecruitmentWorkspace.jsx'))
const StoresWorkspace = lazy(() => import('./StoresWorkspace.jsx'))

const API_BASE = import.meta.env.VITE_API_BASE || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api')
const api = axios.create({ baseURL: API_BASE, withCredentials: true })
const staggerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.075, delayChildren: 0.035 } },
}
const revealVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } },
}
const EMPTY_PRACTICE_USAGE = {
  limit: 20,
  answeredCount: 0,
  correctCount: 0,
  remaining: 20,
  reached: false,
  allowed: true,
  responses: [],
}

const defaultForm = {
  title: '',
  question: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  explanation: '',
  examinationCategory: 'prometric',
  category: null,
  studyTopic: '',
}

const learningCategories = [
  {
    id: 'fundamentals',
    title: 'Nursing Fundamentals',
    description: 'Core nursing skills and essential practice',
    aliases: ['nursing fundamentals', 'fundamentals of nursing', 'fundamentals'],
  },
  {
    id: 'adult',
    title: 'Adult Nursing',
    description: 'Adult health and medical-surgical care',
    aliases: ['adult nursing', 'adult health', 'medical surgical', 'med surg'],
  },
  {
    id: 'maternal-child',
    title: 'Maternal-Child Nursing',
    description: 'Maternal, newborn, and pediatric care',
    aliases: ['maternal child', 'maternal and child', 'maternity', 'obstetric', 'pediatric', 'paediatric'],
  },
  {
    id: 'leadership',
    title: 'Nursing Management and Leadership',
    description: 'Leadership, coordination, and safe care delivery',
    aliases: ['nursing management', 'nursing leadership', 'management and leadership'],
  },
]

function getCategoryId(material) {
  const label = String(material || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

  return learningCategories.find((category) =>
    category.aliases.some((alias) =>
      alias === 'fundamentals' ? label === alias : label.includes(alias),
    ),
  )?.id || null
}

function getPersonalName(user) {
  const displayName = String(user?.displayName || '').trim()
  return /^(administrator|admin)$/i.test(displayName) ? '' : displayName
}

function formatMoney(amountMinor, currency) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amountMinor || 0) / 100)
}

function getPaymentReturnError() {
  if (typeof window === 'undefined') return ''
  const callbackUrl = new URL(window.location.href)
  if (callbackUrl.searchParams.get('payment') !== 'return') return ''
  if (callbackUrl.searchParams.get('reference') || callbackUrl.searchParams.get('trxref')) return ''
  return 'Paystack returned without a transaction reference. Check Payment history before retrying.'
}

function Icon({ name, size = 22 }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /><path d="m16 8 5-5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" /><path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H20M8 7h8M8 10h6" /></>,
    chart: <><path d="M4 19V9m5 10V5m5 14v-7m5 7V3" /><path d="M2 19h20" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z" /></>,
    flame: <><path d="M12 22c4.4 0 7-3.1 7-7.1 0-3.4-2.1-5.8-4.3-8.1.1 2.2-1 3.2-2 3.8C12.8 7.3 11 4.7 8.2 2 8.5 6.2 5 9.1 5 14.5 5 18.8 7.7 22 12 22Z" /><path d="M12 22c-2 0-3.2-1.4-3.2-3.3 0-1.4.8-2.7 2-3.8.2 1.2.8 1.7 1.3 2.1.4-1.3 1.1-2.1 2-2.9.4 1.1 1.2 2.2 1.2 4.2 0 2.2-1.3 3.7-3.3 3.7Z" /></>,
    check: <><path d="m5 12 4 4L19 6" /><circle cx="12" cy="12" r="9" /></>,
    heart: <><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.8 4.8 0 0 1 8.8-2.6 4.8 4.8 0 0 1 8.8 2.6Z" /><path d="M3 12h5l2-4 3.5 8 2-4H21" /></>,
    stethoscope: <><path d="M6 4v5a4 4 0 0 0 8 0V4M4 4h4m4 0h4" /><path d="M10 13v2a6 6 0 0 0 12 0v-2" /><circle cx="20" cy="11" r="2" /><path d="M17 20v1" /></>,
    baby: <><circle cx="12" cy="12" r="9" /><path d="M8.5 10h.01M15.5 10h.01M9 15c1.7 1.7 4.3 1.7 6 0M9 3.8c.4 1.3 1.4 2 3 2s2.6-.7 3-2" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1zM16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 5v1h-3" /></>,
    star: <><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    sparkle: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2zM19 14l1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1z" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
  }

  return (
    <svg
      className="icon-svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name] || paths.sparkle}
    </svg>
  )
}

function AnimatedNumber({ value }) {
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) {
      const frameId = window.requestAnimationFrame(() => setDisplayValue(value))
      return () => window.cancelAnimationFrame(frameId)
    }

    const startedAt = performance.now()
    const duration = 850
    let frameId = 0
    const animate = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - ((1 - progress) ** 3)
      setDisplayValue(Math.round(value * eased))
      if (progress < 1) frameId = window.requestAnimationFrame(animate)
    }

    frameId = window.requestAnimationFrame(animate)
    return () => window.cancelAnimationFrame(frameId)
  }, [value])

  return <>{displayValue}</>
}

function App() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [dataReady, setDataReady] = useState(false)
  const [pathname, setPathname] = useState(() => window.location.pathname)
  const pathnameRef = useRef(pathname)
  const [resetToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') || '')
  const [divisionAccess, setDivisionAccess] = useState({ division: null, status: 'idle' })
  const route = getEcosystemRoute(pathname)
  const authMode = route.path === '/register' ? 'register'
    : route.path === '/forgot-password' ? 'forgot'
      : route.path === '/reset-password' ? 'reset' : 'login'
  const navigate = useCallback((path, options = {}) => {
    const search = options.preserveSearch ? window.location.search : ''
    window.history[options.replace ? 'replaceState' : 'pushState'](null, '', `${path}${search}`)
    if (pathnameRef.current !== path) setDivisionAccess({ division: null, status: 'idle' })
    pathnameRef.current = path
    setPathname(path)
    window.scrollTo(0, 0)
  }, [])
  const [authForm, setAuthForm] = useState({ displayName: '', email: '', password: '' })
  const [materials, setMaterials] = useState([])
  const [questions, setQuestions] = useState([])
  const [examinationCatalog, setExaminationCatalog] = useState([])
  const [selectedExamination, setSelectedExamination] = useState(null)
  const [selectedPathway, setSelectedPathway] = useState(null)
  const [attempts, setAttempts] = useState([])
  const [practiceUsage, setPracticeUsage] = useState(EMPTY_PRACTICE_USAGE)
  const [practiceAnswerPending, setPracticeAnswerPending] = useState(false)
  const [paymentHistory, setPaymentHistory] = useState([])
  const [examPackages, setExamPackages] = useState([])
  const [creditWallet, setCreditWallet] = useState({ balance: 0, ledger: [] })
  const [adminPayments, setAdminPayments] = useState({
    payments: [],
    totalsByCurrency: [],
    creditBalances: [],
    creditDeductions: [],
  })
  const [paymentsEnabled, setPaymentsEnabled] = useState(false)
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [adminQuestionSearch, setAdminQuestionSearch] = useState('')
  const [adminPaymentFilters, setAdminPaymentFilters] = useState({ startDate: '', endDate: '', status: '' })
  const [adminPaymentLoading, setAdminPaymentLoading] = useState(false)
  const [adminStats, setAdminStats] = useState(null)
  const [selectedMaterial, setSelectedMaterial] = useState('all')
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [selectedAttemptId, setSelectedAttemptId] = useState(null)
  const [viewMode, setViewMode] = useState('dashboard')
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0)
  const [selectedOptions, setSelectedOptions] = useState({})
  const [practiceAnsweredOn, setPracticeAnsweredOn] = useState({})
  const [practiceStudyDates, setPracticeStudyDates] = useState([])
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [dailyGoal, setDailyGoal] = useState(10)
  const [today, setToday] = useState(() => new Date().toDateString())
  const [exam, setExam] = useState(null)
  const [attemptSaveStatus, setAttemptSaveStatus] = useState('idle')
  const [examAnswers, setExamAnswers] = useState({})
  const [examReviewFlags, setExamReviewFlags] = useState({})
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [celebrationTrigger, setCelebrationTrigger] = useState(0)
  const [niaWaveTrigger, setNiaWaveTrigger] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [aiAvailable, setAiAvailable] = useState(false)
  const [uploadTitle, setUploadTitle] = useState('')
  const [statusMessage, setStatusMessage] = useState(getPaymentReturnError)
  const [statusTone, setStatusTone] = useState(() => getPaymentReturnError() ? 'error' : 'info')
  const [manualForm, setManualForm] = useState(defaultForm)
  const [editingQuestionId, setEditingQuestionId] = useState(null)
  const [materialEdits, setMaterialEdits] = useState({})
  const completingAttemptIds = useRef(new Set())
  const examSaveQueue = useRef(Promise.resolve())
  const finishExamRef = useRef(null)
  const processedPaystackReference = useRef(null)
  const questionFormRef = useRef(null)
  const practiceAnswerInFlight = useRef(false)
  const previousGoalProgress = useRef({ day: today, count: null })
  const triggerCelebration = useCallback(() => setCelebrationTrigger((current) => current + 1), [])

  useEffect(() => {
    const now = new Date()
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
    const dayTimer = window.setTimeout(() => setToday(new Date().toDateString()), nextMidnight - now.getTime())
    return () => window.clearTimeout(dayTimer)
  }, [today])

  const loadData = useCallback(async () => {
    const requests = [
      api.get('/materials'),
      api.get('/examination-catalog'),
      api.get('/questions', { params: { examinationCategory: 'prometric' } }),
      api.get('/questions', { params: { examinationCategory: 'nclex' } }),
      api.get('/questions', { params: { examinationCategory: 'usmle' } }),
      api.get('/questions', { params: { examinationCategory: 'plab' } }),
      api.get('/questions', { params: { examinationCategory: 'ielts' } }),
      api.get('/questions', { params: { examinationCategory: 'gre' } }),
      api.get('/health'),
      api.get('/attempts'),
      api.get('/payments'),
      api.get('/payments/packages'),
      api.get('/exam-credits'),
      api.get('/exam-sessions/active'),
      api.get('/practice/usage'),
    ]
    if (user?.role === 'admin') requests.push(api.get('/admin/stats'))
    if (user?.role === 'admin') requests.push(api.get('/admin/payments'))
    const [
      materialsRes,
      catalogRes,
      questionsRes,
      nclexQuestionsRes,
      usmleQuestionsRes,
      plabQuestionsRes,
      ieltsQuestionsRes,
      greQuestionsRes,
      healthRes,
      attemptsRes,
      paymentsRes,
      examPackagesRes,
      creditWalletRes,
      activeExamRes,
      practiceUsageRes,
      statsRes,
      adminPaymentsRes,
    ] = await Promise.all(requests)
    return {
      materials: materialsRes.data || [],
      examinationCatalog: catalogRes.data || [],
      questions: [
        ...(questionsRes.data || []),
        ...(nclexQuestionsRes.data || []),
        ...(usmleQuestionsRes.data || []),
        ...(plabQuestionsRes.data || []),
        ...(ieltsQuestionsRes.data || []),
        ...(greQuestionsRes.data || []),
      ],
      aiAvailable: Boolean(healthRes.data.aiQuestionGeneration),
      paymentsEnabled: Boolean(healthRes.data.paymentsEnabled),
      attempts: attemptsRes.data || [],
      paymentHistory: paymentsRes.data || [],
      examPackages: examPackagesRes.data || [],
      creditWallet: creditWalletRes.data || { balance: 0, ledger: [] },
      activeExam: activeExamRes.data.exam,
      practiceUsage: practiceUsageRes.data,
      adminStats: statsRes?.data || null,
      adminPayments: adminPaymentsRes?.data || {
        payments: [],
        totalsByCurrency: [],
        creditBalances: [],
        creditDeductions: [],
      },
    }
  }, [user])

  const updateData = useCallback(({
    materials: nextMaterials,
    examinationCatalog: nextExaminationCatalog,
    questions: nextQuestions,
    aiAvailable: nextAiAvailable,
    paymentsEnabled: nextPaymentsEnabled,
    attempts: nextAttempts,
    paymentHistory: nextPaymentHistory,
    examPackages: nextExamPackages,
    creditWallet: nextCreditWallet,
    activeExam,
    practiceUsage: nextPracticeUsage,
    adminStats: nextStats,
    adminPayments: nextAdminPayments,
  }) => {
    setMaterials(nextMaterials)
    setExaminationCatalog(nextExaminationCatalog)
    setQuestions(nextQuestions)
    setAiAvailable(nextAiAvailable)
    setPaymentsEnabled(nextPaymentsEnabled)
    setAttempts(nextAttempts)
    setPaymentHistory(nextPaymentHistory)
    setExamPackages(nextExamPackages)
    setCreditWallet(nextCreditWallet)
    setPracticeUsage(nextPracticeUsage)
    setSelectedOptions(Object.fromEntries(
      (nextPracticeUsage.responses || []).map(({ questionId, selectedIndex }) => [questionId, selectedIndex]),
    ))
    const practiceAnsweredOn = Object.fromEntries(
      (nextPracticeUsage.responses || []).map(({ questionId, answeredAt }) => [
        questionId,
        new Date(answeredAt).toDateString(),
      ]),
    )
    setPracticeAnsweredOn(practiceAnsweredOn)
    setPracticeStudyDates([...new Set(Object.values(practiceAnsweredOn))])
    setAdminPayments(nextAdminPayments)
    setAdminStats(nextStats)
    if (activeExam) {
      setExam(activeExam)
      setExamAnswers(activeExam.answers || {})
      setExamReviewFlags(Object.fromEntries((activeExam.flaggedQuestionIds || []).map((id) => [id, true])))
      setViewMode('exam')
      setActiveQuestionIndex(0)
    }
    setDataReady(true)
  }, [])

  const fetchData = useCallback(async () => {
    try {
      updateData(await loadData())
    } catch (error) {
      console.error('Failed to fetch data:', error)
      setStatusMessage('Unable to load exam data. Please ensure the backend server is running.')
      setStatusTone('error')
    }
  }, [loadData, updateData])

  useEffect(() => {
    let active = true
    api.get('/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.user)
      })
      .catch((error) => {
        if (!active) return
        console.error('Failed to check sign-in status:', error)
        setStatusMessage('Unable to connect to the API server. Start the backend and retry.')
        setStatusTone('error')
      })
      .finally(() => {
        if (active) setAuthLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const onPopState = () => {
      if (pathnameRef.current === window.location.pathname) return
      setDivisionAccess({ division: null, status: 'idle' })
      pathnameRef.current = window.location.pathname
      setPathname(window.location.pathname)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (window.location.pathname === '/reset-password' && window.location.hash) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`)
    }
  }, [])

  // Keep the address bar synchronized when the server resolves the session.
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    if (authLoading) return
    const isPaymentReturn = new URLSearchParams(window.location.search).get('payment') === 'return'
    if (!user && !['/login', '/register', '/forgot-password', '/reset-password'].includes(route.path)) {
      navigate('/login', { replace: true, preserveSearch: isPaymentReturn })
    } else if (user && isPaymentReturn && route.path !== '/education/dashboard') {
      navigate('/education/dashboard', { replace: true, preserveSearch: true })
    } else if (user && ['/', '/login', '/register', '/forgot-password', '/divisions'].includes(route.path)) {
      navigate('/education/dashboard', { replace: true })
    }
  }, [authLoading, navigate, route.path, user])
  /* oxlint-enable react/set-state-in-effect */

  useEffect(() => {
    if (!user || !route.division) return undefined
    let active = true
    api.get(`/platform/divisions/${route.division}/access`)
      .then(() => { if (active) setDivisionAccess({ division: route.division, status: 'allowed' }) })
      .catch((error) => {
        if (active) setDivisionAccess({
          division: route.division,
          status: error.response?.status === 403 ? 'denied' : 'error',
        })
      })
    return () => { active = false }
  }, [route.division, user])

  useEffect(() => {
    if (!user || route.division !== 'education' ||
        divisionAccess.division !== 'education' || divisionAccess.status !== 'allowed') return undefined
    let active = true
    loadData()
      .then((data) => {
        if (active) updateData(data)
      })
      .catch((error) => {
        if (!active) return
        console.error('Failed to fetch data:', error)
        setStatusMessage('Unable to load exam data. Please retry.')
        setStatusTone('error')
        setDataReady(true)
      })
    return () => {
      active = false
    }
  }, [divisionAccess, loadData, route.division, updateData, user])

  useEffect(() => {
    if (!user) return undefined
    const callbackUrl = new URL(window.location.href)
    if (callbackUrl.searchParams.get('payment') !== 'return') return undefined

    const reference = callbackUrl.searchParams.get('reference') || callbackUrl.searchParams.get('trxref')
    callbackUrl.searchParams.delete('payment')
    callbackUrl.searchParams.delete('reference')
    callbackUrl.searchParams.delete('trxref')
    callbackUrl.searchParams.delete('status')
    window.history.replaceState(
      window.history.state,
      '',
      `${callbackUrl.pathname}${callbackUrl.search}${callbackUrl.hash}`,
    )
    if (!reference) {
      return undefined
    }
    if (processedPaystackReference.current === reference) return undefined

    processedPaystackReference.current = reference
    setViewMode('exam')
    setPaymentLoading(true)
    api.post('/payments/verify', { reference })
      .then(async ({ data }) => {
        await fetchData()
        setViewMode('exam')
        setStatusMessage(`Payment confirmed. ${data.payment.credits} examination credit${data.payment.credits === 1 ? '' : 's'} added to your wallet.`)
        setStatusTone('success')
      })
      .catch((error) => {
        processedPaystackReference.current = null
        setStatusMessage(error.response?.data?.message || 'Payment verification failed. You have not been granted exam access.')
        setStatusTone('error')
      })
      .finally(() => setPaymentLoading(false))
    return undefined
  }, [fetchData, user])

  const handleAuthSubmit = async (event) => {
    event.preventDefault()
    try {
      if (authMode === 'forgot') {
        const { data } = await api.post('/auth/forgot-password', { email: authForm.email })
        setStatusMessage(data.message)
        setStatusTone('success')
        return
      }
      if (authMode === 'reset') {
        const { data } = await api.post('/auth/reset-password', { token: resetToken, password: authForm.password })
        clearSessionData()
        setAuthForm({ displayName: '', email: '', password: '' })
        setStatusMessage(data.message)
        setStatusTone('success')
        navigate('/login', { replace: true })
        return
      }
      const endpoint = authMode === 'register' ? '/auth/register' : '/auth/login'
      const { data } = await api.post(endpoint, authForm)
      setUser(data.user)
      setAuthForm({ displayName: '', email: '', password: '' })
      setStatusMessage('')
      navigate('/education/dashboard', { replace: true, preserveSearch: true })
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'The request failed. Check the API server and try again.')
      setStatusTone('error')
    }
  }

  const clearSessionData = () => {
    setUser(null)
    setAttempts([])
    setMaterials([])
    setQuestions([])
    setExaminationCatalog([])
    setSelectedExamination(null)
    setSelectedPathway(null)
    setAdminStats(null)
    setPaymentHistory([])
    setExamPackages([])
    setCreditWallet({ balance: 0, ledger: [] })
    setAdminPayments({ payments: [], totalsByCurrency: [] })
    setAiAvailable(false)
    setPaymentsEnabled(false)
    setDataReady(false)
    setViewMode('dashboard')
    setDivisionAccess({ division: null, status: 'idle' })
    setSelectedCategory(null)
    setSelectedMaterial('all')
    setSelectedOptions({})
    setPracticeUsage(EMPTY_PRACTICE_USAGE)
    setPracticeAnsweredOn({})
    setPracticeStudyDates([])
    setExam(null)
    setExamAnswers({})
    setExamReviewFlags({})
    setAttemptSaveStatus('idle')
    setSelectedAttemptId(null)
    processedPaystackReference.current = null
  }

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout')
      clearSessionData()
      setStatusMessage('')
      navigate('/login', { replace: true })
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'Could not sign out.')
      setStatusTone('error')
    }
  }

  const handleMaterialRename = async (material) => {
    const title = String(materialEdits[material.id] ?? material.title).trim()
    try {
      await api.put(`/materials/${material.id}`, { title })
      setMaterialEdits((previous) => ({ ...previous, [material.id]: title }))
      if (selectedMaterial === material.title) setSelectedMaterial(title)
      await fetchData()
      setStatusMessage('Study material title updated.')
      setStatusTone('success')
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'Could not update the material.')
      setStatusTone('error')
    }
  }

  const handleMaterialDelete = async (material) => {
    if (!window.confirm(`Permanently delete "${material.title}", its uploaded PDF, and its questions?`)) return
    try {
      await api.delete(`/materials/${material.id}`)
      setSelectedMaterial('all')
      setActiveQuestionIndex(0)
      await fetchData()
      setStatusMessage('Study material and its questions deleted.')
      setStatusTone('success')
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'Could not delete the material.')
      setStatusTone('error')
    }
  }

  const handleQuestionDelete = async (question) => {
    if (!window.confirm('Delete this question from the question bank?')) return
    try {
      await api.delete(`/questions/${question.id}`)
      await fetchData()
      if (editingQuestionId === question.id) {
        setEditingQuestionId(null)
        setManualForm(defaultForm)
      }
      setStatusMessage('Question deleted.')
      setStatusTone('success')
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'Could not delete the question.')
      setStatusTone('error')
    }
  }

  const handleQuestionEdit = (question) => {
    setManualForm({
      title: '',
      material: question.material,
      question: question.question,
      options: [...question.options],
      correctIndex: question.correctIndex,
      explanation: question.explanation,
      examinationCategory: question.examinationCategory || 'prometric',
      category: question.category,
      studyTopic: question.studyTopic || '',
    })
    setEditingQuestionId(question.id)
    setViewMode('practice')
    setActiveQuestionIndex(0)
    setStatusMessage('Edit the question details in the form below, then choose Update question.')
    setStatusTone('info')
  }

  useEffect(() => {
    if (editingQuestionId && viewMode === 'practice') {
      questionFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [editingQuestionId, viewMode])

  const filteredQuestions = useMemo(() => {
    const prometricQuestions = questions.filter(
      (question) => (question.examinationCategory || 'prometric') === 'prometric',
    );
    if (selectedCategory) {
      return prometricQuestions.filter((question) => getCategoryId(question.category || question.material) === selectedCategory)
    }
    if (selectedMaterial === 'all') return prometricQuestions
    return prometricQuestions.filter((question) => question.material === selectedMaterial)
  }, [questions, selectedCategory, selectedMaterial])
  const filteredAdminQuestions = useMemo(() => {
    const searchTerm = adminQuestionSearch.trim().toLowerCase()
    if (!searchTerm) return questions

    return questions.filter((question) => {
      const searchableValues = [
        question.question,
        ...(Array.isArray(question.options) ? question.options : []),
        question.category,
        question.studyTopic,
        question.material,
        question.aiGenerated ? 'AI draft' : 'Manual',
      ]
      return searchableValues.some((value) => String(value || '').toLowerCase().includes(searchTerm))
    })
  }, [questions, adminQuestionSearch])
  const prometricExamAvailability = useMemo(
    () => getPrometricExamAvailability(
      questions.filter((question) => (question.examinationCategory || 'prometric') === 'prometric'),
      getCategoryId,
    ),
    [questions],
  )
  const prometricExamShortages = prometricExamAvailability.filter(
    (category) => category.available < category.questionCount,
  )
  const canStartPrometricExam = prometricExamShortages.length === 0
  const nclexQuestionCount = questions.filter(
    (question) => question.examinationCategory === 'nclex',
  ).length

  const selectedAttempt = attempts.find((attempt) => attempt.id === selectedAttemptId)
  const examQuestions = exam?.questions || []
  const currentQuestion = (viewMode === 'exam'
    ? examQuestions
    : viewMode === 'practice' ? filteredQuestions : [])[activeQuestionIndex] || null
  const examCompleted = Boolean(exam?.completedAt)
  const examEndsAt = exam?.endsAt
  const examIsCompleted = Boolean(exam?.completedAt)

  useEffect(() => {
    if (!examEndsAt || examIsCompleted) return undefined

    const updateCountdown = () => {
      const remaining = Math.max(0, Math.ceil((examEndsAt - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (remaining === 0) {
        finishExamRef.current?.()
      }
    }

    updateCountdown()
    const timer = window.setInterval(updateCountdown, 1000)
    return () => window.clearInterval(timer)
  }, [examEndsAt, examIsCompleted])

  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    const formData = new FormData()
    formData.append('pdf', file)
    if (uploadTitle) formData.append('title', uploadTitle)

    setUploading(true)
    setStatusMessage('Uploading PDF and generating exam questions...')
    setStatusTone('info')

    try {
      const response = await api.post('/materials/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      setStatusMessage(
        response.data.generationError ||
          `Uploaded ${response.data.material.title}; generated ${response.data.questionCount} AI question drafts across ${response.data.batchesProcessed} PDF batches for review.${response.data.visualFormattingAnalyzed ? ' Bold, underline, and highlight cues were checked from the PDF pages.' : ''}${response.data.rejectedQuestionCount ? ` Skipped ${response.data.rejectedQuestionCount} questions that did not match the extracted source text or format.` : ''}`,
      )
      setStatusTone(response.data.generationError ? 'warning' : 'success')
      setUploadTitle('')
      event.target.value = ''
      await fetchData()
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'Upload failed.')
      setStatusTone('error')
    } finally {
      setUploading(false)
    }
  }

  const handleGenerateQuestions = async () => {
    const material = materials.find((item) => item.title === selectedMaterial)
    if (!material) return

    setGenerating(true)
    setStatusMessage(`Generating AI question batches from the full PDF: ${material.title}...`)
    setStatusTone('info')
    try {
      const response = await api.post(`/materials/${material.id}/generate`)
      await fetchData()
      setStatusMessage(
        `${response.data.message} (${response.data.questionCount} questions)${response.data.visualFormattingAnalyzed ? ' Bold, underline, and highlight cues were checked from the PDF pages.' : ''}`,
      )
      setStatusTone('success')
    } catch (error) {
      await fetchData()
      setStatusMessage(error.response?.data?.message || 'AI question generation failed.')
      setStatusTone(error.response?.data?.questionCount ? 'warning' : 'error')
    } finally {
      setGenerating(false)
    }
  }

  const handleOptionSelect = async (questionId, optionIndex) => {
    if (practiceAnswerInFlight.current) return
    if (
      user?.role !== 'admin' &&
      selectedOptions[questionId] === undefined &&
      practiceUsage.remaining <= 0
    ) {
      setStatusMessage('You have used all 20 free practice questions. Choose an examination credit package to continue.')
      setStatusTone('warning')
      handleViewModeChange('exam')
      return
    }

    practiceAnswerInFlight.current = true
    setPracticeAnswerPending(true)
    try {
      const { data } = await api.post('/practice/responses', {
        questionId,
        selectedIndex: optionIndex,
      })
      const response = data.response
      setSelectedOptions((previous) => ({ ...previous, [questionId]: optionIndex }))
      setPracticeUsage((previous) => ({
        ...previous,
        limit: data.limit,
        answeredCount: data.answeredCount,
        correctCount: data.correctCount,
        remaining: data.remaining,
        reached: data.reached,
        allowed: data.allowed,
        responses: [
          ...previous.responses.filter((item) => item.questionId !== questionId),
          response,
        ],
      }))
      setPracticeAnsweredOn((previous) => ({ ...previous, [questionId]: today }))
      setPracticeStudyDates((previous) => previous.includes(today) ? previous : [...previous, today])
      if (user?.role !== 'admin' && data.remaining === 0) {
        setStatusMessage('You have used all 20 free practice questions. Choose an examination credit package to continue.')
        setStatusTone('warning')
      } else {
        setStatusMessage('')
      }
    } catch (error) {
      const response = error.response?.data
      if (response?.code === 'PRACTICE_LIMIT_REACHED') {
        setPracticeUsage((previous) => ({ ...previous, ...response }))
        setStatusMessage(response.message)
        setStatusTone('warning')
        handleViewModeChange('exam')
      } else {
        setStatusMessage(response?.message || 'Could not save your practice answer. Please retry.')
        setStatusTone('error')
      }
    } finally {
      practiceAnswerInFlight.current = false
      setPracticeAnswerPending(false)
    }
  }

  const queueExamProgressSave = useCallback((progress) => {
    if (!exam?.attemptId || exam.completedAt) return
    const attemptId = exam.attemptId
    examSaveQueue.current = examSaveQueue.current
      .catch(() => undefined)
      .then(() => api.patch(`/exam-sessions/${attemptId}/answers`, progress))
      .catch((error) => {
        setStatusMessage(error.response?.data?.message || 'Could not save your exam progress. Keep this page open and retry.')
        setStatusTone('error')
      })
  }, [exam])

  const handlePayForPackage = async (packageId) => {
    if (!paymentsEnabled || paymentLoading) return
    setPaymentLoading(true)
    setStatusMessage('')
    try {
      const { data } = await api.post('/payments/initialize', {
        idempotencyKey: window.crypto.randomUUID(),
        packageId,
      })
      if (!data.authorizationUrl) throw new Error('Paystack did not return a checkout link.')
      window.location.assign(data.authorizationUrl)
    } catch (error) {
      setPaymentLoading(false)
      setStatusMessage(error.response?.data?.message || error.message || 'Could not start Paystack checkout.')
      setStatusTone('error')
    }
  }

  const handleStartExamWithCredit = async () => {
    if (!canStartPrometricExam || paymentLoading) return
    setPaymentLoading(true)
    setStatusMessage('')
    try {
      const { data } = await api.post('/exam-sessions/start')
      setExam(data.exam)
      setExamAnswers(data.exam.answers || {})
      setExamReviewFlags(Object.fromEntries((data.exam.flaggedQuestionIds || []).map((id) => [id, true])))
      setActiveQuestionIndex(0)
      setViewMode('exam')
      setStatusMessage(data.resumed ? 'Your active examination has been resumed.' : 'Your examination credit has been used. Good luck!')
      setStatusTone('success')
      await fetchData()
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'Could not start your examination.')
      setStatusTone(error.response?.status === 402 ? 'warning' : 'error')
    } finally {
      setPaymentLoading(false)
    }
  }

  const handleVerifyPayment = async (reference) => {
    setPaymentLoading(true)
    try {
      const { data } = await api.post('/payments/verify', { reference })
      await fetchData()
      setViewMode('exam')
      setStatusMessage(`Payment confirmed. ${data.payment.credits} examination credit${data.payment.credits === 1 ? '' : 's'} added to your wallet.`)
      setStatusTone('success')
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'Payment verification failed.')
      setStatusTone('error')
    } finally {
      setPaymentLoading(false)
    }
  }

  const handleAdminPaymentFilter = async (event) => {
    event.preventDefault()
    setAdminPaymentLoading(true)
    try {
      const { data } = await api.get('/admin/payments', { params: adminPaymentFilters })
      setAdminPayments(data)
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'Could not load payment reports.')
      setStatusTone('error')
    } finally {
      setAdminPaymentLoading(false)
    }
  }

  const finishExam = useCallback(async () => {
    if (!exam?.attemptId || exam.completedAt || completingAttemptIds.current.has(exam.attemptId)) return
    const attemptId = exam.attemptId
    completingAttemptIds.current.add(attemptId)
    setAttemptSaveStatus('saving')
    examSaveQueue.current = examSaveQueue.current
      .catch(() => undefined)
      .then(() => api.post(`/exam-sessions/${attemptId}/complete`, {
        answers: examAnswers,
        flaggedQuestionIds: Object.entries(examReviewFlags)
          .filter(([, flagged]) => flagged)
          .map(([questionId]) => questionId),
      }))
      .then(({ data }) => {
        const attempt = data.attempt
        setExam((current) => ({
          ...current,
          completedAt: new Date(attempt.completedAt).getTime(),
          score: attempt.score,
          questions: attempt.questions,
        }))
        setAttempts((previous) => [
          attempt,
          ...previous.filter((item) => item.id !== attempt.id),
        ])
        setPaymentHistory((previous) => previous.map((payment) =>
          payment.id === exam.paymentId ? { ...payment, attemptStatus: 'completed' } : payment,
        ))
        setAttemptSaveStatus('saved')
      })
      .catch((error) => {
        completingAttemptIds.current.delete(attemptId)
        setAttemptSaveStatus('error')
        setStatusMessage(error.response?.data?.message || 'Could not submit the examination. Please retry.')
        setStatusTone('error')
      })
  }, [exam, examAnswers, examReviewFlags])
  useEffect(() => {
    finishExamRef.current = finishExam
  }, [finishExam])

  const handleExamAnswer = (questionId, optionIndex) => {
    if (examCompleted) return
    setExamAnswers((previous) => ({ ...previous, [questionId]: optionIndex }))
    queueExamProgressSave({ questionId, selectedIndex: optionIndex })
  }

  const toggleExamReviewFlag = (questionId) => {
    if (examCompleted) return
    const flagged = !examReviewFlags[questionId]
    setExamReviewFlags((previous) => ({ ...previous, [questionId]: flagged }))
    queueExamProgressSave({ questionId, flagged })
  }

  const examScore = exam?.score ?? examQuestions.reduce(
    (total, question) => total + (examAnswers[question.id] === question.correctIndex ? 1 : 0),
    0,
  )
  const examAnsweredCount = Object.keys(examAnswers).length
  const filteredAnsweredCount = filteredQuestions.filter((question) => selectedOptions[question.id] !== undefined).length
  const examDurationSeconds = exam ? PROMETRIC_EXAM_DURATION_SECONDS : 0
  const examElapsedSeconds = exam
    ? exam.completedAt
      ? Math.min(examDurationSeconds, Math.max(0, Math.floor((exam.completedAt - exam.startedAt) / 1000)))
      : Math.max(0, examDurationSeconds - secondsLeft)
    : 0
  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const remainingSeconds = seconds % 60
    return hours
      ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
      : `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
  }
  const showAnswerFeedback = viewMode === 'practice'
    ? selectedOptions[currentQuestion?.id] !== undefined
    : viewMode === 'exam' && examCompleted

  const handleMaterialSelect = (material) => {
    setSelectedCategory(null)
    setSelectedMaterial(material)
    setActiveQuestionIndex(0)
  }

  const handleCategorySelect = (categoryId) => {
    setSelectedCategory(categoryId)
    setSelectedMaterial('all')
    setActiveQuestionIndex(0)
    setViewMode('practice')
    setMobileNavOpen(false)
  }

  const handleViewModeChange = (mode) => {
    if (mode === 'exam' && exam?.completedAt) {
      setExam(null)
      setExamAnswers({})
      setExamReviewFlags({})
      setAttemptSaveStatus('idle')
    }
    setViewMode(mode)
    setActiveQuestionIndex(0)
    if (mode === 'history') setSelectedAttemptId(null)
    setMobileNavOpen(false)
  }

  const handleFinishExam = () => {
    const unanswered = examQuestions.length - examAnsweredCount
    const confirmation = unanswered
      ? `You have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'}. Submit this exam now?`
      : 'You have answered every question. Submit this exam now?'
    if (!window.confirm(confirmation)) return
    finishExam()
  }

  const handleManualQuestionSubmit = async (event) => {
    event.preventDefault()

    try {
      const payload = {
        ...manualForm,
        options: manualForm.options.map((option) => option.trim()),
      }

      if (editingQuestionId) {
        await api.put(`/questions/${editingQuestionId}`, payload)
        setEditingQuestionId(null)
        setStatusMessage('Question updated successfully.')
      } else {
        await api.post('/questions', payload)
        setStatusMessage('Custom question added successfully.')
      }
      setManualForm(defaultForm)
      setStatusTone('success')
      await fetchData()
    } catch (error) {
      setStatusMessage(error.response?.data?.message || 'Failed to add question.')
      setStatusTone('error')
    }
  }

  const score = useMemo(() => {
    if (!filteredQuestions.length) return 0

    return filteredQuestions.reduce((total, question) => {
      const chosenIndex = selectedOptions[question.id]
      return total + (chosenIndex === question.correctIndex ? 1 : 0)
    }, 0)
  }, [filteredQuestions, selectedOptions])

  const practiceAnsweredCount = practiceUsage.answeredCount
  const practiceCorrectCount = practiceUsage.correctCount
  const savedAnsweredCount = attempts.reduce((total, attempt) => total + (attempt.answeredCount || 0), 0)
  const savedCorrectCount = attempts.reduce((total, attempt) => total + (attempt.score || 0), 0)
  const completedQuestions = savedAnsweredCount + practiceAnsweredCount
  const accuracyDenominator = savedAnsweredCount + practiceAnsweredCount
  const accuracy = accuracyDenominator
    ? Math.round(((savedCorrectCount + practiceCorrectCount) / accuracyDenominator) * 100)
    : 0
  const practiceResponses = questions
    .filter((question) => selectedOptions[question.id] !== undefined)
    .map((question) => ({
      id: question.id,
      material: question.material,
      selectedIndex: selectedOptions[question.id],
      correctIndex: question.correctIndex,
    }))
  const recentPracticeQuestions = Object.keys(selectedOptions)
    .reverse()
    .slice(0, 3)
    .map((questionId) => questions.find((question) => question.id === questionId))
    .filter(Boolean)
  const savedResponses = attempts.flatMap((attempt) =>
    (Array.isArray(attempt.questions) ? attempt.questions : [])
      .filter((question) => Number.isInteger(question.selectedIndex))
      .map((question) => ({
        id: question.id,
        material: question.material,
        selectedIndex: question.selectedIndex,
        correctIndex: question.correctIndex,
      })),
  )
  const answeredQuestionIds = new Set([...savedResponses, ...practiceResponses].map((response) => response.id))
  const uniqueCompletedQuestionCount = questions.filter((question) => answeredQuestionIds.has(question.id)).length
  const overallLearningProgress = questions.length
    ? Math.min(100, Math.round((uniqueCompletedQuestionCount / questions.length) * 100))
    : 0
  const categoryMetrics = learningCategories.map((category) => {
    const categoryQuestions = questions.filter((question) =>
      getCategoryId(question.category || question.material) === category.id)
    const availableIds = new Set(categoryQuestions.map((question) => question.id))
    const responses = [...savedResponses, ...practiceResponses]
      .filter((response) => availableIds.has(response.id))
    const completedIds = new Set(responses.map((response) => response.id))
    const correctCount = responses.filter((response) => response.selectedIndex === response.correctIndex).length
    return {
      ...category,
      available: categoryQuestions.length,
      completed: completedIds.size,
      accuracy: responses.length ? Math.round((correctCount / responses.length) * 100) : null,
      progress: categoryQuestions.length ? Math.min(100, (completedIds.size / categoryQuestions.length) * 100) : 0,
    }
  })
  const todayExamQuestions = attempts
    .filter((attempt) => new Date(attempt.completedAt).toDateString() === today)
    .reduce((total, attempt) => total + (attempt.answeredCount || 0), 0)
  const todayPracticeQuestions = questions.filter((question) =>
    selectedOptions[question.id] !== undefined &&
    practiceAnsweredOn[question.id] === today,
  ).length
  const todayQuestions = todayExamQuestions + todayPracticeQuestions
  useEffect(() => {
    if (!dataReady) return
    const previous = previousGoalProgress.current
    if (previous.day !== today || previous.count === null) {
      previousGoalProgress.current = { day: today, count: todayQuestions }
      return
    }
    if (previous.count < dailyGoal && todayQuestions >= dailyGoal && dailyGoal > 0) {
      triggerCelebration()
    }
    previousGoalProgress.current = { day: today, count: todayQuestions }
  }, [dataReady, dailyGoal, today, todayQuestions, triggerCelebration])
  const studyDays = new Set(
    attempts
      .filter((attempt) => attempt.answeredCount > 0)
      .map((attempt) => new Date(attempt.completedAt).toDateString()),
  )
  practiceStudyDates.forEach((studyDate) => studyDays.add(studyDate))
  const streakCursor = new Date(Date.parse(today))
  if (!studyDays.has(today)) streakCursor.setDate(streakCursor.getDate() - 1)
  let studyStreak = 0
  while (today && studyDays.has(streakCursor.toDateString())) {
    studyStreak += 1
    streakCursor.setDate(streakCursor.getDate() - 1)
  }
  const milestones = [
    { label: 'First Steps', detail: 'Complete your first question', icon: 'star', earned: completedQuestions > 0 },
    { label: 'Consistency Champion', detail: 'Study for seven days in a row', icon: 'flame', earned: studyStreak >= 7 },
    { label: 'Knowledge Builder', detail: 'Complete 100 questions', icon: 'book', earned: completedQuestions >= 100 },
    { label: 'Clinical Expert', detail: 'Reach 80% overall accuracy', icon: 'shield', earned: accuracyDenominator > 0 && accuracy >= 80 },
  ]
  const earnedMilestones = milestones.filter((milestone) => milestone.earned)
  const avatarVariants = ['nia', 'amina', 'sam', 'mariam']
  const avatarSeed = `${user?.email || 'nigrum'}`
    .split('')
    .reduce((total, character) => total + character.charCodeAt(0), 0)
  const profileAvatar = avatarVariants[avatarSeed % avatarVariants.length]

  const handleContinuePractising = () => {
    setNiaWaveTrigger((current) => current + 1)
    triggerCelebration()
    const nextIndex = filteredQuestions.findIndex((question) => selectedOptions[question.id] === undefined)
    setActiveQuestionIndex(Math.max(0, nextIndex))
    handleViewModeChange('practice')
  }

  const navigationItems = [
    { id: 'dashboard', label: 'Dashboard', icon: 'home' },
    { id: 'practice', label: 'Practice questions', icon: 'target' },
    { id: 'mock-examinations', label: 'Mock Examinations', icon: 'clock' },
    { id: 'materials', label: 'Study materials', icon: 'book' },
    { id: 'history', label: 'Exam history', icon: 'chart' },
    { id: 'payments', label: 'Payment history', icon: 'chart' },
    { id: 'stores', label: 'Stores', icon: 'store' },
    { id: 'careers', label: 'Careers', icon: 'people' },
  ]
  const adminNavigationItems = user?.role === 'admin'
    ? [{ id: 'admin', label: 'Admin dashboard', icon: 'settings' }]
    : []
  const sidebarEquipmentIcons = {
    home: 'clipboard',
    target: 'syringe',
    clock: 'stopwatch',
    book: 'book',
    chart: 'clipboard',
    settings: 'clipboard',
    store: 'clipboard',
    people: 'clipboard',
  }
  const personalName = getPersonalName(user)
  const firstName = personalName.split(/\s+/)[0] || ''

  const pageTitles = {
    dashboard: 'Your learning dashboard',
    practice: 'Practice questions',
    'mock-examinations': 'Mock Examinations',
    nclex: 'NCLEX-RN',
    'examination-detail': 'Examination',
    exam: PROMETRIC_EXAM_NAME,
    materials: 'Study materials',
    history: 'Exam history',
    payments: 'Payment history',
    stores: 'Stores',
    careers: 'Careers',
    admin: 'Admin dashboard',
  }

  if (authLoading) {
    return <main className="auth-loading">Checking your sign-in…</main>
  }

  if (!user || authMode === 'reset') {
    return (
      <main className="auth-shell">
        <div className="auth-layout-frame">
          <section className="auth-brand-panel dashiki-pattern">
            <div className="auth-brand-lockup">
              <span className="auth-brand-id">
                <img className="brand-logo-image" src="/nigrum-logo.png" alt="" />
                <span><strong>NIGRUM</strong><small>One connected ecosystem</small></span>
              </span>
              <span className="auth-study-pill"><Icon name="shield" size={17} /> One secure account</span>
            </div>
            <div className="auth-brand-main">
              <div className="auth-brand-copy">
                <span className="auth-promise">One ecosystem. More possibilities.</span>
                <h1>Build your future.<br /><span>With Nigrum.</span></h1>
                <p>One account connects you to learning, agriculture, and a growing ecosystem of opportunities.</p>
              </div>
            </div>
            <div className="auth-feature-list">
              <div><Icon name="shield" size={19} /><span>Your existing Nigrum Education account works here</span></div>
              <div><Icon name="sparkle" size={19} /><span>Explore each division from one central home</span></div>
            </div>
            <DashikiMotif className="auth-dashiki-motif" />
            <DashikiDivider className="auth-dashiki-divider" />
          </section>
          <section className="auth-form-panel">
            <div className="auth-card">
              <div className="auth-welcome">
                <p className="eyebrow muted">YOUR NIGRUM ACCOUNT</p>
                <h2>{authMode === 'register' ? 'Create your account' : authMode === 'forgot' ? 'Recover your account' : authMode === 'reset' ? 'Choose a new password' : 'Welcome back!'}</h2>
                <p className="auth-description">
                  {authMode === 'register'
                    ? 'Create one account for the Nigrum ecosystem.'
                    : authMode === 'forgot' ? 'Enter your account email to request a recovery link.'
                      : authMode === 'reset' ? 'Choose a new password for your Nigrum account.'
                        : 'Sign in to choose your Nigrum division.'}
                </p>
              </div>
              {statusMessage && <div className={`status-banner ${statusTone}`}>{statusMessage}</div>}
              <form className="auth-form" onSubmit={handleAuthSubmit}>
                {authMode === 'register' && (
                  <label>
                    <span className="auth-field-label">Name</span>
                    <input
                      autoComplete="name"
                      required
                      maxLength={80}
                      value={authForm.displayName}
                      onChange={(event) => setAuthForm((previous) => ({ ...previous, displayName: event.target.value }))}
                    />
                  </label>
                )}
                {authMode !== 'reset' && <label>
                  <span className="auth-field-label">Email address</span>
                  <span className="auth-input-wrap">
                    <Icon name="mail" size={18} />
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="you@example.com"
                      value={authForm.email}
                      onChange={(event) => setAuthForm((previous) => ({ ...previous, email: event.target.value }))}
                    />
                  </span>
                </label>}
                {authMode !== 'forgot' && <label>
                  <span className="auth-field-label">Password</span>
                  <span className="auth-input-wrap">
                    <Icon name="lock" size={18} />
                    <input
                      type="password"
                      autoComplete={authMode === 'register' || authMode === 'reset' ? 'new-password' : 'current-password'}
                      minLength={10}
                      maxLength={72}
                      required
                      placeholder="Enter your password"
                      value={authForm.password}
                      onChange={(event) => setAuthForm((previous) => ({ ...previous, password: event.target.value }))}
                    />
                  </span>
                </label>}
                {authMode === 'reset' && !resetToken && <p role="alert">This recovery link is missing its token. Open the link from your email again.</p>}
                <button className="primary" type="submit" disabled={authMode === 'reset' && !resetToken}>
                  {authMode === 'register' ? 'Create account' : authMode === 'forgot' ? 'Send recovery link' : authMode === 'reset' ? 'Update password' : 'Sign in'}
                  <Icon name="arrow" size={18} />
                </button>
              </form>
              {authMode === 'login' && <button className="auth-mode-toggle" type="button" onClick={() => { navigate('/forgot-password'); setStatusMessage('') }}>Forgot password?</button>}
              <div className="auth-divider"><span>{authMode === 'login' ? 'NEW TO NIGRUM?' : 'YOUR NIGRUM ACCOUNT'}</span></div>
              <button
                type="button"
                className={`auth-mode-toggle auth-create-account${authMode === 'register' ? ' is-register' : ''}`}
                onClick={() => {
                  navigate(authMode === 'login' ? '/register' : '/login')
                  setStatusMessage('')
                }}
              >
                {authMode === 'login' ? 'Create a free account' : 'Back to sign in'}
                {authMode === 'login' ? <Icon name="sparkle" size={18} /> : <Icon name="arrow" size={18} />}
              </button>
              <div className="auth-security-note"><Icon name="shield" size={17} /><p>Your existing account and learning progress remain available.</p></div>
            </div>
          </section>
        </div>
      </main>
    )
  }

  if (route.notFound) {
    return <main className="auth-loading"><div><p>This page could not be found.</p><button type="button" onClick={() => navigate('/education/dashboard')}>Go to Education dashboard</button></div></main>
  }

  if (!route.division || divisionAccess.division !== route.division || divisionAccess.status === 'loading') {
    return <main className="auth-loading">Checking division access…</main>
  }
  if (divisionAccess.status !== 'allowed') {
    return (
      <main className="auth-loading">
        <div role="alert">
          <p>{divisionAccess.status === 'denied' ? 'Your account does not have access to this division.' : 'Division access could not be verified. Please try again.'}</p>
          <button type="button" onClick={() => navigate('/education/dashboard')}>Back to Education dashboard</button>
        </div>
      </main>
    )
  }

  return (
    <div className={`app-shell${sidebarCollapsed ? ' sidebar-is-collapsed' : ''}`}>
      {mobileNavOpen && (
        <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />
      )}
      <aside className={`sidebar${mobileNavOpen ? ' mobile-open' : ''}`} id="main-sidebar">
        <div className="brand-lockup">
          <span className="brand-logo-badge"><img className="brand-logo-image" src="/nigrum-logo.png" alt="" /></span>
          <div className="brand-copy">
            <strong>NIGRUM</strong>
            <span>Education</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <p className="sidebar-section-label">LEARNING</p>
          {navigationItems.map((item) => (
            <button
              key={item.id}
              className={`sidebar-nav-item${viewMode === item.id || (item.id === 'mock-examinations' && (viewMode === 'exam' || viewMode === 'nclex' || viewMode === 'examination-detail')) ? ' active' : ''}`}
              onClick={() => handleViewModeChange(item.id)}
              aria-current={viewMode === item.id ? 'page' : undefined}
              title={sidebarCollapsed ? item.label : undefined}
            >
              <span className="nav-icon"><NursingEquipmentIcon name={sidebarEquipmentIcons[item.icon]} size={30} /></span>
              <span className="nav-label">{item.label}</span>
            </button>
          ))}
          {adminNavigationItems.length > 0 && (
            <div className="sidebar-admin-nav">
              <p className="sidebar-section-label">ADMINISTRATION</p>
              {adminNavigationItems.map((item) => (
                <button
                  key={item.id}
                  className={`sidebar-nav-item${viewMode === item.id ? ' active' : ''}`}
                  onClick={() => handleViewModeChange(item.id)}
                  aria-current={viewMode === item.id ? 'page' : undefined}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <span className="nav-icon"><NursingEquipmentIcon name={sidebarEquipmentIcons[item.icon]} size={30} /></span>
                  <span className="nav-label">{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </nav>

        <section className="sidebar-materials">
          <div className="sidebar-section-heading">
            <p className="sidebar-section-label">YOUR LIBRARY</p>
            <button className="sidebar-view-all" onClick={() => handleViewModeChange('materials')} aria-label="View all study materials">View all</button>
          </div>
          <button
            className={`material-item${selectedMaterial === 'all' && !selectedCategory ? ' active' : ''}`}
            onClick={() => handleMaterialSelect('all')}
          >
            <span className="material-icon" aria-hidden="true"><Icon name="book" size={16} /></span>
            <span className="material-copy"><strong>All materials</strong><small>{materials.length} PDF{materials.length === 1 ? '' : 's'}</small></span>
          </button>
          {materials.slice(0, 3).map((material) => (
            <div className="material-list-row" key={material.id}>
              <button
                className={`material-item${selectedMaterial === material.title ? ' active' : ''}`}
                onClick={() => handleMaterialSelect(material.title)}
                title={material.title}
              >
                <span className="material-icon"><NursingEquipmentIcon name="book" size={26} /></span>
                <span className="material-copy"><strong>{material.title}</strong><small>PDF study guide</small></span>
              </button>
              {user.role === 'admin' && (
                <button
                  className="material-delete-button"
                  type="button"
                  aria-label={`Delete ${material.title} PDF and generated questions`}
                  title="Delete this PDF and its generated questions"
                  disabled={generating && selectedMaterial === material.title}
                  onClick={() => handleMaterialDelete(material)}
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {!materials.length && <p className="empty-state">Your study library is ready for its first PDF.</p>}
        </section>

        {user.role === 'admin' && <div className="upload-panel">
          <p className="sidebar-section-label">ADMIN TOOLS</p>
          <input
            type="text"
            aria-label="Optional study material title"
            placeholder="Material title (optional)"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
          />
          <label className="upload-box">
            <input type="file" accept="application/pdf" onChange={handleUpload} disabled={uploading} />
            <span>{uploading ? 'Uploading PDF…' : '+ Add study PDF'}</span>
          </label>
        </div>}

        <div className="sidebar-user">
          <NurseAvatar variant={profileAvatar} size={42} className="sidebar-profile-avatar" />
          <div className="sidebar-user-copy"><strong>{personalName || 'Your account'}</strong><small>{user.role === 'admin' ? 'Administrator' : 'Learner'}</small></div>
          <button className="sidebar-signout" onClick={handleLogout} aria-label="Sign out" title="Sign out">↗</button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-title">
            <button
              className="sidebar-toggle desktop-sidebar-toggle"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
              aria-expanded={!sidebarCollapsed}
              aria-controls="main-sidebar"
            >
              <span aria-hidden="true">☰</span>
            </button>
            <button
              className="sidebar-toggle mobile-sidebar-toggle"
              onClick={() => setMobileNavOpen((open) => !open)}
              aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={mobileNavOpen}
              aria-controls="main-sidebar"
            >
              <span aria-hidden="true">☰</span>
            </button>
            <div>
              <p className="eyebrow muted">
                {viewMode === 'dashboard' ? 'YOUR LEARNING SPACE' : 'NIGRUM NURSING PREP'}
              </p>
              <h2>
                {viewMode === 'practice' && selectedCategory
                  ? learningCategories.find((category) => category.id === selectedCategory)?.title || pageTitles.practice
                  : pageTitles[viewMode] || 'Nursing exam preparation'}
              </h2>
              <p className="signed-in-label">
                {viewMode === 'dashboard'
                  ? firstName ? `Welcome back, ${firstName}` : 'Welcome back to your learning space'
                  : personalName ? `Signed in as ${personalName}` : 'Your learning workspace'}
                {viewMode === 'dashboard' && <NurseNiaMascot mini className="header-nia" />}
              </p>
            </div>
          </div>
          <div className="header-actions">
          {user.role === 'admin' && viewMode === 'practice' && selectedMaterial !== 'all' && (
            <button
              className="primary"
              onClick={handleGenerateQuestions}
              disabled={!aiAvailable || generating}
              title={!aiAvailable ? 'Configure GEMINI_API_KEY in the server .env file.' : ''}
            >
              {generating ? 'Generating...' : 'Generate AI questions'}
            </button>
          )}
          {viewMode === 'practice' ? (
            <div className="score-pill">Score: {score}/{filteredQuestions.length || 0}</div>
          ) : viewMode === 'exam' ? (
            <div className={`score-pill exam-timer${secondsLeft < 60 && !examCompleted ? ' urgent' : ''}`}>
              {examCompleted ? 'Exam complete' : exam ? `Time: ${formatTime(secondsLeft)}` : 'Exam ready'}
            </div>
          ) : viewMode === 'dashboard' ? (
            <div className="score-pill goal-pill" aria-live="polite">
              {dataReady ? (
                <>
                  <span className="streak-pill"><FlameStreak streak={studyStreak} /><span>Streak: {studyStreak} {studyStreak === 1 ? 'day' : 'days'}</span></span>
                  <span className="today-goal-ring" style={{ '--goal-progress': `${Math.min(100, (todayQuestions / dailyGoal) * 100)}%` }}>
                    <span>⭐</span>
                  </span>
                  <strong>Today {todayQuestions}/{dailyGoal}</strong>
                </>
              ) : <span>Loading today’s goal…</span>}
            </div>
          ) : (
            <div className="score-pill">{attempts.length} saved attempts</div>
          )}
          </div>
        </header>

        <AnimatePresence initial={false}>
          {statusMessage && (
            <motion.div
              key={statusMessage}
              className={`status-banner ${statusTone}`}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              {statusMessage}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={viewMode}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
        {viewMode === 'dashboard' && (
          <section className="dashboard-page">
            <CelebrationFX trigger={celebrationTrigger} />
            <div className="welcome-card">
              <div className="welcome-copy">
                <p className="welcome-kicker">Nursing knowledge, built with purpose</p>
                <h3>{firstName ? `Ready for your next step, ${firstName}?` : 'Ready for your next step?'}</h3>
                <p>Strengthen clinical judgement with focused practice, trusted study materials, and progress you can track.</p>
                <Magnet
                  padding={64}
                  magnetStrength={7}
                  maxOffset={7}
                  disabled={!dataReady || !filteredQuestions.length}
                >
                  <button
                    className="primary welcome-cta"
                    onClick={handleContinuePractising}
                    disabled={!dataReady || !filteredQuestions.length}
                  >
                    Continue practising <span aria-hidden="true">→</span>
                  </button>
                </Magnet>
              </div>
              <motion.div
                className="welcome-illustration"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              >
                <NurseNiaMascot key={niaWaveTrigger} waving={niaWaveTrigger > 0} className="hero-nia" />
              </motion.div>
            </div>
            <DashikiDivider className="dashboard-pattern-divider" />

            {!dataReady ? (
              <div className="dashboard-loading" role="status" aria-label="Loading your learning dashboard">
                <p>Preparing your learning dashboard…</p>
                <div className="dashboard-skeleton-stats"><span /><span /><span /></div>
                <div className="dashboard-skeleton-panels"><span /><span /></div>
              </div>
            ) : (
              <>
                <motion.div className="dashboard-stats" variants={staggerVariants} initial="hidden" animate="visible">
                  <motion.article className="dashboard-stat-card stat-card-streak" variants={revealVariants}>
                    <span className="stat-icon stat-streak"><FlameStreak streak={studyStreak} /></span>
                    <div><p>Current study streak</p><strong><AnimatedNumber value={studyStreak} /> <small>{studyStreak === 1 ? 'day' : 'days'}</small></strong><span>Based on days with answered questions</span>{studyStreak === 1 && <small className="streak-nudge">Light the fire!</small>}</div>
                    <PulsePuppy sleeping={studyStreak === 0} className="stat-puppy" />
                  </motion.article>
                  <motion.article className="dashboard-stat-card stat-card-questions" variants={revealVariants}>
                    <span className="stat-icon stat-questions"><NursingEquipmentIcon name="clipboard" size={40} /></span>
                    <div><p>Questions completed</p><strong><AnimatedNumber value={completedQuestions} /></strong><span>Practice and saved exams</span></div>
                  </motion.article>
                  <motion.article className="dashboard-stat-card stat-card-accuracy" variants={revealVariants}>
                    <span className="stat-icon stat-accuracy"><AccuracyTargetMascot /></span>
                    <div><p>Overall answer accuracy</p><strong>{accuracyDenominator ? <><AnimatedNumber value={accuracy} />%</> : '—'}</strong><span>{accuracyDenominator ? 'Across answered questions' : 'Complete a question to begin'}</span></div>
                  </motion.article>
                </motion.div>
                {!completedQuestions && (
                  <p className="stat-empty-message">Complete your first question to unlock your learning statistics.</p>
                )}

                <section className="learning-journey">
                  <div className="section-heading">
                    <div><p className="eyebrow muted">YOUR LEARNING JOURNEY</p><h3>Build confidence by subject</h3><p className="section-description">Progress is grouped using each question’s existing material or topic label.</p></div>
                  </div>
                  <motion.div className="category-grid" variants={staggerVariants} initial="hidden" animate="visible">
                    {categoryMetrics.map((category, index) => (
                      <motion.article className={`category-card category-tone-${index + 1}`} key={category.id} variants={revealVariants}>
                        <div className="category-card-heading">
                          <span className="category-mark">
                            <CategoryMascot categoryId={['fundamentals', 'adult', 'maternal-child', 'leadership'][index]} />
                          </span>
                          <span className="category-count">{category.available} {category.available === 1 ? 'question' : 'questions'}</span>
                        </div>
                        <h4>{category.title}</h4>
                        <p>{category.description}</p>
                        <div className="category-metrics">
                          <span className="category-metric-pill"><strong>{category.completed}</strong> completed</span>
                          <span className="category-metric-pill"><strong>{category.accuracy === null ? '—' : `${category.accuracy}%`}</strong> accuracy</span>
                        </div>
                        <div
                          className="progress-track category-progress"
                          role="progressbar"
                          aria-label={`${category.title} progress`}
                          aria-valuenow={Math.round(category.progress)}
                          aria-valuemin="0"
                          aria-valuemax="100"
                        >
                          <motion.div
                            className="progress-fill"
                            initial={false}
                            animate={{ width: `${category.progress}%` }}
                            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                        {!category.available && <small className="category-empty">No questions classified yet.</small>}
                        {category.available > 0 && !category.completed && <small className="category-empty">Complete a question to see your progress.</small>}
                        <button
                          className="secondary category-continue"
                          onClick={() => handleCategorySelect(category.id)}
                          disabled={!category.available}
                        >
                          {category.available ? 'Continue learning' : 'Not available yet'} <span aria-hidden="true">→</span>
                        </button>
                        {index === 0 && <PulsePuppy className="category-sticker" />}
                        {index === 1 && <MochiCat progress={category.progress} className="category-sticker" />}
                        {index === 2 && <PipParrot xp={completedQuestions} className="category-sticker" />}
                        {index === 3 && <LeadershipStar />}
                      </motion.article>
                    ))}
                  </motion.div>
                </section>

                <section className="mock-exam-feature">
                  <div className="mock-exam-copy">
                    <p className="eyebrow">Your next milestone</p>
                    <h3>Nurse Prometric CBT</h3>
                    <p>Build exam-day confidence with a full-length, timed nursing assessment and detailed results.</p>
                    <div className="mock-exam-facts">
                      <span><Icon name="book" size={17} /> 150 questions</span>
                      <span><Icon name="clock" size={17} /> 3h 15m timed</span>
                      <span><Icon name="shield" size={17} /> Secure Paystack checkout</span>
                    </div>
                  </div>
                  <div className="mock-exam-illustration" aria-hidden="true">
                    <NursingEquipmentIcon name="stopwatch" size={74} />
                    <NursingEquipmentIcon name="clipboard" size={64} />
                  </div>
                  <div className="mock-exam-action">
                    <strong className="mock-price-pill">From $6 <small>USD / test</small></strong>
                    <button className="primary" onClick={() => handleViewModeChange('mock-examinations')}>
                      Start timed exam <Icon name="arrow" size={18} />
                    </button>
                    <button className="mock-practice-link" onClick={() => handleViewModeChange('practice')}>
                      Try practice questions instead
                    </button>
                  </div>
                  <DashikiMotif className="mock-exam-motif" />
                </section>

                <div className="dashboard-columns">
                  <section className={`goal-card${todayQuestions >= dailyGoal ? ' goal-complete' : ''}`}>
                    <div className="section-heading">
                      <div><p className="eyebrow muted">DAILY PRACTICE</p><h3>Your study goal</h3></div>
                      <label className="goal-select-label">Daily target
                        <select value={dailyGoal} onChange={(event) => setDailyGoal(Number(event.target.value))} aria-label="Daily study goal">
                          <option value="5">5 questions</option>
                          <option value="10">10 questions</option>
                          <option value="20">20 questions</option>
                        </select>
                      </label>
                    </div>
                    <div className="goal-content-row">
                      <div className="goal-progress-content">
                        <div className="goal-progress-copy"><strong>{todayQuestions} <span>of {dailyGoal} questions</span></strong><span>{Math.min(100, Math.round((todayQuestions / dailyGoal) * 100))}%</span></div>
                        <div className="progress-track" role="progressbar" aria-label="Daily study goal progress" aria-valuenow={Math.min(todayQuestions, dailyGoal)} aria-valuemin="0" aria-valuemax={dailyGoal}>
                          <motion.div
                            className={`progress-fill${todayQuestions >= dailyGoal ? ' goal-progress-complete' : ''}`}
                            initial={false}
                            animate={{ width: `${Math.min(100, (todayQuestions / dailyGoal) * 100)}%` }}
                            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                        <p className="goal-message" aria-live="polite">
                          {todayQuestions >= dailyGoal
                            ? 'Daily target achieved. Well done—your steady practice is building confidence.'
                            : 'A focused session today keeps your knowledge moving forward.'}
                        </p>
                      </div>
                      <MochiCat progress={Math.min(100, (todayQuestions / dailyGoal) * 100)} className="goal-mochi" />
                    </div>
                  </section>

                  <section className="milestones-card">
                    <div className="section-heading"><div className="milestone-heading-copy"><PipParrot xp={completedQuestions} /><span><p className="eyebrow muted">ACHIEVEMENT COLLECTION</p><h3>Your milestones</h3></span></div><span className="milestone-count">{earnedMilestones.length}/4 unlocked</span></div>
                    <div className="milestone-list">
                      {milestones.map((milestone) => (
                        <motion.article
                          className={`milestone-item${milestone.earned ? ' earned' : ' locked'}`}
                          key={`${milestone.label}-${milestone.earned}`}
                          initial={{ opacity: 0, y: 6, scale: milestone.earned ? 0.96 : 0.99 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.28, ease: 'easeOut' }}
                          whileHover={milestone.earned ? { y: -2 } : undefined}
                        >
                          <span className="milestone-icon"><MilestoneMascot type={milestone.icon === 'shield' ? 'trophy' : milestone.icon} /></span>
                          <span><strong>{milestone.label}</strong><small>{milestone.detail}</small></span>
                          <span className="earned-label">{milestone.earned ? 'Unlocked' : 'Locked'}</span>
                        </motion.article>
                      ))}
                    </div>
                  </section>
                </div>

                <div className="dashboard-columns dashboard-activity-columns">
                  <section className="recent-practice-card">
                    <div className="section-heading">
                      <div><p className="eyebrow muted">KEEP YOUR MOMENTUM</p><h3>Recently practised</h3></div>
                    </div>
                    {recentPracticeQuestions.length ? (
                      <div className="recent-practice-list">
                        {recentPracticeQuestions.map((question) => (
                          <button
                            className="recent-practice-item"
                            key={question.id}
                            onClick={() => {
                              setActiveQuestionIndex(Math.max(0, filteredQuestions.findIndex((item) => item.id === question.id)))
                              handleViewModeChange('practice')
                            }}
                          >
                            <span className={`recent-practice-mark${selectedOptions[question.id] === question.correctIndex ? ' is-correct' : ''}`}>
                              <AnswerBadge correct={selectedOptions[question.id] === question.correctIndex} />
                            </span>
                            <span className="recent-practice-copy">
                              <strong>{question.question}</strong>
                              <small>{question.material} · {selectedOptions[question.id] === question.correctIndex ? 'Correct' : 'Review answer'}</small>
                            </span>
                            <Icon name="arrow" size={17} />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="recent-practice-empty">
                        <Icon name="target" size={21} />
                        <p>Your answered practice questions will appear here.</p>
                        <button className="secondary" onClick={() => handleViewModeChange('practice')}>Explore practice</button>
                      </div>
                    )}
                  </section>

                  <section className="performance-card">
                    <div className="section-heading">
                      <div><p className="eyebrow muted">YOUR PERFORMANCE</p><h3>Progress at a glance</h3></div>
                    </div>
                    <div className="performance-ring-row">
                      <div
                        className="performance-ring"
                        style={{ '--ring-progress': `${overallLearningProgress}%` }}
                        role="img"
                        aria-label={`${overallLearningProgress}% of available questions completed`}
                      >
                        <span><strong>{overallLearningProgress}%</strong><small>completed</small></span>
                      </div>
                      <div className="performance-summary">
                        <strong>{accuracyDenominator ? `${accuracy}%` : '—'} <NurseNiaMascot mini className="performance-nia" /></strong>
                        <span>Answer accuracy</span>
                        <small>{uniqueCompletedQuestionCount} of {questions.length} available questions answered</small>
                      </div>
                    </div>
                    <button className="performance-link" onClick={() => handleViewModeChange('history')}>
                      View exam performance <Icon name="arrow" size={17} />
                    </button>
                  </section>
                </div>

                <section className="quick-access">
                  <div className="section-heading"><div><p className="eyebrow muted">PICK UP WHERE YOU LEFT OFF</p><h3>Your learning tools</h3></div></div>
                  <motion.div className="quick-access-grid" variants={staggerVariants} initial="hidden" animate="visible">
                    {[
                      { id: 'practice', title: 'Practice questions', detail: `${questions.length} available to explore`, icon: 'target', equipment: 'syringe', tone: 'blue' },
                      { id: 'mock-examinations', title: 'Mock Examinations', detail: 'Prometric and NCLEX-RN pathways', icon: 'clock', equipment: 'stopwatch', tone: 'amber' },
                      { id: 'materials', title: 'Study materials', detail: `${materials.length} PDF${materials.length === 1 ? '' : 's'} in your library`, icon: 'book', equipment: 'book', tone: 'green' },
                      { id: 'history', title: 'Exam history', detail: `${attempts.length} saved attempt${attempts.length === 1 ? '' : 's'}`, icon: 'chart', equipment: 'clipboard', tone: 'coral' },
                    ].map((item) => (
                      <motion.button
                        className="quick-access-card"
                        key={item.id}
                        variants={revealVariants}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => handleViewModeChange(item.id)}
                      >
                        <span className={`quick-icon ${item.tone}`}><NursingEquipmentIcon name={item.equipment} size={46} /></span>
                        <span><strong>{item.title}</strong><small>{item.detail}</small></span>
                        <span className="quick-arrow" aria-hidden="true"><Icon name="arrow" size={17} /></span>
                      </motion.button>
                    ))}
                  </motion.div>
                </section>
              </>
            )}
          </section>
        )}

        {viewMode === 'stores' && (
          <section className="stores-page">
            <Suspense fallback={<p className="ag-loading" role="status">Loading Stores workspace…</p>}>
              <StoresWorkspace api={api} user={user} />
            </Suspense>
          </section>
        )}

        {viewMode === 'careers' && (
          <section className="careers-page">
            <Suspense fallback={<p className="ag-loading" role="status">Loading Careers workspace…</p>}>
              <RecruitmentWorkspace api={api} user={user} />
            </Suspense>
          </section>
        )}

        {viewMode === 'materials' && (
          <section className="materials-page">
            <div className="section-heading"><div><p className="eyebrow muted">YOUR LIBRARY</p><h3>Study materials</h3><p className="section-description">Choose a study guide to filter its related practice questions.</p></div><span className="material-total">{materials.length} PDF{materials.length === 1 ? '' : 's'}</span></div>
            {materials.length ? (
              <div className="materials-grid">
                {materials.map((material) => (
                  <article className="material-card" key={material.id}>
                    <span className="pdf-badge">PDF</span>
                    <div className="material-card-content"><h4>{material.title}</h4><p>{material.filename}</p><small>{material.pageCount} pages · {material.status === 'ready' ? 'Ready to study' : 'Text unavailable'}</small></div>
                    <div className="material-card-actions">
                      <button className="secondary" onClick={() => { handleMaterialSelect(material.title); handleViewModeChange('practice') }}>Practise this material</button>
                      {user.role === 'admin' && <button className="danger-button" onClick={() => handleMaterialDelete(material)} disabled={generating && selectedMaterial === material.title}>Delete PDF</button>}
                    </div>
                  </article>
                ))}
              </div>
            ) : <div className="empty-state-card">No study PDFs have been uploaded yet. Your administrator can add trusted course materials here.</div>}
          </section>
        )}

        {viewMode === 'admin' && user.role === 'admin' && (
          <section className="admin-dashboard">
            <h3>Administrator dashboard</h3>
            {adminStats && (
              <div className="admin-stats">
                <div><strong>{adminStats.users}</strong><span>Accounts</span></div>
                <div><strong>{adminStats.materials}</strong><span>Materials</span></div>
                <div><strong>{adminStats.questions}</strong><span>Questions</span></div>
                <div><strong>{adminStats.attempts}</strong><span>Exam attempts</span></div>
                <div><strong>{adminStats.averageScore}%</strong><span>Average score</span></div>
              </div>
            )}
            <div className="admin-columns">
              <section className="admin-card">
                <h4>Manage study materials</h4>
                {materials.length ? materials.map((material) => (
                  <div className="admin-material-row" key={material.id}>
                    <input
                      aria-label={`Title for ${material.title}`}
                      value={materialEdits[material.id] ?? material.title}
                      onChange={(event) => setMaterialEdits((previous) => ({
                        ...previous,
                        [material.id]: event.target.value,
                      }))}
                    />
                    <div className="admin-row-actions">
                      <button className="secondary" onClick={() => handleMaterialRename(material)}>Save title</button>
                      <button className="danger-button" onClick={() => handleMaterialDelete(material)}>Delete</button>
                    </div>
                  </div>
                )) : <p className="empty-state">Upload a PDF to create a material.</p>}
              </section>
              <section className="admin-card">
                <div className="admin-question-toolbar">
                  <h4>Manage questions</h4>
                  <label className="admin-question-search">
                    <Icon name="search" size={18} />
                    <input
                      type="search"
                      aria-label="Search questions"
                      placeholder="Search question text, answers, topic, or material"
                      value={adminQuestionSearch}
                      onChange={(event) => setAdminQuestionSearch(event.target.value)}
                    />
                  </label>
                  <small className="admin-question-count">
                    Showing {filteredAdminQuestions.length} of {questions.length} questions
                  </small>
                </div>
                {filteredAdminQuestions.length ? filteredAdminQuestions.map((question) => (
                  <div className="admin-question-row" key={question.id}>
                    <div>
                      <strong>{question.question}</strong>
                      <small>
                        {[question.category, question.studyTopic, question.material, question.aiGenerated ? 'AI draft' : 'Manual']
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </div>
                    <div className="admin-row-actions">
                      <button className="secondary" onClick={() => handleQuestionEdit(question)}>Edit question</button>
                      <button className="danger-button" onClick={() => handleQuestionDelete(question)}>Delete</button>
                    </div>
                  </div>
                )) : (
                  <p className="empty-state">
                    {questions.length ? 'No questions match your search.' : 'No questions have been added yet.'}
                  </p>
                )}
              </section>
            </div>
            <section className="admin-card admin-payments">
              <div className="section-heading">
                <div><p className="eyebrow muted">PAYMENTS</p><h3>Mock examination sales</h3></div>
              </div>
              <form className="payment-filters" onSubmit={handleAdminPaymentFilter}>
                <label>From<input type="date" value={adminPaymentFilters.startDate} onChange={(event) => setAdminPaymentFilters((value) => ({ ...value, startDate: event.target.value }))} /></label>
                <label>To<input type="date" value={adminPaymentFilters.endDate} onChange={(event) => setAdminPaymentFilters((value) => ({ ...value, endDate: event.target.value }))} /></label>
                <label>Status
                  <select value={adminPaymentFilters.status} onChange={(event) => setAdminPaymentFilters((value) => ({ ...value, status: event.target.value }))}>
                    <option value="">All statuses</option>
                    <option value="success">Successful</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                    <option value="abandoned">Abandoned</option>
                  </select>
                </label>
                <button className="secondary" type="submit" disabled={adminPaymentLoading}>
                  {adminPaymentLoading ? 'Loading…' : 'Apply filters'}
                </button>
              </form>
              <div className="admin-payment-totals">
                {adminPayments.totalsByCurrency.length ? adminPayments.totalsByCurrency.map((total) => (
                  <div className="admin-payment-currency" key={total.currency}>
                    <strong>{total.currency} revenue</strong>
                    <b>{formatMoney(total.revenueMinor, total.currency)}</b>
                    <span>{total.successfulCount} successful purchases</span>
                    <small>{total.failedCount} failed · {total.pendingCount} pending/abandoned</small>
                  </div>
                )) : <p className="empty-state">No payments match these filters.</p>}
              </div>
              <div className="admin-payment-list">
                {adminPayments.payments.map((payment) => (
                  <article className="admin-payment-row" key={payment.id}>
                    <div className="admin-payment-candidate">
                      <strong>{payment.candidateName}</strong>
                      <small>{payment.candidateEmail}</small>
                    </div>
                    <div><strong>{payment.reference}</strong><small>{new Date(payment.transactionDate).toLocaleString()}</small></div>
                    <div><strong>{formatMoney(payment.amount, payment.currency)}</strong><small>{payment.packageName} · {payment.credits} credits</small></div>
                    <div><span className={`payment-status ${payment.status}`}>{payment.status}</span><small>Attempt: {payment.attemptStatus}</small></div>
                  </article>
                ))}
                {!adminPayments.payments.length && <p className="empty-state">No payment records found.</p>}
              </div>
              <div className="admin-credit-overview">
                <section>
                  <h4>Candidate credit balances</h4>
                  <div className="admin-credit-list">
                    {adminPayments.creditBalances.map((candidate) => (
                      <article className="admin-credit-row" key={candidate.userId}>
                        <span><strong>{candidate.candidateName}</strong><small>{candidate.candidateEmail}</small></span>
                        <b>{candidate.balance} credits</b>
                      </article>
                    ))}
                    {!adminPayments.creditBalances.length && <p className="empty-state">No candidate balances found.</p>}
                  </div>
                </section>
                <section>
                  <h4>Examination credit deductions</h4>
                  <div className="admin-credit-list">
                    {adminPayments.creditDeductions.map((deduction) => (
                      <article className="admin-credit-row" key={deduction.id}>
                        <span><strong>{deduction.candidateName} · {deduction.credits} credit</strong><small>{deduction.reference} · Exam {deduction.attemptId}</small></span>
                        <small>{new Date(deduction.transactionDate).toLocaleString()}</small>
                      </article>
                    ))}
                    {!adminPayments.creditDeductions.length && <p className="empty-state">No credit deductions recorded.</p>}
                  </div>
                </section>
              </div>
            </section>
          </section>
        )}

        {viewMode === 'payments' && (
          <section className="payment-history-card">
            <div className="section-heading">
              <div><p className="eyebrow muted">YOUR PURCHASES</p><h3>Payment history</h3><p className="section-description">Purchases, transaction references, and examination credit activity.</p></div>
            </div>
            <div className="wallet-ledger-card">
              <div className="wallet-ledger-heading">
                <span>AVAILABLE EXAM CREDITS</span>
                <strong>{creditWallet.balance}</strong>
              </div>
              <div className="wallet-ledger-list">
                {creditWallet.ledger.map((entry) => (
                  <article className="wallet-ledger-row" key={entry.id}>
                    <span className={`wallet-ledger-icon ${entry.type}`}>
                      {entry.type === 'purchase' ? '+' : '-'}
                    </span>
                    <span className="wallet-ledger-copy">
                      <strong>{entry.type === 'purchase' ? `${entry.packageName} credit purchase` : 'Paid examination started'}</strong>
                      <small>{new Date(entry.transactionDate).toLocaleString()} · Ref {entry.reference}</small>
                      {entry.attemptId && <small>Exam session {entry.attemptId} · {entry.sessionStatus}</small>}
                    </span>
                    <b className={entry.credits > 0 ? 'credit-added' : 'credit-used'}>
                      {entry.credits > 0 ? '+' : ''}{entry.credits}
                    </b>
                  </article>
                ))}
                {!creditWallet.ledger.length && <p className="empty-state">Your credit purchases and exam deductions will appear here.</p>}
              </div>
            </div>
            {paymentHistory.length ? (
              <div className="payment-history-list">
                {paymentHistory.map((payment) => (
                  <article className="payment-history-row" key={payment.reference}>
                    <span className="payment-receipt-icon"><Icon name="book" size={21} /></span>
                    <div className="payment-history-copy">
                      <strong>{payment.examination}</strong>
                      <small>{new Date(payment.transactionDate).toLocaleString()} · Ref {payment.reference}</small>
                      <small>{payment.credits} credits · {payment.creditsRemaining} remaining from this purchase</small>
                      <small>Exam attempt: {payment.attemptStatus}</small>
                    </div>
                    <strong className="payment-history-amount">{formatMoney(payment.amount, payment.currency)}</strong>
                    <span className={`payment-status ${payment.status}`}>{payment.status}</span>
                    {payment.status === 'pending' && (
                      <button className="secondary" onClick={() => handleVerifyPayment(payment.reference)} disabled={paymentLoading}>
                        Verify / resume
                      </button>
                    )}
                  </article>
                ))}
              </div>
            ) : <div className="empty-state-card">Your exam purchases and payment receipts will appear here.</div>}
          </section>
        )}

        {viewMode === 'history' && (
          selectedAttempt ? (
            <section className="question-card attempt-detail">
              <button className="secondary history-back" onClick={() => setSelectedAttemptId(null)}>
                Back to exam history
              </button>
              <p className="eyebrow muted">{PROMETRIC_EXAM_NAME} review</p>
              <h3>{selectedAttempt.score} / {selectedAttempt.questionCount} correct</h3>
              <p className="attempt-subtitle">
                {selectedAttempt.material} · {new Date(selectedAttempt.completedAt).toLocaleString()}
              </p>
              <div className="results-grid">
                <div><strong>{selectedAttempt.questionCount ? Math.round((selectedAttempt.score / selectedAttempt.questionCount) * 100) : 0}%</strong><span>Score</span></div>
                <div><strong>{selectedAttempt.answeredCount}</strong><span>Answered</span></div>
                <div><strong>{selectedAttempt.questionCount - selectedAttempt.answeredCount}</strong><span>Unanswered</span></div>
                <div><strong>{selectedAttempt.flaggedCount}</strong><span>Flagged</span></div>
              </div>
              <div className="attempt-review-list">
                {selectedAttempt.questions.map((question, index) => (
                  <article className="attempt-review-question" key={`${selectedAttempt.id}-${question.id}`}>
                    <div className="question-meta">
                      <span>Question {index + 1}</span>
                      {question.flaggedForReview && <span className="review-badge">Flagged for review</span>}
                    </div>
                    <h4>{question.question}</h4>
                    <div className="answer-grid">
                      {question.options.map((option, optionIndex) => {
                        let optionClass = 'answer-option'
                        if (optionIndex === question.correctIndex) optionClass += ' correct'
                        if (optionIndex === question.selectedIndex && optionIndex !== question.correctIndex) optionClass += ' wrong'

                        return (
                          <div className={optionClass} key={optionIndex}>
                            <span>{String.fromCharCode(65 + optionIndex)}</span>
                            {option}
                            {optionIndex === question.selectedIndex && <small className="answer-label">Your answer</small>}
                            {optionIndex === question.correctIndex && <small className="answer-label">Correct</small>}
                          </div>
                        )
                      })}
                    </div>
                    <div className="explanation-box">
                      <strong>Explanation:</strong> {question.explanation}
                      {question.sourceEvidence && (
                        <p className="source-evidence"><strong>Source:</strong> “{question.sourceEvidence}”</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : (
            <section className="history-list">
              <h3>Completed Prometric mock exam attempts</h3>
              {attempts.length > 0 && (
                <div className="history-trend" role="img" aria-label="Score trend across the eight most recent completed examinations">
                  {attempts.slice(0, 8).reverse().map((attempt, index, recent) => {
                    const percentage = attempt.questionCount
                      ? Math.round((attempt.score / attempt.questionCount) * 100)
                      : 0
                    return (
                      <div className="history-trend-item" key={attempt.id} title={`${percentage}% on ${new Date(attempt.completedAt).toLocaleDateString()}`}>
                        <div className="history-trend-bar" style={{ height: `${Math.max(5, (percentage / 100) * 62)}px` }} />
                        <strong>{percentage}%</strong>
                        <span>Exam {attempts.slice(0, 8).length - recent.length + index + 1}</span>
                      </div>
                    )
                  })}
                </div>
              )}
              {attempts.length ? attempts.map((attempt) => (
                <button
                  className="history-attempt"
                  key={attempt.id}
                  onClick={() => setSelectedAttemptId(attempt.id)}
                >
                  <span className="history-score">{attempt.score}/{attempt.questionCount}</span>
                  <span className="history-info">
                    <strong>{attempt.material}</strong>
                    <small>{new Date(attempt.completedAt).toLocaleString()} · {attempt.answeredCount} answered · {attempt.flaggedCount} flagged</small>
                  </span>
                  <span className="history-percent">
                    {attempt.questionCount ? Math.round((attempt.score / attempt.questionCount) * 100) : 0}%
                  </span>
                </button>
              )) : (
                <div className="empty-state-card">No completed exam attempts saved yet. Complete your paid Prometric mock exam to see the result here.</div>
              )}
            </section>
          )
        )}

        {viewMode === 'mock-examinations' && (
          <section className="mock-examinations-page">
            <div className="mock-examinations-heading">
              <p className="eyebrow muted">PROFESSIONAL EXAMINATION PATHWAYS</p>
              <h3>Mock Examinations</h3>
              <p>Choose your examination and prepare with structured practice questions, realistic mock tests, and performance tracking designed for your professional nursing goals.</p>
            </div>
            <div className="mock-examination-grid">
              {(examinationCatalog.length ? examinationCatalog : [
                { id: 'prometric', name: 'Nurse Prometric CBT', subtitle: 'UAE, Qatar and Saudi Arabia Nursing Licensing Examinations', description: 'Prepare for international nursing licensing examinations.', questionCount: 0, pathways: [] },
                { id: 'nclex', name: 'NCLEX-RN', subtitle: 'National Council Licensure Examination', description: 'Prepare for registered nurse licensure.', questionCount: 0, pathways: [] },
                { id: 'usmle', name: 'USMLE', subtitle: 'United States Medical Licensing Examination', description: 'Prepare for medical knowledge and clinical reasoning assessments.', questionCount: 0, pathways: [] },
                { id: 'plab', name: 'PLAB', subtitle: 'Professional and Linguistic Assessments Board', description: 'Prepare for UK medical knowledge and clinical skills assessments.', questionCount: 0, pathways: [] },
                { id: 'ielts', name: 'IELTS', subtitle: 'International English Language Testing System', description: 'Prepare across Listening, Reading, Writing and Speaking.', questionCount: 0, pathways: [] },
                { id: 'gre', name: 'GRE', subtitle: 'Graduate Record Examination', description: 'Prepare across Analytical Writing, Verbal Reasoning and Quantitative Reasoning.', questionCount: 0, pathways: [] },
              ]).map((examination) => (
                <article className={`mock-examination-card ${examination.id}-card`} key={examination.id}>
                  <div className="mock-examination-icon">
                    <NursingEquipmentIcon name={examination.id === 'ielts' ? 'book' : examination.id === 'gre' ? 'chart' : examination.id === 'plab' ? 'stethoscope' : 'stopwatch'} size={58} />
                  </div>
                  <p className="mock-examination-type">{examination.subtitle || examination.shortName}</p>
                  <h4>{examination.name}</h4>
                  <p>{examination.description}</p>
                  <div className="mock-examination-meta">
                    <span>{examination.questionCount} questions available</span>
                    <span>{examination.pathways?.length ? `${examination.pathways.length} pathway${examination.pathways.length === 1 ? '' : 's'}` : 'Independent examination environment'}</span>
                  </div>
                  <button
                    className={examination.id === 'prometric' ? 'primary' : 'secondary'}
                    onClick={() => {
                      setSelectedExamination(examination);
                      setSelectedPathway(examination.pathways?.[0] || null);
                      if (examination.id === 'prometric') handleViewModeChange('exam');
                      else if (examination.id === 'nclex') handleViewModeChange('nclex');
                      else handleViewModeChange('examination-detail');
                    }}
                  >
                    Explore Examination <Icon name="arrow" size={18} />
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}

        {viewMode === 'examination-detail' && selectedExamination && (
          <section className="examination-detail-page">
            <div className="mock-examinations-heading">
              <p className="eyebrow muted">{selectedExamination.subtitle || selectedExamination.name}</p>
              <h3>{selectedExamination.name}</h3>
              <p>{selectedExamination.description}</p>
            </div>
            {selectedExamination.pathways?.length > 0 && (
              <div className="examination-pathway-tabs" role="tablist" aria-label="Examination pathways">
                {selectedExamination.pathways.map((pathway) => (
                  <button
                    key={pathway.id}
                    className={selectedPathway?.id === pathway.id ? 'active' : ''}
                    onClick={() => setSelectedPathway(pathway)}
                    role="tab"
                    aria-selected={selectedPathway?.id === pathway.id}
                  >
                    {pathway.name}
                  </button>
                ))}
              </div>
            )}
            {selectedPathway && (
              <div className="examination-detail-content">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow muted">EXAMINATION PATHWAY</p>
                    <h3>{selectedPathway.name}</h3>
                    {selectedPathway.description && <p className="section-description">{selectedPathway.description}</p>}
                  </div>
                  <span className="material-total">
                    {questions.filter((question) =>
                      question.examinationCategory === selectedExamination.id &&
                      (!question.examinationPathway || question.examinationPathway === selectedPathway.id)
                    ).length} questions available
                  </span>
                </div>
                {selectedPathway.subjects?.length > 0 ? (
                  <div className="nclex-category-grid">
                    {selectedPathway.subjects.map((subject) => (
                      <article className="nclex-category-card" key={subject.id}>
                        <Icon name="book" size={24} />
                        <h4>{subject.name}</h4>
                        <p>{subject.description || 'No published questions for this subject yet.'}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state-card">No subjects or published questions have been added for this pathway yet.</div>
                )}
              </div>
            )}
            {!selectedExamination.pathways?.length && (
              <div className="empty-state-card">No examination pathways or published question banks have been configured yet.</div>
            )}
          </section>
        )}

        {viewMode === 'nclex' && (
          <section className="nclex-page">
            <div className="mock-examinations-heading">
              <p className="eyebrow muted">NCLEX-RN EXAMINATION</p>
              <h3>NCLEX-RN Preparation</h3>
              <p>This independent NCLEX-RN environment keeps its question bank, sessions, progress, and history separate from Nurse Prometric CBT.</p>
            </div>
            <div className="nclex-category-grid">
              {[
                'Safe and Effective Care Environment',
                'Health Promotion and Maintenance',
                'Psychosocial Integrity',
                'Physiological Integrity',
                'Clinical Judgment and Next Generation NCLEX (NGN)',
              ].map((category) => (
                <article className="nclex-category-card" key={category}>
                  <Icon name="shield" size={24} />
                  <h4>{category}</h4>
                  <p>{nclexQuestionCount ? 'Independent NCLEX-RN questions available.' : 'Questions have not been added to this section yet.'}</p>
                </article>
              ))}
            </div>
            {nclexQuestionCount === 0 && (
              <div className="empty-state-card">No NCLEX-RN questions are available yet. Administrators can add them independently from Nurse Prometric CBT questions.</div>
            )}
          </section>
        )}

        {viewMode === 'exam' && !exam && (
          <section className="exam-setup question-card purchase-page">
            <p className="eyebrow muted">Examination credit bundles</p>
            <h3>{PROMETRIC_EXAM_NAME}</h3>
            <p>Choose a bundle, then use one credit for each eligible full-length examination. Credits stay in your wallet until you start an examination.</p>
            <div className="credit-wallet-summary">
              <div>
                <span>AVAILABLE EXAM CREDITS</span>
                <strong>{creditWallet.balance}</strong>
              </div>
              <p>One credit starts one 150-question, 3-hour 15-minute examination. Refreshing or resuming an active exam will not use another credit.</p>
              {creditWallet.balance > 0 && (
                <button
                  className="primary credit-start-button"
                  onClick={handleStartExamWithCredit}
                  disabled={!canStartPrometricExam || paymentLoading}
                >
                  {paymentLoading ? 'Starting examination…' : 'Start examination · 1 credit'}
                  {!paymentLoading && <Icon name="arrow" size={18} />}
                </button>
              )}
            </div>
            <div className="exam-benefits">
              <span><Icon name="check" size={18} /> 150 randomized questions across the four nursing categories</span>
              <span><Icon name="clock" size={18} /> Full 3-hour 15-minute timed examination</span>
              <span><Icon name="chart" size={18} /> Scored results and answer-by-answer review</span>
            </div>
            <div className="exam-blueprint" aria-label="Exam question blueprint">
              {prometricExamAvailability.map((category) => {
                const hasShortage = category.available < category.questionCount
                return (
                  <div className={`exam-blueprint-row${hasShortage ? ' has-shortage' : ''}`} key={category.id}>
                    <span className="exam-blueprint-icon" aria-hidden="true">
                      <Icon name={{ fundamentals: 'stethoscope', adult: 'heart', 'maternal-child': 'baby', leadership: 'users' }[category.id]} size={20} />
                    </span>
                    <span className="exam-blueprint-copy">
                      <strong>{category.title}</strong>
                      <small>{category.available} of {category.questionCount} required questions available</small>
                    </span>
                    <span className="exam-blueprint-count">{category.questionCount}</span>
                  </div>
                )
              })}
            </div>
            <div className="exam-blueprint-summary">
              <span><Icon name="book" size={18} /> {PROMETRIC_EXAM_QUESTION_COUNT} questions</span>
              <span><Icon name="clock" size={18} /> 3 hours 15 minutes</span>
            </div>
            <div className="exam-package-grid" aria-label="Examination credit packages">
              {examPackages.map((examPackage) => (
                <article
                  className={`exam-package-card${examPackage.recommended ? ' recommended' : ''}`}
                  key={examPackage.id}
                >
                  {examPackage.recommended && <span className="exam-package-badge">RECOMMENDED</span>}
                  <h4>{examPackage.name}</h4>
                  <p className="exam-package-credits">{examPackage.credits} examination credit{examPackage.credits === 1 ? '' : 's'}</p>
                  <strong className="exam-package-price">{formatMoney(examPackage.amountMinor, examPackage.currency)}</strong>
                  <span className="exam-package-unit">{formatMoney(examPackage.effectivePriceMinor, examPackage.currency)} per test</span>
                  <span className="exam-package-savings">
                    {examPackage.savingsMinor > 0
                      ? `Save ${formatMoney(examPackage.savingsMinor, examPackage.currency)}`
                      : 'Individual test price'}
                  </span>
                  <button
                    className="primary exam-package-button"
                    onClick={() => handlePayForPackage(examPackage.id)}
                    disabled={!paymentsEnabled || paymentLoading}
                  >
                    {paymentLoading ? 'Preparing checkout…' : `Purchase ${examPackage.credits} credit${examPackage.credits === 1 ? '' : 's'}`}
                  </button>
                </article>
              ))}
            </div>
            <div className="checkout-assurance">
              <strong><Icon name="shield" size={18} /> Secure checkout by Paystack</strong>
              <span>Pay with supported Visa or Mastercard. Paystack handles card entry and any required OTP or 3D Secure verification. NIGRUM never stores your card details.</span>
              <span>All package prices and Paystack transactions are in USD. The amount shown above is the amount sent to checkout.</span>
              <small>Checkout for: {user.email}</small>
            </div>
            {!paymentsEnabled && <p className="exam-shortage-message" role="status">Online payments are not configured. Please contact the administrator.</p>}
            {prometricExamShortages.length > 0 && (
              <p className="exam-shortage-message" role="status">
                Add the missing questions to each category before purchasing this full-length exam.
              </p>
            )}
          </section>
        )}

        {viewMode === 'exam' && exam && examCompleted && (
          <section className="question-card results-card">
            <p className="eyebrow muted">{PROMETRIC_EXAM_NAME} results</p>
            <h3>{examScore} / {examQuestions.length} correct</h3>
            <div className="results-grid">
              <div><strong>{examQuestions.length ? Math.round((examScore / examQuestions.length) * 100) : 0}%</strong><span>Score</span></div>
              <div><strong>{examAnsweredCount}</strong><span>Answered</span></div>
              <div><strong>{examQuestions.length - examAnsweredCount}</strong><span>Unanswered</span></div>
              <div><strong>{Object.values(examReviewFlags).filter(Boolean).length}</strong><span>Flagged</span></div>
              <div><strong>{formatTime(examElapsedSeconds)}</strong><span>Time used</span></div>
            </div>
            {attemptSaveStatus === 'saved' && <p className="attempt-save-note success">Result saved to exam history.</p>}
            {attemptSaveStatus === 'error' && (
              <button className="secondary retry-save" onClick={finishExam}>Retry submitting result</button>
            )}
            <button className="primary" onClick={() => handleViewModeChange('exam')}>Buy more examination credits</button>
          </section>
        )}

        {viewMode === 'practice' && (
          <section className={`practice-allowance-banner${practiceUsage.reached ? ' is-exhausted' : ''}`}>
            <div className="practice-allowance-copy">
              {user?.role === 'admin' ? (
                <>
                  <p className="eyebrow muted">ADMINISTRATOR ACCESS</p>
                  <strong>Unlimited practice questions</strong>
                  <span>Your administrator account is exempt from the 20-question practice limit.</span>
                </>
              ) : (
                <>
                  <p className="eyebrow muted">FREE PRACTICE ALLOWANCE</p>
                  <strong>{practiceUsage.answeredCount} of {practiceUsage.limit} questions answered</strong>
                  <span>
                    {practiceUsage.reached
                            ? 'You’ve completed your free practice set. Continue your preparation with a full timed mock exam.'
                      : `${practiceUsage.remaining} free practice question${practiceUsage.remaining === 1 ? '' : 's'} remaining. Each question counts once, when first answered.`}
                  </span>
                  <div
                    className="progress-track practice-allowance-progress"
                    role="progressbar"
                    aria-label="Free practice questions used"
                    aria-valuenow={practiceUsage.answeredCount}
                    aria-valuemin="0"
                    aria-valuemax={practiceUsage.limit}
                  >
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min(100, (practiceUsage.answeredCount / practiceUsage.limit) * 100)}%` }}
                    />
                  </div>
                </>
              )}
            </div>
            {user?.role !== 'admin' && practiceUsage.reached && (
              <button className="primary" onClick={() => handleViewModeChange('exam')}>
                View examination bundles
                <Icon name="arrow" size={18} />
              </button>
            )}
          </section>
        )}

        {currentQuestion ? (
          <motion.section
            key={currentQuestion.id}
            className="question-card"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            <div className="question-meta">
              <span>Question {activeQuestionIndex + 1} of {viewMode === 'exam' ? examQuestions.length : filteredQuestions.length}</span>
              <span>{currentQuestion.category || currentQuestion.material}</span>
              {currentQuestion.studyTopic && <span>{currentQuestion.studyTopic}</span>}
              {currentQuestion.aiGenerated && <span className="review-badge">AI draft · review required</span>}
            </div>
            <div className="question-progress">
              <div className="progress-track" role="progressbar" aria-label="Exam question progress" aria-valuenow={viewMode === 'exam' ? examAnsweredCount : filteredAnsweredCount} aria-valuemin="0" aria-valuemax={viewMode === 'exam' ? examQuestions.length : filteredQuestions.length}>
                <motion.div
                  className="progress-fill"
                  initial={false}
                  animate={{ width: `${((viewMode === 'exam' ? examAnsweredCount : filteredAnsweredCount) / Math.max(1, viewMode === 'exam' ? examQuestions.length : filteredQuestions.length)) * 100}%` }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <span>{viewMode === 'exam' ? examAnsweredCount : filteredAnsweredCount} of {viewMode === 'exam' ? examQuestions.length : filteredQuestions.length} answered</span>
            </div>

            {viewMode === 'exam' && (
              <div className="exam-question-map" aria-label="Exam question navigator">
                {examQuestions.map((question, index) => {
                  const answered = examAnswers[question.id] !== undefined
                  const flagged = Boolean(examReviewFlags[question.id])
                  const stateClass = [
                    'question-jump',
                    answered ? 'answered' : 'unanswered',
                    flagged ? 'flagged' : '',
                    index === activeQuestionIndex ? 'current' : '',
                  ].filter(Boolean).join(' ')

                  return (
                    <button
                      key={question.id}
                      className={stateClass}
                      onClick={() => setActiveQuestionIndex(index)}
                      aria-label={`Go to question ${index + 1}${answered ? ', answered' : ', unanswered'}${flagged ? ', flagged for review' : ''}`}
                      aria-current={index === activeQuestionIndex ? 'step' : undefined}
                    >
                      {index + 1}
                    </button>
                  )
                })}
                <div className="exam-map-legend">
                  <span>{examAnsweredCount} answered</span>
                  <span>{examQuestions.length - examAnsweredCount} unanswered</span>
                </div>
              </div>
            )}

            <h3>{currentQuestion.question}</h3>

            <div className="answer-grid">
              {currentQuestion.options.map((option, index) => {
                const selectedIndex = viewMode === 'exam'
                  ? examAnswers[currentQuestion.id]
                  : selectedOptions[currentQuestion.id]
                const isCorrect = index === currentQuestion.correctIndex
                const isSelected = selectedIndex === index

                let buttonClass = 'answer-option'
                if (isSelected) buttonClass += ' selected'
                if (showAnswerFeedback && selectedIndex !== undefined) {
                  if (isCorrect) buttonClass += ' correct'
                  if (isSelected && !isCorrect) buttonClass += ' wrong'
                }

                return (
                  <motion.button
                    key={index}
                    className={buttonClass}
                    disabled={viewMode === 'exam'
                      ? examCompleted
                      : practiceAnswerPending || (
                        user?.role !== 'admin' &&
                        practiceUsage.remaining === 0 &&
                        selectedOptions[currentQuestion.id] === undefined
                      )}
                    aria-pressed={isSelected}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: index * 0.035 }}
                    whileTap={viewMode === 'exam' && examCompleted ? undefined : { scale: 0.99 }}
                    onClick={() => viewMode === 'exam'
                      ? handleExamAnswer(currentQuestion.id, index)
                      : handleOptionSelect(currentQuestion.id, index)}
                  >
                    <span>{String.fromCharCode(65 + index)}</span>
                    {option}
                  </motion.button>
                )
              })}
            </div>

                        {showAnswerFeedback && (
              <motion.div
                className="explanation-box"
                initial={{ opacity: 0, y: 7 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: 'easeOut' }}
              >
                <strong>Explanation:</strong> {currentQuestion.explanation}
                {currentQuestion.sourceEvidence && (
                  <p className="source-evidence"><strong>Source:</strong> “{currentQuestion.sourceEvidence}”</p>
                )}
              </motion.div>
            )}

            <div className="nav-row">
              <button
                className="secondary"
                disabled={activeQuestionIndex === 0}
                onClick={() => setActiveQuestionIndex((prev) => Math.max(prev - 1, 0))}
              >
                Previous
              </button>
              <div className="nav-actions">
                {viewMode === 'exam' && !examCompleted && (
                  <>
                    <button
                      className={examReviewFlags[currentQuestion.id] ? 'secondary flagged-toggle active' : 'secondary flagged-toggle'}
                      onClick={() => toggleExamReviewFlag(currentQuestion.id)}
                    >
                      {examReviewFlags[currentQuestion.id] ? 'Flagged for review' : 'Flag for review'}
                    </button>
                    <button className="secondary submit-exam" onClick={handleFinishExam}>Submit exam</button>
                  </>
                )}
                <button
                  className="secondary"
                  disabled={activeQuestionIndex >= (viewMode === 'exam' ? examQuestions.length : filteredQuestions.length) - 1}
                  onClick={() => setActiveQuestionIndex((prev) => Math.min(
                    prev + 1,
                    (viewMode === 'exam' ? examQuestions.length : filteredQuestions.length) - 1,
                  ))}
                >
                  Next
                </button>
              </div>
            </div>
          </motion.section>
        ) : viewMode === 'practice' && (
          <div className="empty-state-card">No questions are available yet. Upload a PDF to generate your first question set.</div>
        )}

        {viewMode === 'practice' && user.role === 'admin' && <section className="panel form-panel" ref={questionFormRef}>
          <h3>{editingQuestionId ? 'Edit objective question' : 'Add custom objective question'}</h3>
          {editingQuestionId && (
            <button
              type="button"
              className="secondary cancel-edit"
              onClick={() => {
                setEditingQuestionId(null)
                setManualForm(defaultForm)
              }}
            >
              Cancel editing
            </button>
          )}
          <form onSubmit={handleManualQuestionSubmit} className="manual-form">
            <div className="inline-row">
              <label>Examination category</label>
              <select
                value={manualForm.examinationCategory || 'prometric'}
                onChange={(e) => setManualForm((prev) => ({
                  ...prev,
                  examinationCategory: e.target.value,
                  category: null,
                }))}
              >
                <option value="prometric">Nurse Prometric CBT</option>
                <option value="nclex">NCLEX-RN</option>
                <option value="usmle">USMLE</option>
                <option value="plab">PLAB</option>
                <option value="ielts">IELTS</option>
                <option value="gre">GRE</option>
              </select>
            </div>
            {manualForm.examinationCategory === 'nclex' ? (
              <select
                value={manualForm.category || ''}
                onChange={(e) => setManualForm((prev) => ({ ...prev, category: e.target.value || null }))}
              >
                <option value="">Select NCLEX-RN subject category</option>
                <option>Safe and Effective Care Environment</option>
                <option>Health Promotion and Maintenance</option>
                <option>Psychosocial Integrity</option>
                <option>Physiological Integrity</option>
                <option>Clinical Judgment and Next Generation NCLEX (NGN)</option>
              </select>
            ) : (
              <select
                value={manualForm.category || ''}
                onChange={(e) => setManualForm((prev) => ({ ...prev, category: e.target.value || null }))}
              >
                <option value="">Select Prometric subject category</option>
                {learningCategories.map((category) => (
                  <option key={category.id} value={category.title}>{category.title}</option>
                ))}
              </select>
            )}
            <input
              type="text"
              placeholder="Study topic / material"
              value={manualForm.material || ''}
              onChange={(e) => setManualForm((prev) => ({ ...prev, material: e.target.value }))}
            />
            <textarea
              rows="3"
              placeholder="Question text"
              value={manualForm.question}
              onChange={(e) => setManualForm((prev) => ({ ...prev, question: e.target.value }))}
            />

            {manualForm.options.map((option, index) => (
              <div key={index} className="option-input-row">
                <label>{String.fromCharCode(65 + index)}</label>
                <input
                  type="text"
                  value={option}
                  onChange={(e) => {
                    const nextOptions = [...manualForm.options]
                    nextOptions[index] = e.target.value
                    setManualForm((prev) => ({ ...prev, options: nextOptions }))
                  }}
                />
              </div>
            ))}

            <div className="inline-row">
              <label>Correct answer</label>
              <select
                value={manualForm.correctIndex}
                onChange={(e) => setManualForm((prev) => ({ ...prev, correctIndex: Number(e.target.value) }))}
              >
                {manualForm.options.map((_, index) => (
                  <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>
                ))}
              </select>
            </div>

            <textarea
              rows="3"
              placeholder="Explanation"
              value={manualForm.explanation}
              onChange={(e) => setManualForm((prev) => ({ ...prev, explanation: e.target.value }))}
            />

            <button type="submit" className="primary">{editingQuestionId ? 'Update question' : 'Save question'}</button>
          </form>
        </section>}
          </motion.div>
        </AnimatePresence>
        <nav className="mobile-bottom-nav" aria-label="Quick navigation">
          {[
            { id: 'dashboard', label: 'Home', icon: 'home' },
            { id: 'practice', label: 'Practice', icon: 'target' },
            { id: 'mock-examinations', label: 'Mock exams', icon: 'clock' },
          ].map((item) => (
            <button
              className={viewMode === item.id || (item.id === 'mock-examinations' && (viewMode === 'exam' || viewMode === 'nclex' || viewMode === 'examination-detail')) ? 'active' : ''}
              key={item.id}
              onClick={() => handleViewModeChange(item.id)}
              aria-current={viewMode === item.id ? 'page' : undefined}
            >
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </button>
          ))}
          <button onClick={() => setMobileNavOpen(true)} aria-controls="main-sidebar" aria-label="Open all navigation options">
            <Icon name="settings" size={20} />
            <span>More</span>
          </button>
        </nav>
      </main>
    </div>
  )
}

export default App
