'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

import { Button } from '@/components/ui/button';

// Web Speech API's SpeechRecognition is not in the standard TS DOM lib and
// has genuinely inconsistent browser support — best in Chrome-based
// browsers (Chrome, Edge, Opera, Chromium-based Brave); Firefox and Safari
// have little to no support as of this writing. This is a real platform
// constraint, not a shortcut: we feature-detect at runtime via
// `window.SpeechRecognition`/`window.webkitSpeechRecognition` and degrade to
// a disabled button with an explanatory tooltip when neither exists, rather
// than crash or silently no-op.
interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}
interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}
interface SpeechRecognitionEventLike extends Event {
  results: SpeechRecognitionResultListLike;
}
interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * A microphone toggle that transcribes speech (via the browser's native
 * Web Speech API — no external API, runs entirely client-side) and reports
 * the final transcript through `onTranscript`. Renders a disabled button
 * with an explanatory tooltip when the browser doesn't support it at all.
 */
export function VoiceInputButton({
  onTranscript,
  label = 'Voice input',
}: {
  onTranscript: (text: string) => void;
  label?: string;
}) {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setSupported(getSpeechRecognitionConstructor() !== null);
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setSupported(false);
      return;
    }

    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      const transcript = last?.[0]?.transcript;
      if (transcript) onTranscript(transcript.trim());
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }

  if (!supported) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        disabled
        title="Voice input isn't supported in this browser — support is best in Chrome-based browsers (Chrome, Edge, Opera)."
        aria-label="Voice input not supported in this browser"
      >
        <MicOff className="size-4" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant={listening ? 'default' : 'outline'}
      size="icon"
      onClick={toggleListening}
      title={
        listening
          ? 'Stop voice input'
          : `${label} — best support in Chrome-based browsers (Chrome, Edge, Opera).`
      }
      aria-label={listening ? 'Stop voice input' : label}
      aria-pressed={listening}
    >
      <Mic className="size-4" />
    </Button>
  );
}
