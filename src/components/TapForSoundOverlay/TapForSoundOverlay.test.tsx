import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import TapForSoundOverlay, {
    TAP_FOR_SOUND_TITLE,
    tapForSoundMessage,
} from './TapForSoundOverlay'
import {
    releaseRemoteAudio,
    startRemoteAudio,
} from '../AudioTrack/remoteAudioPlayback'

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0))

const doctor = { sid: 'PA-doctor', identity: 'Dr Test_274477' } as any

function createAudio(play: jest.Mock) {
    const el = document.createElement('audio')
    el.play = play
    Object.defineProperty(el, 'paused', { get: () => true })
    return el
}

const notAllowed = () =>
    Object.assign(new Error('not allowed'), { name: 'NotAllowedError' })

describe('the TapForSoundOverlay component', () => {
    let el: HTMLAudioElement | undefined

    beforeEach(() => {
        jest.spyOn(console, 'info').mockImplementation(() => undefined)
    })

    afterEach(() => {
        if (el) releaseRemoteAudio(el)
        el = undefined
        jest.restoreAllMocks()
    })

    it('shows nothing while the audio is playing normally', async () => {
        el = createAudio(jest.fn(() => Promise.resolve()))
        startRemoteAudio(el, doctor.sid)
        await flushPromises()

        render(<TapForSoundOverlay participant={doctor} />)

        expect(screen.queryByText(TAP_FOR_SOUND_TITLE)).toBeNull()
    })

    it('appears when the browser refuses to start that participant, without the identity suffix', async () => {
        render(<TapForSoundOverlay participant={doctor} />)
        expect(screen.queryByText(TAP_FOR_SOUND_TITLE)).toBeNull()

        el = createAudio(jest.fn(() => Promise.reject(notAllowed())))
        await act(async () => {
            startRemoteAudio(el!, doctor.sid)
            await flushPromises()
        })

        expect(screen.getByText(TAP_FOR_SOUND_TITLE)).toBeTruthy()
        expect(screen.getByText(tapForSoundMessage('Dr Test'))).toBeTruthy()
    })

    it('stays hidden when a different participant is blocked', async () => {
        el = createAudio(jest.fn(() => Promise.reject(notAllowed())))
        startRemoteAudio(el, 'PA-someone-else')
        await flushPromises()

        render(<TapForSoundOverlay participant={doctor} />)

        expect(screen.queryByText(TAP_FOR_SOUND_TITLE)).toBeNull()
    })

    it('starts the audio on a tap, goes away, and does not pin the tile', async () => {
        const play = jest
            .fn()
            .mockImplementationOnce(() => Promise.reject(notAllowed()))
            .mockImplementation(() => Promise.resolve())
        el = createAudio(play)
        startRemoteAudio(el, doctor.sid)
        await flushPromises()
        const onTileClick = jest.fn()
        render(
            <div onClick={onTileClick}>
                <TapForSoundOverlay participant={doctor} />
            </div>
        )

        await act(async () => {
            fireEvent.click(screen.getByText(TAP_FOR_SOUND_TITLE))
            await flushPromises()
        })

        expect(play.mock.calls.length).toBeGreaterThanOrEqual(2)
        expect(screen.queryByText(TAP_FOR_SOUND_TITLE)).toBeNull()
        expect(onTileClick).not.toHaveBeenCalled()
    })

    it('shows only the icon and title on a small tile', async () => {
        el = createAudio(jest.fn(() => Promise.reject(notAllowed())))
        startRemoteAudio(el, doctor.sid)
        await flushPromises()

        render(<TapForSoundOverlay participant={doctor} compact />)

        expect(screen.getByText(TAP_FOR_SOUND_TITLE)).toBeTruthy()
        expect(screen.queryByText(tapForSoundMessage('Dr Test'))).toBeNull()
    })
})
