import { useEffect, useState } from 'react'
import {
    isRemoteAudioBlocked,
    subscribeToBlockedRemoteAudio,
} from '../../components/AudioTrack/remoteAudioPlayback'

/**
 * True while the browser has refused to start this participant's audio and it is
 * waiting for a tap (see remoteAudioPlayback).
 */
export default function useIsRemoteAudioBlocked(
    participantSid: string | undefined
): boolean {
    const [isBlocked, setIsBlocked] = useState(() =>
        participantSid ? isRemoteAudioBlocked(participantSid) : false
    )

    useEffect(() => {
        const update = () =>
            setIsBlocked(
                participantSid ? isRemoteAudioBlocked(participantSid) : false
            )
        update()
        return subscribeToBlockedRemoteAudio(update)
    }, [participantSid])

    return isBlocked
}
