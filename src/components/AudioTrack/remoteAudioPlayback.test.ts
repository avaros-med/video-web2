import { diagnosticsService } from '../../services/diagnostics/diagnostics.service'
import {
    getBlockedRemoteAudioCount,
    isRemoteAudioBlocked,
    releaseRemoteAudio,
    resumeBlockedRemoteAudio,
    startRemoteAudio,
    subscribeToBlockedRemoteAudio,
} from './remoteAudioPlayback'

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0))

function createAudio(play: jest.Mock, paused = true) {
    const el = document.createElement('audio')
    el.play = play
    Object.defineProperty(el, 'paused', {
        configurable: true,
        get: () => paused,
    })
    return el
}

const notAllowed = () =>
    Object.assign(new Error('not allowed'), { name: 'NotAllowedError' })

const eventNames = () =>
    diagnosticsService
        .getEvents()
        .map(event => `${event.category}:${event.name}`)

describe('remote audio playback', () => {
    const elements: HTMLMediaElement[] = []
    const track = (el: HTMLMediaElement) => {
        elements.push(el)
        return el
    }

    beforeEach(() => {
        diagnosticsService.clear()
        jest.spyOn(console, 'info').mockImplementation(() => undefined)
    })

    afterEach(() => {
        elements.splice(0).forEach(releaseRemoteAudio)
        jest.restoreAllMocks()
    })

    it('plays the element as soon as it is attached, without waiting for autoplay', async () => {
        const play = jest.fn(() => Promise.resolve())
        startRemoteAudio(track(createAudio(play)))
        await flushPromises()

        expect(play).toHaveBeenCalledTimes(1)
        expect(getBlockedRemoteAudioCount()).toBe(0)
        // A normal start is not worth a line on the timeline.
        expect(eventNames()).toEqual([])
    })

    it('records a refusal and starts the audio on the next tap', async () => {
        const play = jest
            .fn()
            .mockImplementationOnce(() => Promise.reject(notAllowed()))
            .mockImplementation(() => Promise.resolve())
        startRemoteAudio(track(createAudio(play)))
        await flushPromises()

        expect(getBlockedRemoteAudioCount()).toBe(1)
        expect(eventNames()).toEqual(['audio-out:playback-blocked'])
        expect(diagnosticsService.getEvents()[0].data).toEqual({
            error: 'NotAllowedError',
        })

        document.body.dispatchEvent(new Event('touchend', { bubbles: true }))
        await flushPromises()

        expect(play).toHaveBeenCalledTimes(2)
        expect(getBlockedRemoteAudioCount()).toBe(0)
        expect(eventNames()).toEqual([
            'audio-out:playback-blocked',
            'audio-out:playback-started',
        ])
        expect(diagnosticsService.getEvents()[1].data).toEqual({
            by: 'gesture',
        })
    })

    it('keeps waiting, and logs the refusal once, when a tap is refused too', async () => {
        const play = jest.fn(() => Promise.reject(notAllowed()))
        startRemoteAudio(track(createAudio(play)))
        await flushPromises()

        document.body.dispatchEvent(new Event('click', { bubbles: true }))
        await flushPromises()

        expect(play).toHaveBeenCalledTimes(2)
        expect(getBlockedRemoteAudioCount()).toBe(1)
        expect(eventNames()).toEqual(['audio-out:playback-blocked'])
    })

    it('stops listening for taps once nothing is blocked', async () => {
        const play = jest
            .fn()
            .mockImplementationOnce(() => Promise.reject(notAllowed()))
            .mockImplementation(() => Promise.resolve())
        startRemoteAudio(track(createAudio(play)))
        await flushPromises()
        document.body.dispatchEvent(new Event('click', { bubbles: true }))
        await flushPromises()

        document.body.dispatchEvent(new Event('click', { bubbles: true }))
        await flushPromises()

        expect(play).toHaveBeenCalledTimes(2)
    })

    it('ignores a rejection when the element is playing anyway', async () => {
        const play = jest.fn(() => Promise.reject(new Error('AbortError')))
        startRemoteAudio(track(createAudio(play, false)))
        await flushPromises()

        expect(getBlockedRemoteAudioCount()).toBe(0)
        expect(eventNames()).toEqual([])
    })

    it('ignores a rejection that arrives after the element was released', async () => {
        const play = jest.fn(() => Promise.reject(notAllowed()))
        const el = createAudio(play)
        startRemoteAudio(el)
        releaseRemoteAudio(el)
        await flushPromises()

        expect(getBlockedRemoteAudioCount()).toBe(0)
        expect(eventNames()).toEqual([])
    })

    it('does not touch a blocked element after it is released', async () => {
        const play = jest.fn(() => Promise.reject(notAllowed()))
        const el = createAudio(play)
        startRemoteAudio(el)
        await flushPromises()
        releaseRemoteAudio(el)

        document.body.dispatchEvent(new Event('click', { bubbles: true }))
        await flushPromises()

        expect(play).toHaveBeenCalledTimes(1)
        expect(getBlockedRemoteAudioCount()).toBe(0)
    })

    it('copes with a browser whose play() returns nothing or throws', async () => {
        startRemoteAudio(track(createAudio(jest.fn(() => undefined))))
        const throwing = jest.fn(() => {
            throw notAllowed()
        })
        startRemoteAudio(track(createAudio(throwing)))
        await flushPromises()

        expect(getBlockedRemoteAudioCount()).toBe(1)
    })

    it('counts refusals in the visit summary', async () => {
        const play = jest.fn(() => Promise.reject(notAllowed()))
        startRemoteAudio(track(createAudio(play)))
        await flushPromises()

        expect(diagnosticsService.getSummary()).toContain(
            'Audio play blocked: 1'
        )
    })

    it('reports which participant is blocked and tells subscribers when that changes', async () => {
        const play = jest
            .fn()
            .mockImplementationOnce(() => Promise.reject(notAllowed()))
            .mockImplementation(() => Promise.resolve())
        const listener = jest.fn()
        const unsubscribe = subscribeToBlockedRemoteAudio(listener)

        startRemoteAudio(track(createAudio(play)), 'PA-doctor')
        await flushPromises()

        expect(isRemoteAudioBlocked('PA-doctor')).toBe(true)
        expect(isRemoteAudioBlocked('PA-someone-else')).toBe(false)
        expect(listener).toHaveBeenCalledTimes(1)

        resumeBlockedRemoteAudio()
        await flushPromises()

        expect(isRemoteAudioBlocked('PA-doctor')).toBe(false)
        expect(listener).toHaveBeenCalledTimes(2)

        unsubscribe()
    })

    it('tells subscribers when a blocked element is released', async () => {
        const el = createAudio(jest.fn(() => Promise.reject(notAllowed())))
        startRemoteAudio(el, 'PA-doctor')
        await flushPromises()
        const listener = jest.fn()
        const unsubscribe = subscribeToBlockedRemoteAudio(listener)

        releaseRemoteAudio(el)

        expect(isRemoteAudioBlocked('PA-doctor')).toBe(false)
        expect(listener).toHaveBeenCalledTimes(1)
        unsubscribe()
    })
})
