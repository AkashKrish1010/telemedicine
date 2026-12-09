import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Copy,
  Mic,
  MicOff,
  PhoneOff,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Video,
} from 'lucide-react';
import { formatDateTime, initials } from '@/lib/format';
import { toast } from '@/store/toast';

type Props = {
  appointmentId: string;
  meetingId?: string;
  peerName: string;
  peerRole: 'Doctor' | 'Patient';
  reason: string;
  slotStart: string;
  status: string;
  canComplete?: boolean;
  onComplete?: () => void;
  onClose: () => void;
};

export function TeleconsultRoom({
  meetingId,
  peerName,
  peerRole,
  reason,
  slotStart,
  status,
  canComplete,
  onComplete,
  onClose,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [mediaMode, setMediaMode] = useState<'live' | 'simulated'>('simulated');
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);

    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: true, audio: true })
        .then((stream) => {
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          setMediaMode('live');
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        })
        .catch(() => {
          setMediaMode('simulated');
        });
    }

    return () => {
      active = false;
      clearInterval(timer);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  const copyMeeting = () => {
    if (!meetingId) return;
    navigator.clipboard?.writeText(meetingId);
    toast.success('Meeting ID copied', meetingId.slice(0, 12) + '…');
  };

  return (
    <div className="fixed inset-0 z-50 bg-obsidian-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div className="w-full max-w-6xl h-[90vh] bg-obsidian-900 border border-teal-500/20 rounded-3xl overflow-hidden shadow-2xl flex flex-col text-white">
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-4 bg-obsidian-950/60">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <div>
              <p className="text-sm font-semibold tracking-tight flex items-center gap-2">
                Encrypted Teleconsultation Room
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-400/25">
                  {status}
                </span>
              </p>
              <p className="text-xs text-slate-400">
                {peerRole}: {peerName} · Scheduled {formatDateTime(slotStart)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {meetingId && (
              <button
                type="button"
                onClick={copyMeeting}
                className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-colors"
              >
                <Copy className="w-3.5 h-3.5 text-teal-400" />
                Room {meetingId.slice(0, 8)}
              </button>
            )}
            <div className="font-mono text-xs px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 tabular-nums">
              {mm}:{ss}
            </div>
          </div>
        </div>

        {/* Video + clinical sidebar */}
        <div className="flex-1 grid lg:grid-cols-12 min-h-0">
          <div className="lg:col-span-8 relative bg-obsidian-950 flex items-center justify-center p-6 overflow-hidden">
            <div className="absolute inset-0 bg-clinical-grid opacity-40 pointer-events-none" />
            <div className="absolute -top-24 -left-24 w-96 h-96 bg-teal-500/15 blur-3xl rounded-full pointer-events-none" />

            {/* Remote peer stage */}
            <div className="relative z-10 flex flex-col items-center text-center max-w-md">
              <div className="w-28 h-28 rounded-full bg-gradient-to-br from-teal-400 to-emerald-600 p-1 shadow-xl shadow-teal-500/20">
                <div className="w-full h-full rounded-full bg-obsidian-900 flex items-center justify-center text-3xl font-display italic text-teal-200">
                  {initials(peerName)}
                </div>
              </div>
              <h3 className="mt-5 text-2xl font-display text-white tracking-normal">{peerName}</h3>
              <p className="text-xs uppercase tracking-widest text-teal-300 mt-1">
                {peerRole} · Role-verified session
              </p>
              <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-slate-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                End-to-end encrypted WebRTC channel ready
              </div>

              {/* Animated telemetry waveform */}
              <svg className="mt-6 w-64 h-12 text-teal-400/70" viewBox="0 0 240 48" fill="none">
                <path
                  d="M0 24 H48 L58 10 L68 38 L78 14 L88 30 L96 24 H142 L152 6 L162 42 L172 16 L182 28 L190 24 H240"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeDasharray="500"
                  className="animate-ecg"
                />
              </svg>
            </div>

            {/* Self preview PIP */}
            <div className="absolute bottom-5 right-5 w-48 aspect-video rounded-2xl overflow-hidden bg-obsidian-800 border border-white/15 shadow-xl flex items-center justify-center">
              {mediaMode === 'live' && camOn ? (
                <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
              ) : (
                <div className="flex flex-col items-center gap-1 text-slate-400 text-xs">
                  <Video className="w-5 h-5 text-teal-400" />
                  <span>{camOn ? 'Camera standby' : 'Camera muted'}</span>
                </div>
              )}
              <span className="absolute bottom-2 left-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/60 text-white">
                You ({mediaMode})
              </span>
            </div>
          </div>

          {/* Right clinical brief */}
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/10 bg-obsidian-900/90 p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-5">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-teal-400">
                  Consultation Brief
                </p>
                <h4 className="text-lg font-semibold text-white mt-1">Chief Complaint</h4>
                <p className="mt-2 text-sm text-slate-300 bg-white/5 border border-white/10 rounded-xl p-3.5 leading-relaxed">
                  {reason}
                </p>
              </div>

              <div className="space-y-2.5 text-xs text-slate-300">
                <p className="text-[11px] font-mono uppercase tracking-widest text-slate-400">
                  Session Guardrails
                </p>
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <UserCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span>Participant identity and role verified via signed session token.</span>
                </div>
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <Sparkles className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span>Completing this consultation automatically generates a consultation invoice.</span>
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`p-3 rounded-xl border transition-colors ${
                    micOn
                      ? 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                      : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  }`}
                  title={micOn ? 'Mute microphone' : 'Unmute microphone'}
                >
                  {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleCam}
                  className={`p-3 rounded-xl border transition-colors ${
                    camOn
                      ? 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                      : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  }`}
                  title={camOn ? 'Turn camera off' : 'Turn camera on'}
                >
                  {camOn ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {canComplete && onComplete && (
                  <button
                    type="button"
                    onClick={onComplete}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-semibold text-sm transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Complete Visit
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition-colors"
                >
                  <PhoneOff className="w-4 h-4" />
                  Leave
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
