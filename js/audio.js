let koreanVoice = null;

function resolveKoreanVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  // Priorizar voces nativas de alta calidad en iOS/macOS (ej. Yuna)
  koreanVoice =
    voices.find((v) => v.lang === 'ko-KR' && v.localService) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ko')) ||
    null;

  return koreanVoice;
}

if ('speechSynthesis' in window) {
  resolveKoreanVoice();
  window.speechSynthesis.onvoiceschanged = () => {
    resolveKoreanVoice();
  };
}

export function speakKorean(text, rate = 0.95) {
  if (!text || !('speechSynthesis' in window)) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    utterance.rate = rate;
    utterance.pitch = 1.0;

    const voice = koreanVoice || resolveKoreanVoice();
    if (voice) {
      utterance.voice = voice;
    }

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn('Error en síntesis de voz:', err);
  }
}