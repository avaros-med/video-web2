import { useEffect, useRef } from 'react'
import { AudioTrack as IAudioTrack } from 'twilio-video'
import { useAppState } from '../../state'
import { releaseRemoteAudio, startRemoteAudio } from './remoteAudioPlayback'

interface AudioTrackProps {
    track: IAudioTrack
    /** The participant the track belongs to, so their tile can prompt for a tap. */
    participantSid?: string
}

export default function AudioTrack({ track, participantSid }: AudioTrackProps) {
    const { activeSinkId } = useAppState()
    const audioEl = useRef<HTMLAudioElement>()

    useEffect(() => {
        audioEl.current = track.attach()
        audioEl.current.setAttribute('data-cy-audio-track-name', track.name)
        document.body.appendChild(audioEl.current)
        // Autoplay alone does not start this element on iOS 27.0 to 27.2.
        startRemoteAudio(audioEl.current, participantSid)
        return () =>
            track.detach().forEach(el => {
                releaseRemoteAudio(el)
                el.remove()

                // This addresses a Chrome issue where the number of WebMediaPlayers is limited.
                // See: https://github.com/twilio/twilio-video.js/issues/1528
                el.srcObject = null
            })
    }, [track, participantSid])

    useEffect(() => {
        audioEl.current?.setSinkId?.(activeSinkId)
    }, [activeSinkId])

    return null
}
