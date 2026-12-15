'use client';

import { useEffect, useRef, useState } from 'react';

export function useSpeaker() {
  const [playing, setPlaying] = useState('');
  const [failed, setFailed] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  function stop() {
    active.current?.abort();
    active.current = null;
    setPlaying('');
    setFailed(false);
  }
  async function speak(text: string, lang: string) {
    stop();
    if (playing === text) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setPlaying(text);
    const audio = new Audio();
    let url = '';
    function finish() {
      audio.pause();
      if (url) URL.revokeObjectURL(url);
      if (active.current === controller) {
        active.current = null;
        setPlaying('');
      }
    }
    signal.addEventListener('abort', finish, { once: true });
    try {
      const response = await fetch('/api/aitalk/text-speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang }),
        signal,
      });
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      signal.throwIfAborted();
      url = URL.createObjectURL(blob);
      audio.onended = finish;
      audio.onerror = () => {
        if (!signal.aborted) setFailed(true);
        finish();
      };
      audio.src = url;
      await audio.play();
    } catch {
      if (!signal.aborted) {
        setFailed(true);
        finish();
      }
    }
  }
  return { playing, failed, speak, stop };
}
