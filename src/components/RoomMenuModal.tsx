import React from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Flame,
  Home,
  LogOut,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button, Modal } from './ui';

interface RoomMenuModalProps {
  open: boolean;
  onClose: () => void;
  roomName: string;
  /** Leave out the code and the copy action when nobody else can join. */
  roomCode?: string;
  subtitle: string;
  copied: boolean;
  soundEnabled: boolean;
  fullscreen: boolean;
  onHotPlayer?: () => void;
  onRulebook?: () => void;
  onCopyInvite: () => void;
  onProfile: () => void;
  onToggleFullscreen: () => void;
  onToggleSound: () => void;
  onSettings: () => void;
  onRematch?: () => void;
  onReturnToLobby?: () => void;
  onLeave: () => void;
  onHome: () => void;
}

/** The three-bar menu of both match arenas. */
export const RoomMenuModal: React.FC<RoomMenuModalProps> = (props) => {
  const { open, onClose, roomCode, copied, soundEnabled, fullscreen } = props;
  const thenClose = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      ariaLabel="Room menu"
      title={props.roomName}
      subtitle={props.subtitle}
      size="sm"
      zLayer="overlay"
      bodyClassName="sb-menu"
    >
      {props.onRematch && (
        <Button variant="gold" className="sb-menu-full" onClick={thenClose(props.onRematch)} leftIcon={<Play />}>
          Rematch
        </Button>
      )}
      {roomCode && (
        <Button
          variant="primary"
          className="sb-menu-full"
          onClick={props.onCopyInvite}
          leftIcon={copied ? <Check /> : <Copy />}
        >
          {copied ? 'Invite link copied' : `Copy invite link, ${roomCode}`}
        </Button>
      )}
      {props.onHotPlayer && (
        <Button variant="secondary" onClick={thenClose(props.onHotPlayer)} leftIcon={<Flame color="#fb923c" />}>
          Hot Player
        </Button>
      )}
      {props.onRulebook && (
        <Button variant="secondary" onClick={thenClose(props.onRulebook)} leftIcon={<BookOpen />}>
          Rulebook
        </Button>
      )}
      <Button variant="secondary" onClick={thenClose(props.onProfile)} leftIcon={<User />}>
        Profile
      </Button>
      <Button variant="secondary" onClick={thenClose(props.onSettings)} leftIcon={<Settings />}>
        Settings
      </Button>
      <Button variant="secondary" onClick={props.onToggleSound} leftIcon={soundEnabled ? <Volume2 /> : <VolumeX />}>
        {soundEnabled ? 'Sound on' : 'Sound off'}
      </Button>
      <Button
        variant="secondary"
        data-fullscreen-toggle="true"
        onClick={props.onToggleFullscreen}
        leftIcon={fullscreen ? <Minimize2 /> : <Maximize2 />}
      >
        {fullscreen ? 'Exit full screen' : 'Full screen'}
      </Button>
      {props.onReturnToLobby && (
        <Button
          variant="secondary"
          className="sb-menu-full"
          onClick={thenClose(props.onReturnToLobby)}
          leftIcon={<RotateCcw />}
        >
          Return room to lobby
        </Button>
      )}
      <Button variant="secondary" onClick={thenClose(props.onHome)} leftIcon={<Home />}>
        Home
      </Button>
      <Button variant="danger" onClick={thenClose(props.onLeave)} leftIcon={<LogOut />}>
        Leave room
      </Button>
    </Modal>
  );
};
