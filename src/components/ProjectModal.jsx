import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

import '../styles/ProjectModal.css';

function ProjectModal() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);

  // ── GALERİ SLIDER HAFIZASI ──
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const [stageOffsetX, setStageOffsetX] = useState(0);

  // ── TAM EKRAN ZOOM / LIGHTBOX HAFIZASI ──
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [lbDragOffsetX, setLbDragOffsetX] = useState(0);

  // Normal modal sürükleme referansları
  const stageStartRef = useRef({ x: 0, y: 0 });
  const stageSwipingRef = useRef(false);
  const didStageSwipeRef = useRef(false);

  // Lightbox sürükleme / pan referansları
  const lbStartRef = useRef({ x: 0, y: 0 });
  const panStartRef = useRef({ x: 0, y: 0 });
  const lbPointerActiveRef = useRef(false);
  const didPanRef = useRef(false);

  useEffect(() => {
    setCurrentImgIndex(0);
    setStageOffsetX(0);
    setIsLightboxOpen(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });

    const fetchProjectDetails = async () => {
      setLoading(true);
      try {
        const docRef = doc(db, 'projects', id);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setProject({ id: docSnap.id, ...docSnap.data() });
        } else {
          setProject(null);
        }
      } catch (error) {
        console.error('Proje detayı çekilirken hata:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProjectDetails();
  }, [id]);

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setLbDragOffsetX(0);
  }, [currentImgIndex, isLightboxOpen]);

  const imagesToDisplay =
    project?.imageUrls && project.imageUrls.length > 0
      ? project.imageUrls
      : project?.imageUrl
      ? [project.imageUrl]
      : [];

  const nextImage = useCallback(() => {
    if (imagesToDisplay.length <= 1) return;
    setCurrentImgIndex((prev) => (prev === imagesToDisplay.length - 1 ? 0 : prev + 1));
  }, [imagesToDisplay.length]);

  const prevImage = useCallback(() => {
    if (imagesToDisplay.length <= 1) return;
    setCurrentImgIndex((prev) => (prev === 0 ? imagesToDisplay.length - 1 : prev - 1));
  }, [imagesToDisplay.length]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isLightboxOpen) {
          setIsLightboxOpen(false);
        } else {
          navigate(-1);
        }
      }
      if (e.key === 'ArrowRight') nextImage();
      if (e.key === 'ArrowLeft') prevImage();
      if (isLightboxOpen && (e.key === '+' || e.key === '=')) {
        setZoom((z) => Math.min(3.5, Number((z + 0.4).toFixed(2))));
      }
      if (isLightboxOpen && e.key === '-') {
        setZoom((z) => {
          const next = Math.max(1, Number((z - 0.4).toFixed(2)));
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, navigate, nextImage, prevImage]);

  const handleBackdropClick = (e) => {
    if (e.target.classList.contains('modal-backdrop')) {
      navigate(-1);
    }
  };

  // ── NORMAL EKRAN SAĞA / SOLA KAYDIRMA (TOUCH + MOUSE) ──
  const handleStagePointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    stageSwipingRef.current = true;
    didStageSwipeRef.current = false;
    stageStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleStagePointerMove = (e) => {
    if (!stageSwipingRef.current) return;
    const dx = e.clientX - stageStartRef.current.x;
    const dy = e.clientY - stageStartRef.current.y;

    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      didStageSwipeRef.current = true;
      if (imagesToDisplay.length > 1) {
        setStageOffsetX(dx * 0.35);
      }
    }
  };

  const handleStagePointerUp = (e) => {
    if (!stageSwipingRef.current) return;
    stageSwipingRef.current = false;
    setStageOffsetX(0);

    const dx = e.clientX - stageStartRef.current.x;
    const dy = e.clientY - stageStartRef.current.y;

    if (imagesToDisplay.length > 1 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      didStageSwipeRef.current = true;
      if (dx < 0) nextImage();
      else prevImage();
    }
  };

  const handleStagePointerCancel = () => {
    stageSwipingRef.current = false;
    setStageOffsetX(0);
  };

  const handleStageClick = () => {
    if (didStageSwipeRef.current) {
      didStageSwipeRef.current = false;
      return;
    }
    setIsLightboxOpen(true);
  };

  // ── LIGHTBOX ZOOM, PAN & SWIPE KONTROLLERİ ──
  const handleZoomIn = () => {
    setZoom((z) => Math.min(3.5, Number((z + 0.5).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.5).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleLightboxImageClick = (e) => {
    e.stopPropagation();
    if (didPanRef.current) {
      didPanRef.current = false;
      return;
    }

    if (zoom === 1) {
      const rect = e.currentTarget.getBoundingClientRect();
      const offsetX = e.clientX - (rect.left + rect.width / 2);
      const offsetY = e.clientY - (rect.top + rect.height / 2);
      setZoom(2.2);
      setPan({ x: -offsetX * 0.65, y: -offsetY * 0.65 });
    } else {
      handleResetZoom();
    }
  };

  const handleLightboxWheel = (e) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.0015;
    setZoom((prev) => {
      const next = Math.min(3.5, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next <= 1.02) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      return next;
    });
  };

  const handleLightboxPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    lbPointerActiveRef.current = true;
    didPanRef.current = false;
    lbStartRef.current = { x: e.clientX, y: e.clientY };
    panStartRef.current = {
      x: e.clientX - pan.x,
      y: e.clientY - pan.y
    };
    if (zoom > 1) {
      setIsPanning(true);
    }
  };

  const handleLightboxPointerMove = (e) => {
    if (!lbPointerActiveRef.current) return;
    const dx = e.clientX - lbStartRef.current.x;
    const dy = e.clientY - lbStartRef.current.y;

    if (Math.hypot(dx, dy) > 6) {
      didPanRef.current = true;
    }

    if (zoom > 1) {
      setPan({
        x: e.clientX - panStartRef.current.x,
        y: e.clientY - panStartRef.current.y
      });
    } else if (imagesToDisplay.length > 1 && Math.abs(dx) > Math.abs(dy)) {
      setLbDragOffsetX(dx * 0.35);
    }
  };

  const handleLightboxPointerUp = (e) => {
    if (!lbPointerActiveRef.current) return;
    lbPointerActiveRef.current = false;
    setIsPanning(false);
    setLbDragOffsetX(0);

    if (zoom === 1 && imagesToDisplay.length > 1) {
      const dx = e.clientX - lbStartRef.current.x;
      const dy = e.clientY - lbStartRef.current.y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        didPanRef.current = true;
        if (dx < 0) nextImage();
        else prevImage();
      }
    }
  };

  const handleLightboxPointerCancel = () => {
    lbPointerActiveRef.current = false;
    setIsPanning(false);
    setLbDragOffsetX(0);
  };

  if (loading) {
    return (
      <div className="modal-backdrop" onClick={handleBackdropClick}>
        <div className="modal-content modal-state-box">
          <span className="modal-eyebrow">ARCHIVE</span>
          <h2>Eser Yükleniyor...</h2>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="modal-backdrop" onClick={handleBackdropClick}>
        <div className="modal-content modal-state-box">
          <span className="modal-eyebrow">404</span>
          <h2>Proje Bulunamadı</h2>
          <button onClick={() => navigate(-1)} className="modal-back-pill">
            ← Projelere Dön
          </button>
        </div>
      </div>
    );
  }

  const formattedIndex = String(currentImgIndex + 1).padStart(2, '0');
  const formattedTotal = String(imagesToDisplay.length).padStart(2, '0');

  return (
    <>
      <div className="modal-backdrop" onClick={handleBackdropClick}>
        <div className="modal-content">
          <button
            onClick={() => navigate(-1)}
            className="modal-close-btn"
            aria-label="Kapat"
            title="Kapat (ESC)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>

          <div className="modal-layout">
            {/* ── SOL: ETKİLEŞİMLİ GÖRSEL SAHNESİ ── */}
            <div className="modal-media-slider">
              {imagesToDisplay.length > 0 && (
                <div
                  className={`modal-stage-clickable ${stageOffsetX !== 0 ? 'swiping' : ''}`}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerCancel}
                  onClick={handleStageClick}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setIsLightboxOpen(true)}
                  title="Tam ekran incelemek için tıkla, geçiş için kaydır"
                >
                  <img
                    src={imagesToDisplay[currentImgIndex]}
                    alt={`${project.title} - Görsel ${currentImgIndex + 1}`}
                    className="modal-slider-img"
                    draggable={false}
                    style={{
                      transform: stageOffsetX !== 0 ? `translate3d(${stageOffsetX}px, 0, 0)` : undefined,
                      transition: stageOffsetX !== 0 ? 'none' : undefined
                    }}
                  />

                  <button
                    type="button"
                    className="modal-zoom-trigger"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsLightboxOpen(true);
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <circle cx="11" cy="11" r="7"></circle>
                      <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                      <line x1="11" y1="8" x2="11" y2="14"></line>
                      <line x1="8" y1="11" x2="14" y2="11"></line>
                    </svg>
                    <span>Yakınlaştır</span>
                  </button>
                </div>
              )}

              {/* Birden fazla görsel varsa Oklar ve Noktalar */}
              {imagesToDisplay.length > 1 && (
                <>
                  <button
                    type="button"
                    className="slider-arrow left"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      prevImage();
                    }}
                    aria-label="Önceki görsel"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="15 18 9 12 15 6"></polyline>
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="slider-arrow right"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      nextImage();
                    }}
                    aria-label="Sonraki görsel"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="9 18 15 12 9 6"></polyline>
                    </svg>
                  </button>

                  <div className="slider-dots" onPointerDown={(e) => e.stopPropagation()}>
                    {imagesToDisplay.map((_, index) => (
                      <button
                        type="button"
                        key={index}
                        aria-label={`Görsel ${index + 1}`}
                        className={`slider-dot ${index === currentImgIndex ? 'active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentImgIndex(index);
                        }}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* ── SAĞ: EDİTORYAL BİLGİ VE ÖNİZLEME ALANI ── */}
            <div className="modal-info">
              <div className="modal-info-header">
                <span className="modal-eyebrow">
                  PROJECT ARCHIVE {imagesToDisplay.length > 0 ? `• ${formattedIndex} / ${formattedTotal}` : ''}
                </span>
                <h1 className="modal-title">{project.title}</h1>
                <div className="modal-divider" />
              </div>

              <div className="modal-info-body">
                {project.description ? (
                  <p className="modal-description">{project.description}</p>
                ) : (
                  <p className="modal-description modal-description-empty">
                    Detaylı inceleme için görsele tıklayarak tam ekran yakınlaştırma modunu kullanabilirsiniz.
                  </p>
                )}
              </div>

              {/* Çoklu Görsel Varsa Küçük Önizleme Şeridi */}
              {imagesToDisplay.length > 1 && (
                <div className="modal-thumbnails-section">
                  <span className="modal-section-label">GALERİ ({imagesToDisplay.length})</span>
                  <div className="modal-thumbnails-grid">
                    {imagesToDisplay.map((url, idx) => (
                      <button
                        type="button"
                        key={idx}
                        className={`modal-thumb-btn ${idx === currentImgIndex ? 'active' : ''}`}
                        onClick={() => setCurrentImgIndex(idx)}
                      >
                        <img src={url} alt={`Önizleme ${idx + 1}`} loading="lazy" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── TAM EKRAN DİNAMİK ZOOM LIGHTBOX ── */}
      {isLightboxOpen && imagesToDisplay.length > 0 && (
        <div
          className="lightbox-overlay"
          onClick={() => {
            if (zoom > 1) handleResetZoom();
            else setIsLightboxOpen(false);
          }}
          onWheel={handleLightboxWheel}
        >
          {/* Üst Kontrol Çubuğu */}
          <div className="lightbox-topbar" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-meta">
              <span className="lightbox-counter">
                {formattedIndex} / {formattedTotal}
              </span>
              <span className="lightbox-project-name">{project.title}</span>
            </div>

            <div className="lightbox-controls">
              <button
                type="button"
                className="lb-ctrl-btn"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                title="Uzaklaştır (-)"
              >
                −
              </button>
              <button
                type="button"
                className="lb-zoom-readout"
                onClick={handleResetZoom}
                title="Sıfırla (100%)"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                className="lb-ctrl-btn"
                onClick={handleZoomIn}
                disabled={zoom >= 3.5}
                title="Yakınlaştır (+)"
              >
                +
              </button>
              <button
                type="button"
                className="lb-close-btn"
                onClick={() => setIsLightboxOpen(false)}
                title="Tam Ekrandan Çık (ESC)"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Orta Görsel Alanı */}
          <div className="lightbox-stage">
            <img
              src={imagesToDisplay[currentImgIndex]}
              alt={`${project.title} - Tam Ekran ${currentImgIndex + 1}`}
              className={`lightbox-img ${zoom > 1 ? 'zoomed' : ''} ${
                isPanning || lbDragOffsetX !== 0 ? 'panning' : ''
              }`}
              style={{
                transform:
                  zoom > 1
                    ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`
                    : `translate3d(${lbDragOffsetX}px, 0, 0) scale(1)`
              }}
              onClick={handleLightboxImageClick}
              onPointerDown={handleLightboxPointerDown}
              onPointerMove={handleLightboxPointerMove}
              onPointerUp={handleLightboxPointerUp}
              onPointerCancel={handleLightboxPointerCancel}
              draggable={false}
            />
          </div>

          {/* Lightbox Sol/Sağ Geçiş Okları */}
          {imagesToDisplay.length > 1 && (
            <>
              <button
                type="button"
                className="lb-nav-arrow left"
                onClick={(e) => {
                  e.stopPropagation();
                  prevImage();
                }}
                aria-label="Önceki görsel"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
              </button>
              <button
                type="button"
                className="lb-nav-arrow right"
                onClick={(e) => {
                  e.stopPropagation();
                  nextImage();
                }}
                aria-label="Sonraki görsel"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </button>
            </>
          )}

          {/* Alt İpucu Çubuğu */}
          <div className="lightbox-hint" onClick={(e) => e.stopPropagation()}>
            {zoom > 1
              ? 'Gezinmek için sürükleyin • Sıfırlamak için tıklayın'
              : 'Yakınlaştırmak için görsele tıklayın • Geçiş için kaydırın'}
          </div>
        </div>
      )}
    </>
  );
}

export default ProjectModal;