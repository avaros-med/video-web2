import { diagnosticsService } from '../../services/diagnostics/diagnostics.service'

/*
 * Starts the audio element of a remote participant, and keeps trying when the
 * browser refuses.
 *
 * `track.attach()` returns an `<audio autoplay>` element and relies on the
 * browser to start it. On iOS 27.0 to 27.2 that no longer happens for an
 * element that is not visible on the page (WebKit bug 326969,
 * twilio-video.js issue #2269): a patient who is already in the room when the
 * doctor joins receives the doctor's audio but never plays it, and has to leave
 * and rejoin to hear anything.
 *
 * Calling `play()` ourselves is allowed without a tap while the page is
 * capturing the microphone or camera, which is the normal state in a visit. If
 * the browser still refuses (for example the phone has paused the microphone),
 * the element is remembered and started from the user's next tap or key press,
 * the first moment the browser is guaranteed to allow it.
 */

// Events that count as a user activation in Safari. `touchstart` and
// `pointerdown` do not, so `play()` from those handlers is still refused.
const GESTURE_EVENTS = ['click', 'touchend', 'keydown'] as const

type StartedBy = 'attach' | 'gesture'

const blockedElements = new Set<HTMLMediaElement>()
const trackedElements = new WeakSet<HTMLMediaElement>()
let isListeningForGesture = false

function handleGesture() {
    Array.from(blockedElements).forEach(el => play(el, 'gesture'))
}

function syncGestureListeners() {
    const shouldListen = blockedElements.size > 0
    if (shouldListen === isListeningForGesture) return
    isListeningForGesture = shouldListen
    GESTURE_EVENTS.forEach(eventName => {
        if (shouldListen) {
            // Capture phase: a control that stops propagation must not stop audio.
            document.addEventListener(eventName, handleGesture, true)
        } else {
            document.removeEventListener(eventName, handleGesture, true)
        }
    })
}

function handleStarted(el: HTMLMediaElement, startedBy: StartedBy) {
    // Only a start that follows a refusal is worth a line on the timeline.
    if (blockedElements.delete(el)) {
        diagnosticsService.log('audio-out', 'playback-started', {
            by: startedBy,
        })
        syncGestureListeners()
    }
}

function handleRefused(el: HTMLMediaElement, error: unknown) {
    // The element was detached while play() was pending, or it is playing after
    // all (autoplay won the race). Neither is a problem.
    if (!trackedElements.has(el) || !el.paused) return
    if (blockedElements.has(el)) return
    blockedElements.add(el)
    diagnosticsService.log('audio-out', 'playback-blocked', {
        error: (error as Error | undefined)?.name ?? String(error),
    })
    syncGestureListeners()
}

function play(el: HTMLMediaElement, startedBy: StartedBy) {
    let result: Promise<void> | undefined
    try {
        result = el.play()
    } catch (error) {
        handleRefused(el, error)
        return
    }
    // Very old browsers return nothing from play(); there is nothing to await.
    if (!result || typeof result.then !== 'function') return
    result.then(
        () => handleStarted(el, startedBy),
        error => handleRefused(el, error)
    )
}

/**
 * Starts a remote audio element that has just been attached and added to the page.
 */
export function startRemoteAudio(el: HTMLMediaElement): void {
    trackedElements.add(el)
    play(el, 'attach')
}

/**
 * Forgets an element that is being detached, so a pending refusal or a later
 * tap does not touch it.
 */
export function releaseRemoteAudio(el: HTMLMediaElement): void {
    trackedElements.delete(el)
    if (blockedElements.delete(el)) syncGestureListeners()
}

/** Number of remote audio elements currently waiting for a tap to start. */
export function getBlockedRemoteAudioCount(): number {
    return blockedElements.size
}
