import { createStyles, makeStyles, Theme } from '@material-ui/core/styles'
import clsx from 'clsx'
import React from 'react'
import {
    LocalAudioTrack,
    LocalVideoTrack,
    Participant,
    RemoteAudioTrack,
    RemoteVideoTrack,
} from 'twilio-video'

import Typography from '@material-ui/core/Typography'
import ScreenShareIcon from '../../icons/ScreenShareIcon'
import AudioLevelIndicator from '../AudioLevelIndicator/AudioLevelIndicator'
import NetworkQualityLevel from '../NetworkQualityLevel/NetworkQualityLevel'
import PinIcon from './PinIcon/PinIcon'

import Colors from '../../colors'
import useIsTrackSwitchedOff from '../../hooks/useIsTrackSwitchedOff/useIsTrackSwitchedOff'
import useParticipantIsReconnecting from '../../hooks/useParticipantIsReconnecting/useParticipantIsReconnecting'
import usePublications from '../../hooks/usePublications/usePublications'
import useTrack from '../../hooks/useTrack/useTrack'
import { useAppState } from '../../state'
import { Avatar } from '../UI/Avatar'
import { ParticipantInfoMenu } from './ParticipantInfoMenu'
import { useIsSpeaking } from './useAudioVolume'
import useTileAudioAlert from '../../hooks/useTileAudioAlert/useTileAudioAlert'
import { TONE_COLORS } from '../MediaAlertCallout/MediaAlertCallout'
import useIsTrackMuted from '../../hooks/useIsTrackMuted/useIsTrackMuted'
import MutedBadge from '../MutedBadge/MutedBadge'
import TapForSoundOverlay from '../TapForSoundOverlay/TapForSoundOverlay'

const borderWidth = 2

const useStyles = makeStyles((theme: Theme) =>
    createStyles({
        container: {
            isolation: 'isolate',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            height: 0,
            overflow: 'hidden',
            marginBottom: '0.5em',
            '& video': {
                objectFit: 'contain !important',
            },
            borderRadius: '4px',
            border: `${theme.participantBorderWidth}px solid rgb(245, 248, 255)`,
            paddingTop: `calc(${(9 / 16) * 100}% - ${
                theme.participantBorderWidth
            }px)`,
            background: '#333333',
            [theme.breakpoints.down('sm')]: {
                height: theme.sidebarMobileHeight,
                width: `${(theme.sidebarMobileHeight * 16) / 9}px`,
                marginRight: '8px',
                marginBottom: '0',
                fontSize: '12px',
                paddingTop: `${theme.sidebarMobileHeight - 2}px`,
            },
        },
        innerContainer: {
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
        },
        infoContainer: {
            position: 'absolute',
            zIndex: 2,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: '100%',
            width: '100%',
            background: 'transparent',
            top: 0,
            border: `4px solid black`,
            transition: 'border 0.5s ease',

            '&.is-speaking': {
                borderColor: `${Colors.BLUE}`,
            },
        },
        avatarContainer: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#333333',
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            zIndex: 1,
            [theme.breakpoints.down('sm')]: {
                '& svg': {
                    transform: 'scale(0.7)',
                },
            },
        },
        reconnectingContainer: {
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(40, 42, 43, 0.75)',
            zIndex: 1,
        },
        screenShareIconContainer: {
            background: 'rgba(0, 0, 0, 0.5)',
            padding: '0.18em 0.3em',
            marginRight: '0.3em',
            display: 'flex',
            '& path': {
                fill: 'white',
            },
        },
        identity: {
            background: 'rgba(0, 0, 0, 0.5)',
            color: 'white',
            padding: '0.18em 0.3em 0.18em 0',
            margin: 0,
            display: 'flex',
            alignItems: 'center',
        },
        infoRowBottom: {
            display: 'flex',
            justifyContent: 'space-between',
            position: 'absolute',
            bottom: 0,
            left: 0,
        },
        typography: {
            color: 'white',
            [theme.breakpoints.down('sm')]: {
                fontSize: '0.75rem',
            },
        },
        identityNoIcon: {
            paddingLeft: '0.4em',
        },
        hideParticipant: {
            display: 'none',
        },
        cursorPointer: {
            cursor: 'pointer',
        },
        galleryView: {
            border: `${theme.participantBorderWidth}px solid ${theme.galleryViewBackgroundColor}`,
            borderRadius: '8px',
            [theme.breakpoints.down('sm')]: {
                position: 'relative',
                width: '100%',
                height: '100%',
                padding: '0',
                fontSize: '12px',
                margin: '0',
                '& video': {
                    objectFit: 'cover !important',
                },
            },
        },
        dominantSpeaker: {
            border: `solid ${borderWidth}px #7BEAA5`,
        },
        audioAlertError: {
            outline: `2px solid ${TONE_COLORS.error}`,
            outlineOffset: '-2px',
        },
        audioAlertInfo: {
            outline: `2px solid ${TONE_COLORS.info}`,
            outlineOffset: '-2px',
        },
        audioAlertBadge: {
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            color: 'white',
            fontSize: '13px',
            fontWeight: 600,
            padding: '0.18em 0.6em',
            '& .material-icons': {
                fontSize: '16px',
            },
        },
    })
)

interface ParticipantInfoProps {
    participant: Participant
    children: React.ReactNode
    onClick?: () => void
    isSelected?: boolean
    isLocalParticipant?: boolean
    hideParticipant?: boolean
    isDominantSpeaker?: boolean
}

export default function ParticipantInfo({
    participant,
    onClick,
    isSelected,
    children,
    isLocalParticipant,
    hideParticipant,
    isDominantSpeaker,
}: ParticipantInfoProps) {
    const publications = usePublications(participant)

    const audioPublication = publications.find(p => p.kind === 'audio')
    const videoPublication = publications.find(
        p => !p.trackName.includes('screen') && p.kind === 'video'
    )

    const isVideoEnabled = Boolean(videoPublication)
    const isScreenShareEnabled = publications.find(p =>
        p.trackName.includes('screen')
    )

    const videoTrack = useTrack(videoPublication)
    const isVideoSwitchedOff = useIsTrackSwitchedOff(
        videoTrack as LocalVideoTrack | RemoteVideoTrack
    )

    const audioTrack = useTrack(audioPublication) as
        | LocalAudioTrack
        | RemoteAudioTrack
        | undefined
    const isSpeaking = useIsSpeaking(audioTrack)
    // Deliberately muted (the track is disabled). A muted person's own choice wins
    // over a device problem report: there is nothing for them to fix.
    const isMuted = useIsTrackMuted(audioTrack)
    const isParticipantReconnecting = useParticipantIsReconnecting(participant)
    const audioAlert = useTileAudioAlert(participant, isLocalParticipant)

    const { isGalleryViewActive } = useAppState()

    const classes = useStyles()

    return (
        <div
            className={clsx(classes.container, {
                [classes.hideParticipant]: hideParticipant,
                [classes.cursorPointer]: Boolean(onClick),
                [classes.dominantSpeaker]: isDominantSpeaker,
                [classes.galleryView]: isGalleryViewActive,
                [classes.audioAlertError]:
                    !isMuted && audioAlert?.tone === 'error',
                [classes.audioAlertInfo]:
                    !isMuted && audioAlert?.tone === 'info',
            })}
            onClick={onClick}
            data-cy-participant={participant.identity}
        >
            <div
                className={`${classes.infoContainer} ${
                    isSpeaking ? 'is-speaking' : ''
                }`}
            >
                <NetworkQualityLevel participant={participant} />
                <div className={classes.infoRowBottom}>
                    {isMuted && <MutedBadge compact />}
                    {!isMuted && audioAlert && (
                        <span
                            className={classes.audioAlertBadge}
                            style={{ background: TONE_COLORS[audioAlert.tone] }}
                            data-cy-audio-alert-badge
                        >
                            <i className="material-icons">{audioAlert.icon}</i>
                            {audioAlert.label}
                        </span>
                    )}
                    {isScreenShareEnabled && (
                        <span className={classes.screenShareIconContainer}>
                            <ScreenShareIcon />
                        </span>
                    )}
                    <ParticipantInfoMenu
                        participantId={participant.sid}
                        isLocalParticipant={isLocalParticipant}
                    >
                        <span className={classes.identity}>
                            {!isMuted && (
                                <AudioLevelIndicator audioTrack={audioTrack} />
                            )}
                            <Typography
                                variant="body1"
                                className={clsx(classes.typography, {
                                    [classes.identityNoIcon]: isMuted,
                                })}
                                component="span"
                            >
                                {participant.identity}
                                {isLocalParticipant && ' (You)'}
                            </Typography>
                        </span>
                    </ParticipantInfoMenu>
                </div>
                <div>{isSelected && <PinIcon />}</div>
            </div>
            <div className={classes.innerContainer}>
                {(!isVideoEnabled || isVideoSwitchedOff) && (
                    <div className={classes.avatarContainer}>
                        <Avatar intent="lg" name={participant.identity} />
                    </div>
                )}
                {isParticipantReconnecting && (
                    <div className={classes.reconnectingContainer}>
                        <Typography
                            variant="body1"
                            className={classes.typography}
                        >
                            Reconnecting...
                        </Typography>
                    </div>
                )}
                {children}
            </div>
            {!isLocalParticipant && (
                <TapForSoundOverlay
                    participant={participant}
                    compact={!isGalleryViewActive}
                />
            )}
        </div>
    )
}
