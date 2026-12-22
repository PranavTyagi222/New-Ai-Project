/**
 * FinWise AI — Onboarding Controller
 *
 * Drop this once inside the authenticated part of the app. It renders:
 *   • Welcome modal (new users)
 *   • TourSpotlight overlay (during active tour)
 *   • Completion modal (after tour finishes)
 *
 * It reads/writes state through OnboardingContext only — no props needed.
 */
import { useOnboarding } from '../contexts/OnboardingContext'
import { useAuth } from '../contexts/AuthContext'
import WelcomeModal from './WelcomeModal'
import TourSpotlight from './TourSpotlight'
import CompletionModal from './CompletionModal'

export default function OnboardingController() {
  const { user } = useAuth()
  const {
    progress,
    showWelcome,
    showCompletion,
    tourActive,
    tourSteps,
    tourIndex,
    currentStep,
    handleWelcomeStartTour,
    handleWelcomeExplore,
    handleWelcomeLater,
    nextStep,
    prevStep,
    skipTour,
    closeTour,
    setShowCompletion,
  } = useOnboarding()

  if (!user || !progress) return null

  return (
    <>
      {/* Welcome modal — shown once to new users */}
      {showWelcome && (
        <WelcomeModal
          onStartTour={handleWelcomeStartTour}
          onExplore={handleWelcomeExplore}
          onLater={handleWelcomeLater}
        />
      )}

      {/* Active tour spotlight */}
      {tourActive && currentStep && (
        <TourSpotlight
          step={currentStep}
          stepIndex={tourIndex}
          totalSteps={tourSteps.length}
          onNext={nextStep}
          onPrev={prevStep}
          onSkip={skipTour}
          onClose={closeTour}
        />
      )}

      {/* Completion screen */}
      {showCompletion && (
        <CompletionModal
          progress={progress}
          onClose={() => setShowCompletion(false)}
        />
      )}
    </>
  )
}
