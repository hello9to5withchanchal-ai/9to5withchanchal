import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  Copy,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Send,
  User,
  Video,
  VideoOff,
} from 'lucide-react';
import { API_BASE, apiRequest, getAdminToken, getUserToken } from '../api/client';

interface RoomInfo {
  room_code: string;
  booking_id: number;
  service_name: string;
  status: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  candidate_name: string;
  host_name: string;
  brand_name: string;
  is_admin: boolean;
  within_window?: boolean;
  window_message?: string;
}

interface ChatMessage {
  id: string;
  name: string;
  role: string;
  text: string;
  time: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function getWsUrl(
  roomCode: string,
  clientId: string,
  name: string,
  role: string,
  token?: string | null
): string {
  const params = new URLSearchParams({ client_id: clientId, name, role });
  if (token) {
    params.set('token', token);
  }
  const qs = params.toString();
  if (API_BASE) {
    const wsBase = API_BASE.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
    return `${wsBase}/ws/meet/${encodeURIComponent(roomCode)}?${qs}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/meet/${encodeURIComponent(roomCode)}?${qs}`;
}

export function MeetRoomPage() {
  const { roomCode = '' } = useParams();

  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);

  const [joined, setJoined] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const [peerConnected, setPeerConnected] = useState(false);
  const [peerName, setPeerName] = useState<string>('');
  const [peerMedia, setPeerMedia] = useState<{ mic: boolean; cam: boolean }>({
    mic: true,
    cam: true,
  });
  const [connectionState, setConnectionState] = useState<string>('waiting');

  const [chatOpen, setChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [callEnded, setCallEnded] = useState(false);
  const chatOpenRef = useRef(false);

  useEffect(() => {
    chatOpenRef.current = chatOpen;
    if (chatOpen) setUnreadCount(0);
  }, [chatOpen]);

  useEffect(() => {
    if (!joined) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [joined]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const clientIdRef = useRef<string>(`u_${Math.random().toString(36).slice(2, 10)}`);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const targetPeerIdRef = useRef<string | null>(null);

  // 1. Load room metadata
  useEffect(() => {
    (async () => {
      try {
        const info = await apiRequest<RoomInfo>(`/api/meet/${encodeURIComponent(roomCode)}`);
        setRoomInfo(info);
        setDisplayName(info.is_admin ? info.host_name : info.candidate_name);
      } catch (err) {
        setRoomError(err instanceof Error ? err.message : 'Unable to load meeting room.');
      } finally {
        setLoadingRoom(false);
      }
    })();
  }, [roomCode]);

  // 2. Acquire preview media in lobby
  const startLocalPreview = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setMediaNotice(null);
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
        localStreamRef.current = audioOnly;
        setCamOn(false);
        setMediaNotice('Camera unavailable — audio-only mode active.');
      } catch {
        localStreamRef.current = null;
        setMicOn(false);
        setCamOn(false);
        setMediaNotice('Camera & microphone unavailable — joined in listen & chat mode.');
      }
    }
  }, []);

  useEffect(() => {
    if (!roomInfo || roomError) return;
    startLocalPreview();
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
      wsRef.current?.close();
    };
  }, [roomInfo, roomError, startLocalPreview]);

  // Re-attach local stream whenever video element mounts between lobby and call
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current && !screenSharing) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [joined, screenSharing]);

  const createPeerConnection = useCallback((remotePeerId: string) => {
    if (pcRef.current) {
      pcRef.current.close();
    }
    targetPeerIdRef.current = remotePeerId;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((t) => remoteStream.addTrack(t));
      if (!event.streams[0] && event.track) {
        remoteStream.addTrack(event.track);
      }
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'ice-candidate',
            target: remotePeerId,
            payload: event.candidate.toJSON(),
          })
        );
      }
    };

    pc.onconnectionstatechange = () => {
      setConnectionState(pc.connectionState);
    };

    return pc;
  }, []);

  const joinCall = () => {
    if (!roomInfo) return;
    setJoined(true);
    setConnectionState('connecting');

    const role = roomInfo.is_admin ? 'host' : 'candidate';
    const wsToken = roomInfo.is_admin
      ? getAdminToken() || getUserToken()
      : getUserToken() || getAdminToken();
    const ws = new WebSocket(
      getWsUrl(roomCode, clientIdRef.current, displayName || 'Participant', role, wsToken)
    );
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'media-state',
          mic: micOn,
          cam: camOn,
          screen: false,
        })
      );
    };

    ws.onmessage = async (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === 'room-state') {
        const peers = msg.peers as { client_id: string; name: string; role: string }[];
        if (peers.length > 0) {
          setPeerName(peers[0].name);
          setPeerConnected(true);
        }
      } else if (msg.type === 'peer-joined') {
        setPeerName(msg.name);
        setPeerConnected(true);
        const pc = createPeerConnection(msg.client_id);
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        ws.send(
          JSON.stringify({
            type: 'offer',
            target: msg.client_id,
            payload: offer,
          })
        );
        ws.send(
          JSON.stringify({
            type: 'media-state',
            mic: micOn,
            cam: camOn,
            screen: screenSharing,
          })
        );
      } else if (msg.type === 'offer') {
        setPeerName(msg.name || 'Participant');
        setPeerConnected(true);
        const pc = createPeerConnection(msg.from);
        await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
        for (const cand of pendingIceRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        }
        pendingIceRef.current = [];
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        ws.send(
          JSON.stringify({
            type: 'answer',
            target: msg.from,
            payload: answer,
          })
        );
      } else if (msg.type === 'answer') {
        const pc = pcRef.current;
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
          for (const cand of pendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
          pendingIceRef.current = [];
        }
      } else if (msg.type === 'ice-candidate') {
        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.payload));
        } else {
          pendingIceRef.current.push(msg.payload);
        }
      } else if (msg.type === 'media-state') {
        setPeerMedia({ mic: Boolean(msg.mic), cam: Boolean(msg.cam) });
      } else if (msg.type === 'chat') {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}_${Math.random()}`,
            name: msg.name,
            role: msg.role,
            text: msg.text,
            time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        if (!chatOpenRef.current) {
          setUnreadCount((c) => c + 1);
        }
      } else if (msg.type === 'peer-left') {
        setPeerConnected(false);
        setConnectionState('waiting');
        pcRef.current?.close();
        pcRef.current = null;
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = null;
        }
      }
    };
  };

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'media-state', mic: next, cam: camOn, screen: screenSharing })
      );
    }
  };

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'media-state', mic: micOn, cam: next, screen: screenSharing })
      );
    }
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) {
        await sender.replaceTrack(camTrack);
      }
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      screenStreamRef.current = displayStream;
      setScreenSharing(true);

      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(screenTrack);
      } else if (pcRef.current && targetPeerIdRef.current) {
        pcRef.current.addTrack(screenTrack, displayStream);
        const offer = await pcRef.current.createOffer();
        await pcRef.current.setLocalDescription(offer);
        wsRef.current?.send(
          JSON.stringify({ type: 'offer', target: targetPeerIdRef.current, payload: offer })
        );
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = displayStream;
      }

      screenTrack.onended = () => {
        setScreenSharing(false);
        const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
        const vSender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
        if (vSender && camTrack) {
          vSender.replaceTrack(camTrack);
        }
        if (localVideoRef.current && localStreamRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
        }
      };
    } catch {
      // User cancelled screen share prompt
    }
  };

  const leaveCall = () => {
    wsRef.current?.close();
    pcRef.current?.close();
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    setJoined(false);
    setPeerConnected(false);
    setConnectionState('waiting');
    setCallEnded(true);
  };

  const sendChat = (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'chat', text: chatInput.trim() }));
    setChatInput('');
  };

  const copyRoomLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loadingRoom) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0B142A] text-sm font-medium text-white/85">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-[var(--gold)]" />
        <span>Preparing 9to5withChanchal Live Meet Room...</span>
      </div>
    );
  }

  if (roomError || !roomInfo) {
    const needsSignIn = (roomError || '').toLowerCase().includes('sign in');
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ivory)] p-4">
        <div className="max-w-md rounded-2xl border border-[var(--border)] bg-white p-8 text-center shadow-xl">
          <h1 className="font-display text-2xl font-bold text-[var(--navy)]">
            {needsSignIn ? 'Sign In Required' : 'Meeting Room Unavailable'}
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {roomError || 'This meeting room could not be found.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {needsSignIn && (
              <Link
                to="/login"
                className="inline-flex rounded-xl bg-[var(--navy)] px-6 py-3 text-xs font-bold text-white hover:bg-[var(--navy-light)]"
              >
                Sign In to Account
              </Link>
            )}
            <Link
              to="/"
              className={`inline-flex rounded-xl px-6 py-3 text-xs font-bold ${
                needsSignIn
                  ? 'border border-[var(--border)] bg-white text-[var(--navy)]'
                  : 'bg-[var(--navy)] text-white hover:bg-[var(--navy-light)]'
              }`}
            >
              Back to Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // POST-CALL SUMMARY / FEEDBACK SCREEN
  if (callEnded && !joined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B142A] px-4 py-10 text-white">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#101C3A] p-8 text-center shadow-2xl">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--gold)]/15 text-[var(--gold)]">
            <Check size={28} />
          </div>
          <h1 className="font-display text-2xl font-semibold">You left the session</h1>
          <p className="mt-2 text-xs leading-relaxed text-white/75">
            {roomInfo.service_name} with {roomInfo.is_admin ? roomInfo.candidate_name : roomInfo.host_name}. Hope your session was valuable!
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setCallEnded(false)}
              className="w-full cursor-pointer rounded-xl bg-[var(--gold)] px-5 py-3 text-xs font-extrabold text-[var(--navy)] transition hover:brightness-105"
            >
              Rejoin Meeting Room
            </button>
            {!roomInfo.is_admin && (
              <Link
                to="/#reviews"
                className="inline-flex w-full items-center justify-center rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/15"
              >
                Share Your Feedback →
              </Link>
            )}
            <Link
              to={roomInfo.is_admin ? '/admin' : '/account'}
              className="inline-flex w-full items-center justify-center rounded-xl border border-white/10 px-5 py-2.5 text-xs font-semibold text-white/75 hover:bg-white/5 hover:text-white"
            >
              ← Back to {roomInfo.is_admin ? 'Admin Dashboard' : 'My Account'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // PRE-JOIN LOBBY
  if (!joined) {
    return (
      <div className="min-h-screen bg-[#0B142A] px-4 py-8 text-white">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-[2px] text-[var(--gold)]">
                {roomInfo.brand_name} · LIVE VIDEO SESSION
              </div>
              <h1 className="font-display mt-1 text-3xl font-bold">{roomInfo.service_name}</h1>
              <p className="mt-1 text-xs text-white/70">
                {roomInfo.slot_date} · {roomInfo.start_time} – {roomInfo.end_time} (
                {roomInfo.duration_minutes} mins)
              </p>
            </div>
            <Link
              to={roomInfo.is_admin ? '/admin' : '/account'}
              className="rounded-xl border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
            >
              ← {roomInfo.is_admin ? 'Back to Admin' : 'Back to Account'}
            </Link>
          </div>

          <div className="grid grid-cols-1 items-center gap-8 rounded-3xl border border-white/10 bg-[#101C3A] p-6 shadow-2xl md:grid-cols-[1.2fr_0.8fr] md:p-8">
            <div>
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-[#070E1E]">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${camOn ? 'block' : 'hidden'}`}
                />
                {!camOn && (
                  <div className="flex h-full w-full flex-col items-center justify-center text-white/65">
                    <User size={44} />
                    <span className="mt-2 text-xs">Camera is off</span>
                  </div>
                )}

                <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-3">
                  <button
                    type="button"
                    onClick={toggleMic}
                    aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
                    className={`cursor-pointer rounded-full p-3 transition ${
                      micOn ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-red-600 text-white'
                    }`}
                    title={micOn ? 'Mute mic' : 'Unmute mic'}
                  >
                    {micOn ? <Mic size={18} /> : <MicOff size={18} />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleCam}
                    aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
                    className={`cursor-pointer rounded-full p-3 transition ${
                      camOn ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-red-600 text-white'
                    }`}
                    title={camOn ? 'Turn camera off' : 'Turn camera on'}
                  >
                    {camOn ? <Video size={18} /> : <VideoOff size={18} />}
                  </button>
                </div>
              </div>
              {mediaNotice && (
                <p className="mt-2 text-xs text-amber-300">{mediaNotice}</p>
              )}
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs">
                <div className="text-[var(--gold)]">Session Details</div>
                <div className="mt-1 font-bold">
                  Host: {roomInfo.host_name} · Candidate: {roomInfo.candidate_name}
                </div>
                <div className="mt-1 text-white/70">Booking Status: {roomInfo.status}</div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-white/85">
                  Your Display Name
                </label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none focus:border-[var(--gold)]"
                />
              </div>

              {roomInfo.within_window === false && roomInfo.window_message && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs text-amber-200">
                  {roomInfo.window_message}
                </div>
              )}

              <button
                type="button"
                disabled={roomInfo.within_window === false}
                onClick={joinCall}
                className="w-full cursor-pointer rounded-xl bg-[var(--gold)] px-6 py-3.5 text-sm font-extrabold text-[var(--navy)] shadow-lg transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {roomInfo.within_window === false
                  ? 'Room Opens 15 Mins Before Session'
                  : 'Join Live Session Now →'}
              </button>

              <button
                type="button"
                onClick={copyRoomLink}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                {copiedLink ? 'Meet Link Copied!' : 'Copy Meet Room Link'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LIVE IN-CALL ROOM
  return (
    <div className="flex h-screen flex-col bg-[#070E1E] text-white">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0B142A] px-4 py-3 md:px-6">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--gold)]">{roomInfo.brand_name} Live Meet</div>
          <div className="truncate text-sm font-bold">
            {roomInfo.service_name} · {roomInfo.slot_date} {roomInfo.start_time}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono-num rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white">
            {formatTimer(elapsedSeconds)}
          </span>
          <span
            className={`hidden rounded-full px-3 py-1 text-[11px] font-bold sm:inline-flex ${
              peerConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
            }`}
          >
            {peerConnected
              ? `Connected · ${peerName}`
              : 'Waiting for participant...'}
          </span>
          <button
            type="button"
            onClick={copyRoomLink}
            className="hidden cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10 md:inline-flex"
          >
            {copiedLink ? <Check size={13} /> : <Copy size={13} />}
            {copiedLink ? 'Copied' : 'Invite Link'}
          </button>
        </div>
      </header>

      {/* Main Stage + Optional Chat */}
      <div className="flex flex-1 overflow-hidden">
        <div className="relative flex flex-1 items-center justify-center p-3 sm:p-4">
          {/* Remote Video */}
          <div className="relative h-full w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-[#101C3A]">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`h-full w-full object-contain ${peerConnected ? 'block' : 'hidden'}`}
            />
            {!peerConnected && (
              <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                <div className="mb-4 grid h-20 w-20 place-items-center rounded-2xl border border-[var(--gold)]/30 bg-[var(--gold)]/10 text-[var(--gold)]">
                  <Video size={32} />
                </div>
                <h2 className="font-display text-2xl font-bold">
                  Waiting for {roomInfo.is_admin ? roomInfo.candidate_name : roomInfo.host_name} to join
                </h2>
                <p className="mt-2 max-w-md text-xs text-white/70">
                  Share the Meet room link if needed. Video and audio will connect automatically as
                  soon as both participants are inside.
                </p>
                <span className="mt-3 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/80">
                  Status: {connectionState}
                </span>
              </div>
            )}

            {peerConnected && (
              <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm">
                <span>{peerName}</span>
                {!peerMedia.mic && <MicOff size={13} className="text-red-400" />}
                {!peerMedia.cam && <VideoOff size={13} className="text-amber-300" />}
              </div>
            )}
          </div>

          {/* Local PiP Video */}
          <div className="absolute bottom-6 right-6 h-28 w-40 overflow-hidden rounded-2xl border-2 border-[var(--gold)]/55 bg-[#070E1E] shadow-2xl md:h-40 md:w-56">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${camOn || screenSharing ? 'block' : 'hidden'}`}
            />
            {!camOn && !screenSharing && (
              <div className="flex h-full w-full flex-col items-center justify-center text-xs text-white/65">
                <User size={24} />
                <span className="mt-1">You (Cam Off)</span>
              </div>
            )}
            <div className="absolute bottom-1.5 left-2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-semibold">
              {displayName} {screenSharing ? '(Screen)' : '(You)'}
            </div>
          </div>
        </div>

        {/* Live Chat Drawer */}
        {chatOpen && (
          <aside className="flex w-80 flex-col border-l border-white/10 bg-[#0E1833]">
            <div className="border-b border-white/10 px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--gold)]">
              Session Chat
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              {chatMessages.length === 0 ? (
                <p className="text-center text-white/55">
                  Share links, resume feedback notes, or messages here.
                </p>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id} className="rounded-xl bg-white/10 p-3">
                    <div className="mb-1 flex justify-between text-[10px] text-[var(--gold)]">
                      <span className="font-bold">{m.name}</span>
                      <span className="text-white/55">{m.time}</span>
                    </div>
                    <div className="break-words text-white">{m.text}</div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={sendChat} className="flex gap-2 border-t border-white/10 p-3">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 rounded-xl bg-white/10 px-3.5 py-2 text-xs text-white outline-none focus:ring-1 focus:ring-[var(--gold)]"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[var(--gold)] p-2 text-[var(--navy)]"
                aria-label="Send message"
              >
                <Send size={14} />
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* Bottom Controls */}
      <footer className="flex items-center justify-center gap-3 border-t border-white/10 bg-[#0B142A] px-4 py-3.5">
        <button
          type="button"
          onClick={toggleMic}
          aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
          className={`cursor-pointer rounded-full p-3.5 transition ${
            micOn ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-red-600 text-white'
          }`}
          title={micOn ? 'Mute' : 'Unmute'}
        >
          {micOn ? <Mic size={19} /> : <MicOff size={19} />}
        </button>

        <button
          type="button"
          onClick={toggleCam}
          aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
          className={`cursor-pointer rounded-full p-3.5 transition ${
            camOn ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-red-600 text-white'
          }`}
          title={camOn ? 'Camera Off' : 'Camera On'}
        >
          {camOn ? <Video size={19} /> : <VideoOff size={19} />}
        </button>

        <button
          type="button"
          onClick={toggleScreenShare}
          aria-label={screenSharing ? 'Stop screen share' : 'Share screen'}
          className={`cursor-pointer rounded-full p-3.5 transition ${
            screenSharing ? 'bg-emerald-600 text-white' : 'bg-white/15 text-white hover:bg-white/25'
          }`}
          title={screenSharing ? 'Stop Screen Share' : 'Share Screen (Resume/Notes)'}
        >
          <MonitorUp size={19} />
        </button>

        <button
          type="button"
          onClick={() => setChatOpen((p) => !p)}
          aria-label="Toggle session chat"
          className={`relative cursor-pointer rounded-full p-3.5 transition ${
            chatOpen ? 'bg-[var(--gold)] text-[var(--navy)]' : 'bg-white/15 text-white hover:bg-white/25'
          }`}
          title="Toggle Session Chat"
        >
          <MessageSquare size={19} />
          {!chatOpen && unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--gold)] px-1 text-[10px] font-extrabold text-[var(--navy)]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={leaveCall}
          className="ml-2 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-xs font-bold text-white hover:bg-red-700"
        >
          <PhoneOff size={17} /> Leave
        </button>
      </footer>
    </div>
  );
}
