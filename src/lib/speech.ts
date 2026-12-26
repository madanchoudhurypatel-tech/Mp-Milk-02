import type { Language } from '../types';

export function speakWelcomeGreeting(farmerName: string, lang: Language): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const cleanName = farmerName.trim() || 'Madan Patel';
    const text =
      lang === 'hi'
        ? `नमस्ते ${cleanName} जी, MP Milk डेयरी ऐप में आपका स्वागत है।`
        : `Namaste ${cleanName} ji, welcome to MP Milk dairy app.`;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.rate = 0.95;
    utterance.pitch = 1;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
