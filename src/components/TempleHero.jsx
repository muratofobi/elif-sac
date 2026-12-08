import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// GSAP Eklentisini kaydediyoruz
gsap.registerPlugin(ScrollTrigger);

export default function TempleHero() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  
  // Çıkardığımız toplam kare sayısı
  const FRAME_COUNT = 192; 
  
  // Dosyalar 1000'den başladığı için index (0) değerine 1000 ekliyoruz.
  const currentFrame = (index) => {
    return `/temple-frames/tapinak__${index + 1000}.webp`;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    
    // Orijinal 720p boyutları
    canvas.width = 1280;
    canvas.height = 720;

    const images = [];
    const templeState = { frame: 0 };

    // Kareleri önden belleğe yükle (Preload) - Sayfada takılma olmasın diye
    for (let i = 0; i < FRAME_COUNT; i++) {
      const img = new Image();
      img.src = currentFrame(i);
      images.push(img);
    }

    // İlk kare yüklendiğinde ekrana çiz
    images[0].onload = () => {
      context.drawImage(images[0], 0, 0);
    };

    function render() {
      context.clearRect(0, 0, canvas.width, canvas.height);
      const img = images[Math.floor(templeState.frame)];
      if (img) {
        context.drawImage(img, 0, 0);
      }
    }

    // GSAP Context (React ile uyumlu çalışması ve cleanup için şart)
    let ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top top",
          end: "+=2000", // Kaydırma mesafesi. Artırırsan animasyon daha uzun scroll'da biter
          scrub: 0.5,    // Yumuşaklık hissi (0.5 saniye gecikmeli takip)
          pin: true,     // Animasyon bitene kadar Hero alanını kilitle
        }
      });

      // 1. İşlem: Frameleri baştan sona oynat
      tl.to(templeState, {
        frame: FRAME_COUNT - 1,
        snap: "frame",
        ease: "none",
        onUpdate: render,
      }, 0); 

      // 2. İşlem: Canvas'ı yukarıdan aşağı indir ve hafif boyutlandır
      tl.fromTo(canvas, 
        { y: "-5vh", scale: 1.05 }, // Başlangıç: Hafif yukarıda ve büyük
        { y: "20vh", scale: 0.95, ease: "power1.inOut" }, // Bitiş: Aşağı süzülmüş
      0);
    }, containerRef);

    // Bileşen DOM'dan kalkarsa animasyonları temizle
    return () => ctx.revert(); 
  }, []);

  return (
    <section 
      ref={containerRef} 
      style={{
        height: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        // Sitenin arka plan rengine göre burayı "transparent" veya "#000" yapabilirsin
        backgroundColor: "transparent", 
        overflow: "hidden",
        position: "relative",
        zIndex: 10
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          maxWidth: "1000px",
          width: "90%",
          height: "auto",
          borderRadius: "16px",
          // 720p'yi lüks gösterecek yüzen kart gölgesi
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)", 
          marginTop: "10vh"
        }}
      />
    </section>
  );
}