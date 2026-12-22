/**
 * FinWise AI — Onboarding Context
 *
 * Manages the complete lifecycle of the first-time user guidance system:
 * - Loads / saves progress from the backend onboarding API
 * - Controls the welcome modal, guided tour and completion screen
 * - Provides helpers for the Help Library page and contextual help icons
 */
import {
  createContext, useContext, useState, useEffect, useCallback, useRef,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { onboardingAPI } from '../services/api'
import { useAuth } from './AuthContext'
import { TOUR_STEPS, stepsForModule } from '../onboarding/tourSteps'

const OnboardingContext = createContext(null)

export function OnboardingProvider({ children }) {
  const { user, initialized } = useAuth()
  const navigate = useNavigate()

  // ── Remote state ──────────────────────────────────────────────────────────
  const [progress, setProgress] = useState(null)   // null = loading
  const [loadError, setLoadError] = useState(false)

  // ── Tour state ────────────────────────────────────────────────────────────
  const [tourSteps, setTourSteps] = useState([])
  const [tourIndex, setTourIndex] = useState(0)
  const [tourActive, setTourActive] = useState(false)
  const [tourModule, setTourModule] = useState(null)   // null = full tour

  // ── UI state ──────────────────────────────────────────────────────────────
  const [showWelcome, setShowWelcome] = useState(false)
  const [showCompletion, setShowCompletion] = useState(false)

  // Ref to avoid stale closure in navigation effect
  const tourActiveRef = useRef(false)
  tourActiveRef.current = tourActive

  // ── Load progress on mount ────────────────────────────────────────────────
  useEffect(() => {
    if (!initialized || !user) {
      setProgress(null)
      return
    }
    onboardingAPI.get()
      .then(p => {
        setProgress(p)
        // Show the welcome modal automatically for a brand-new user
        if (!p.welcome_seen) {
          setShowWelcome(true)
        }
      })
      .catch(() => {
        setLoadError(true)
        setProgress({ welcome_seen: true, tour_completed: false, completed_modules: [], skipped_modules: [] })
      })
  }, [user, initialized])

  // ── Helpers ───────────────────────────────────────────────────────────────
  const refreshProgress = useCallback(async () => {
    if (!user) return
    try {
      const p = await onboardingAPI.get()
      setProgress(p)
      return p
    } catch { /* silently ignore */ }
  }, [user])

  const saveProgress = useCallback(async (updates) => {
    if (!user) return
    try {
      const p = await onboardingAPI.update(updates)
      setProgress(p)
    } catch { /* silently ignore */ }
  }, [user])

  const isModuleCompleted = useCallback((module) =>
    progress?.completed_modules?.includes(module) ?? false, [progress])

  const isModuleSkipped = useCallback((module) =>
    progress?.skipped_modules?.includes(module) ?? false, [progress])

  // ── Welcome modal actions ─────────────────────────────────────────────────
  const handleWelcomeStartTour = useCallback(async () => {
    setShowWelcome(false)
    await saveProgress({ welcome_seen: true })
    startFullTour()
  }, [saveProgress]) // eslint-disable-line

  const handleWelcomeExplore = useCallback(async () => {
    setShowWelcome(false)
    await saveProgress({ welcome_seen: true })
  }, [saveProgress])

  const handleWelcomeLater = useCallback(async () => {
    setShowWelcome(false)
    // Don't mark welcome_seen yet — it will reappear on next login
  }, [])

  // ── Tour control ──────────────────────────────────────────────────────────
  const startFullTour = useCallback(() => {
    setTourSteps(TOUR_STEPS)
    setTourIndex(0)
    setTourModule(null)
    setTourActive(true)
    // Navigate to first step's route
    navigate(TOUR_STEPS[0].route)
    saveProgress({ welcome_seen: true, last_step_key: TOUR_STEPS[0].key })
  }, [navigate, saveProgress])

  const startModuleTour = useCallback((moduleKey) => {
    const steps = stepsForModule(moduleKey)
    if (!steps.length) return
    setTourSteps(steps)
    setTourIndex(0)
    setTourModule(moduleKey)
    setTourActive(true)
    navigate(steps[0].route)
    saveProgress({ last_step_key: steps[0].key })
  }, [navigate, saveProgress])

  const goToStep = useCallback((idx, steps, currentModule) => {
    if (!steps || idx < 0 || idx >= steps.length) return
    const step = steps[idx]
    setTourIndex(idx)
    saveProgress({ last_step_key: step.key })
    // Navigate when needed
    if (step.route) {
      navigate(step.route)
    }
  }, [navigate, saveProgress])

  const nextStep = useCallback(() => {
    const nextIdx = tourIndex + 1
    if (nextIdx >= tourSteps.length) {
      // Tour finished
      completeTour()
    } else {
      goToStep(nextIdx, tourSteps, tourModule)
    }
  }, [tourIndex, tourSteps, tourModule, goToStep]) // eslint-disable-line

  const prevStep = useCallback(() => {
    if (tourIndex > 0) goToStep(tourIndex - 1, tourSteps, tourModule)
  }, [tourIndex, tourSteps, tourModule, goToStep])

  const skipTour = useCallback(async () => {
    setTourActive(false)
    if (tourModule) {
      await onboardingAPI.skipModule(tourModule).catch(() => {})
    } else {
      await saveProgress({ tour_completed: true })
    }
    await refreshProgress()
  }, [tourModule, saveProgress, refreshProgress])

  const closeTour = useCallback(() => {
    setTourActive(false)
  }, [])

  const completeTour = useCallback(async () => {
    setTourActive(false)
    if (tourModule) {
      await onboardingAPI.completeModule(tourModule).catch(() => {})
    } else {
      await saveProgress({ tour_completed: true })
      setShowCompletion(true)
    }
    await refreshProgress()
  }, [tourModule, saveProgress, refreshProgress])

  const restartModuleTour = useCallback(async (moduleKey) => {
    await onboardingAPI.restartModule(moduleKey).catch(() => {})
    await refreshProgress()
    startModuleTour(moduleKey)
  }, [startModuleTour, refreshProgress])

  const resetAll = useCallback(async () => {
    await onboardingAPI.resetAll().catch(() => {})
    await refreshProgress()
    setShowWelcome(true)
  }, [refreshProgress])

  // ── Current step ──────────────────────────────────────────────────────────
  const currentStep = tourActive && tourSteps.length ? tourSteps[tourIndex] : null

  const value = {
    // State
    progress,
    loadError,
    showWelcome,
    showCompletion,
    tourActive,
    tourSteps,
    tourIndex,
    tourModule,
    currentStep,
    // Computed
    isModuleCompleted,
    isModuleSkipped,
    completedCount: progress?.completed_modules?.length ?? 0,
    // Welcome actions
    handleWelcomeStartTour,
    handleWelcomeExplore,
    handleWelcomeLater,
    // Tour control
    startFullTour,
    startModuleTour,
    nextStep,
    prevStep,
    skipTour,
    closeTour,
    completeTour,
    restartModuleTour,
    resetAll,
    // State setters
    setShowWelcome,
    setShowCompletion,
    // Utils
    refreshProgress,
  }

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  )
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext)
  if (!ctx) throw new Error('useOnboarding must be used inside OnboardingProvider')
  return ctx
}
