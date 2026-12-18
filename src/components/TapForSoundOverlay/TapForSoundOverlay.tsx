import React from 'react'
import { makeStyles } from '@material-ui/core/styles'
import { Participant } from 'twilio-video'
import useIsRemoteAudioBlocked from '../../hooks/useIsRemoteAudioBlocked/useIsRemoteAudioBlocked'
import { resumeBlockedRemoteAudio } from '../AudioTrack/remoteAudioPlayback'

export const TAP_FOR_SOUND_TITLE = 'Tap to turn on sound'
export const tapForSoundMessage = (name: string) =>
    `You can't hear ${name} yet. Tap here to start the sound.`

const ICON_COLOR = '#0a5f93'

const useStyles = makeStyles({
    overlay: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        // Above the tile's name row and badges (z-index 2).
        zIndex: 3,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '14px',
        padding: '24px',
        border: 0,
        background: 'rgba(0, 0, 0, 0.72)',
        color: '#fff',
        fontFamily: 'inherit',
        textAlign: 'center',
        cursor: 'pointer',
    },
    compact: {
        gap: '4px',
        padding: '4px',
    },
    iconCircle: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        width: '84px',
        height: '84px',
        borderRadius: '50%',
        background: '#fff',
        '& .material-icons': {
            fontSize: '44px',
            color: ICON_COLOR,
        },
    },
    iconCircleCompact: {
        width: '32px',
        height: '32px',
        '& .material-icons': {
            fontSize: '20px',
        },
    },
    title: {
        fontSize: '22px',
        fontWeight: 700,
        lineHeight: 1.2,
    },
    titleCompact: {
        fontSize: '12px',
    },
    message: {
        maxWidth: '260px',
        fontSize: '14px',
        lineHeight: 1.4,
        color: '#e2e6ea',
    },
})

interface TapForSoundOverlayProps {
    participant: Participant
    /** For the small tiles of the participant strip: icon and title only. */
    compact?: boolean
}

/*
 * Covers a participant's tile while the browser has refused to start their audio
 * (iOS 27.0 to 27.2 does this to a patient who was in the room before the doctor;
 * see remoteAudioPlayback). A tap is the one thing that is always allowed to start
 * playback, so the whole tile becomes the button. It goes away by itself as soon
 * as the audio is playing.
 */
export default function TapForSoundOverlay({
    participant,
    compact,
}: TapForSoundOverlayProps) {
    const classes = useStyles()
    const isBlocked = useIsRemoteAudioBlocked(participant.sid)
    if (!isBlocked) return null

    // Identities carry a numeric suffix that makes them unique ("Name_123456").
    const name = participant.identity.replace(/_\d+$/, '')

    return (
        <button
            type="button"
            className={`${classes.overlay} ${compact ? classes.compact : ''}`}
            onClick={event => {
                // The tile underneath pins the participant on click; this tap is
                // only about sound.
                event.stopPropagation()
                resumeBlockedRemoteAudio()
            }}
            data-cy-tap-for-sound
        >
            <span
                className={`${classes.iconCircle} ${
                    compact ? classes.iconCircleCompact : ''
                }`}
                aria-hidden="true"
            >
                <i className="material-icons">volume_off</i>
            </span>
            <span
                className={`${classes.title} ${
                    compact ? classes.titleCompact : ''
                }`}
            >
                {TAP_FOR_SOUND_TITLE}
            </span>
            {!compact && (
                <span className={classes.message}>
                    {tapForSoundMessage(name)}
                </span>
            )}
        </button>
    )
}
