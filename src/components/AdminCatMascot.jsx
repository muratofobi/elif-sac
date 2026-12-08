import { useState, useEffect, useRef } from 'react';
import '../styles/adminCat.css';

const WELCOME_MESSAGE = "Hoş geldin Fıstıko! Nasılsın?";

const RANDOM_MESSAGES = [
  "Seni çok özledim! Hiç gelmeyeceksin sanmıştımm :(",
  "WOAW peçete getiriinn!! Bu projeyi görenlerin ağzının suyu akacak!",
  "yazılımcı adamdan bir mesajın var 'Tiramisyuuu' aramızda kalsın amaa sanırım sana aşık",
  "Küçük bir mola verip kahveni yudumlamayı unutma güzellik",
  "Detaylara verdiğin özen harika! Her projende kendini belli ediyor",
  "Hmmmm pisi bıyıklarıma çok güzel bir koku geliyorr.. Ah senin kokunmuş!",
  "Su içmeyi unutma Dostiko!",
  "Sporla ilgileniyor musun? vücudun harika görünüyor da...",
  "Kediler her şeyi becerir! Hadi Kızım!!",
  "Emeğine sağlık, her şey kusursuz görünüyor!"
];

const getViewportMetrics = () => {
  if (typeof window === 'undefined') {
    return { isMobile: false, avatarSize: 104, edgeMargin: 20, topThreshold: 190 };
  }
  const isMobile = window.innerWidth <= 768;
  return {
    isMobile,
    avatarSize: isMobile ? 68 : 104,
    edgeMargin: isMobile ? 14 : 24,
    topThreshold: isMobile ? 140 : 190
  };
};

export default function AdminCatMascot() {
  const [pos, setPos] = useState(() => {
    if (typeof window === 'undefined') return { x: 24, y: 24 };
    const { avatarSize, edgeMargin } = getViewportMetrics();
    return {
      x: window.innerWidth - avatarSize - edgeMargin,
      y: window.innerHeight - avatarSize - edgeMargin
    };
  });
  const [message, setMessage] = useState(WELCOME_MESSAGE);
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(true);
  const [showBubble, setShowBubble] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isPopping, setIsPopping] = useState(false);

  const dragOffset = useRef({ x: 0, y: 0 });
  const startPos = useRef({ x: 0, y: 0 });
  const movedRef = useRef(false);
  const hideTimerRef = useRef(null);

  const scheduleHide = () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setShowBubble(false), 9500);
  };

  const triggerRandomMessage = () => {
    setMessage((prev) => {
      const candidates = RANDOM_MESSAGES.filter((m) => m !== prev);
      return candidates[Math.floor(Math.random() * candidates.length)];
    });
    setShowBubble(true);
    setIsPopping(true);
    setTimeout(() => setIsPopping(false), 300);
    scheduleHide();
  };

  // Daktilo (harf harf yazma) animasyonu
  useEffect(() => {
    setDisplayedText('');
    setIsTyping(true);
    let index = 0;

    const typeInterval = setInterval(() => {
      index += 1;
      setDisplayedText(message.slice(0, index));

      if (index >= message.length) {
        clearInterval(typeInterval);
        setIsTyping(false);
      }
    }, 34);

    return () => clearInterval(typeInterval);
  }, [message]);

  // Açılışta ve her 1 dakikada bir yeni mesaj göster
  useEffect(() => {
    scheduleHide();
    const interval = setInterval(() => {
      triggerRandomMessage();
    }, 60000);

    return () => {
      clearInterval(interval);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  // Ekran boyutu değişirse kediyi yeni boyuta göre içeride tut
  useEffect(() => {
    const handleResize = () => {
      const { avatarSize, edgeMargin } = getViewportMetrics();
      setPos((prev) => ({
        x: Math.min(Math.max(edgeMargin, prev.x), window.innerWidth - avatarSize - edgeMargin),
        y: Math.min(Math.max(edgeMargin, prev.y), window.innerHeight - avatarSize - edgeMargin)
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    movedRef.current = false;
    startPos.current = { x: e.clientX, y: e.clientY };
    dragOffset.current = {
      x: e.clientX - pos.x,
      y: e.clientY - pos.y
    };
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startPos.current.x;
    const dy = e.clientY - startPos.current.y;

    if (Math.hypot(dx, dy) > 5) {
      movedRef.current = true;
    }

    const { avatarSize, edgeMargin } = getViewportMetrics();
    const nextX = Math.min(
      Math.max(edgeMargin, e.clientX - dragOffset.current.x),
      window.innerWidth - avatarSize - edgeMargin
    );
    const nextY = Math.min(
      Math.max(edgeMargin, e.clientY - dragOffset.current.y),
      window.innerHeight - avatarSize - edgeMargin
    );
    setPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    if (!movedRef.current) {
      triggerRandomMessage();
    }
  };

  const { isMobile, avatarSize, topThreshold } = getViewportMetrics();
  const isLeftHalf = typeof window !== 'undefined' && pos.x + avatarSize / 2 < window.innerWidth / 2;
  const isTopEdge = pos.y < topThreshold;

  // Balonun sürüklenen konuma göre ekran dışına taşmasını engelle
  const maxBubbleWidth =
    typeof window !== 'undefined'
      ? Math.min(
          isMobile ? 245 : 340,
          isLeftHalf ? window.innerWidth - pos.x - 16 : pos.x + avatarSize - 16
        )
      : 245;

  return (
    <div
      className={`cat-mascot-wrapper ${isDragging ? 'dragging' : ''}`}
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      title="Tıkla veya sürükle"
    >
      {showBubble && (
        <div
          className={`cat-speech-bubble ${isLeftHalf ? 'align-left' : 'align-right'} ${
            isTopEdge ? 'align-bottom' : 'align-top'
          }`}
          style={{ maxWidth: `${maxBubbleWidth}px` }}
        >
          <span>{displayedText}</span>
          <span className={`typewriter-cursor ${isTyping ? 'typing' : ''}`}>▌</span>
        </div>
      )}

      <div className={`cat-avatar ${isPopping ? 'pop' : ''}`}>
        <svg viewBox="0 0 64 64" fill="none">
          {/* Kulaklar */}
          <path d="M14 26L10 10L25 18Z" fill="#2B2623" />
          <path d="M50 26L54 10L39 18Z" fill="#2B2623" />
          <path d="M15 23L13 13L22 18Z" fill="#E8998D" />
          <path d="M49 23L51 13L42 18Z" fill="#E8998D" />
          {/* Kafa */}
          <ellipse cx="32" cy="36" rx="22" ry="19" fill="#2B2623" />
          {/* Gözler */}
          <circle cx="24" cy="34" r="3" fill="#FFF8F0" />
          <circle cx="40" cy="34" r="3" fill="#FFF8F0" />
          <circle cx="24.8" cy="33.2" r="1.2" fill="#2B2623" />
          <circle cx="40.8" cy="33.2" r="1.2" fill="#2B2623" />
          {/* Burun ve Ağız */}
          <path d="M30 39H34L32 41.5Z" fill="#E8998D" />
          <path
            d="M28 43.5C29.5 45 31 44.5 32 42.5C33 44.5 34.5 45 36 43.5"
            stroke="#FFF8F0"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Bıyıklar */}
          <path d="M10 36H17M10 40H17M47 36H54M47 40H54" stroke="#A39890" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}