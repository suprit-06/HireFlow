import { useCallback, useEffect, useRef, useState } from 'react';

interface Recognizer {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: (event: {results: ArrayLike<{0: {transcript: string}}>}) => void;
  onerror: (event: {error: string}) => void;
  onend: () => void;
  start(): void;
  stop(): void;
  abort(): void;
}
type Constructor = new () => Recognizer;
function speechInput() {
  const browser = window as Window & {SpeechRecognition?: Constructor; webkitSpeechRecognition?: Constructor};
  return browser.SpeechRecognition || browser.webkitSpeechRecognition;
}

export default function useVoice() {
  const [canListen, setCanListen] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState('');
  const mic = useRef<Recognizer | null>(null);
  const playback = useRef<SpeechSynthesisUtterance | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const silence = useCallback(() => {
    if (playback.current) {
      playback.current = null;
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, []);

  const stop = useCallback(() => {
    const active = mic.current;
    if (!active || timer.current !== undefined) return;
    // Allow the last recognition result to arrive after the button is released.
    timer.current = window.setTimeout(() => {
      if (mic.current === active) {
        active.onend();
        active.abort();
      }
    }, 4000);
    active.stop();
  }, []);

  useEffect(() => {
    setCanListen(!!speechInput() && window.isSecureContext);
    setCanSpeak(!!window.speechSynthesis && !!window.SpeechSynthesisUtterance);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('blur', stop);
      clearTimeout(timer.current);
      const active = mic.current;
      mic.current = null;
      active?.abort();
      silence();
    };
  }, [silence, stop]);

  function play(text: string) {
    if (!canSpeak || mic.current) return;
    silence();
    setNotice('');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.98;
    playback.current = utterance;
    utterance.onend = () => {
      if (playback.current !== utterance) return;
      playback.current = null;
      setSpeaking(false);
    };
    utterance.onerror = () => {
      if (playback.current !== utterance) return;
      playback.current = null;
      setSpeaking(false);
      setNotice('Voice playback unavailable. Read the question or try replay.');
    };
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function listen(draft: string, update: (text: string) => void) {
    const Speech = speechInput();
    if (!Speech || mic.current) return;
    silence();
    setNotice('');
    const active = new Speech();
    mic.current = active;
    active.lang = 'en-US';
    active.continuous = true;
    active.interimResults = true;
    let heard = false;
    active.onresult = event => {
      if (mic.current !== active) return;
      const speech = Array.from(event.results, result => result[0].transcript.trim()).join(' ').trim();
      if (speech) {
        heard = true;
        update([draft.trim(), speech].filter(Boolean).join(' '));
      }
    };
    active.onerror = event => {
      if (mic.current !== active) return;
      setNotice(event.error === 'not-allowed'
        ? 'Microphone access blocked. Allow it in browser settings or type your answer.'
        : 'Speech recognition unavailable. Check your microphone or type your answer.');
      active.onend();
    };
    active.onend = () => {
      if (mic.current !== active) return;
      clearTimeout(timer.current);
      timer.current = undefined;
      mic.current = null;
      setListening(false);
      if (!heard) setNotice(current => current || 'No speech detected. Hold the mic while speaking or type below.');
    };
    setListening(true);
    try { active.start(); }
    catch { active.onerror({error: 'unavailable'}); }
  }

  return { canListen, canSpeak, speaking, listening, notice, listen, stop, play, silence,
    clearNotice: () => setNotice('') };
}
