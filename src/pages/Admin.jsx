import { useState, useEffect, useRef } from 'react';
import { db, auth } from '../firebase';
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, addDoc, getDocs, query, orderBy, doc, deleteDoc, updateDoc, writeBatch } from 'firebase/firestore';

import '../styles/admin.css';
import AdminCatMascot from '../components/AdminCatMascot';

// ── CLOUDINARY AYARLARI ──
const CLOUDINARY_CLOUD_NAME = 'uigjsvmy';
const CLOUDINARY_UPLOAD_PRESET = 'elif_sac_upload';

// ── GÖRSELİ YÜKLEMEDEN ÖNCE OTOMATİK OPTİMİZE ET (8 MB ÜSTÜ İSE WEBP) ──
const compressImage = (file, maxWidth = 2560, quality = 0.85) => {
  return new Promise((resolve, reject) => {
    if (file.size <= 8 * 1024 * 1024) {
      resolve(file);
      return;
    }

    const img = new Image();
    img.src = URL.createObjectURL(file);

    img.onload = () => {
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(img.src);
          if (!blob) return reject(new Error('Görsel sıkıştırılamadı.'));
          const optimizedFile = new File(
            [blob],
            file.name.replace(/\.[^/.]+$/, '.webp'),
            { type: 'image/webp' }
          );
          resolve(optimizedFile);
        },
        'image/webp',
        quality
      );
    };

    img.onerror = (err) => reject(err);
  });
};

const uploadToCloudinary = async (file) => {
  const readyFile = await compressImage(file);

  const formData = new FormData();
  formData.append('file', readyFile);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("Cloudinary Hata Detayı:", data);
    throw new Error(data.error?.message || 'Görsel Cloudinary sunucusuna yüklenemedi.');
  }

  return data.secure_url;
};

function Admin() {
  // ── AUTH STATE'LERİ ──
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // ── PANEL STATE'LERİ ──
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [gallery, setGallery] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectToDelete, setProjectToDelete] = useState(null);

  const dragItem = useRef(null);
  const dragOverItem = useRef(null);
  const projectDragItem = useRef(null);
  const projectDragOverItem = useRef(null);

  // Oturum durumunu dinle
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const fetchProjects = async () => {
    setLoadingProjects(true);
    try {
      const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      const projectsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setProjects(projectsData);
    } catch (error) {
      console.error("Projeler çekilirken hata:", error);
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchProjects();
    }
  }, [user]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setEmail('');
      setPassword('');
    } catch (error) {
      setLoginError('E-posta veya şifre hatalı.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const newImages = files.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      url: URL.createObjectURL(file),
      file: file,
      isExisting: false
    }));

    setGallery(prev => [...prev, ...newImages]);
    e.target.value = '';
  };

  const removeImage = (idToRemove) => {
    setGallery(gallery.filter(item => item.id !== idToRemove));
  };

  const handleSort = () => {
    let _gallery = [...gallery];
    const draggedItemContent = _gallery.splice(dragItem.current, 1)[0];
    _gallery.splice(dragOverItem.current, 0, draggedItemContent);
    dragItem.current = null;
    dragOverItem.current = null;
    setGallery(_gallery);
  };

  const handleProjectSort = async () => {
    let _projects = [...projects];
    const draggedItemContent = _projects.splice(projectDragItem.current, 1)[0];
    _projects.splice(projectDragOverItem.current, 0, draggedItemContent);

    projectDragItem.current = null;
    projectDragOverItem.current = null;
    setProjects(_projects);

    try {
      const batch = writeBatch(db);
      const now = Date.now();

      _projects.forEach((proj, index) => {
        const projectRef = doc(db, 'projects', proj.id);
        batch.update(projectRef, { createdAt: now - (index * 10000) });
      });

      await batch.commit();
    } catch (error) {
      console.error("Sıralama kaydedilirken hata:", error);
      alert("Sıralama güncellenemedi.");
    }
  };

  const confirmDelete = async () => {
    if (!projectToDelete) return;

    try {
      await deleteDoc(doc(db, 'projects', projectToDelete.id));
      fetchProjects();
    } catch (error) {
      console.error("Silme hatası:", error);
    } finally {
      setProjectToDelete(null);
    }
  };

  const handleEditClick = (project) => {
    setEditingId(project.id);
    setTitle(project.title);
    setDescription(project.description);

    const existingUrls = project.imageUrls || (project.imageUrl ? [project.imageUrl] : []);
    const initialGallery = existingUrls.map(url => ({
      id: Math.random().toString(36).substr(2, 9),
      url: url,
      file: null,
      isExisting: true
    }));

    setGallery(initialGallery);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setGallery([]);
    if (document.getElementById('image-upload')) {
      document.getElementById('image-upload').value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (gallery.length === 0) {
      alert("Lütfen en az bir görsel ekleyin!");
      return;
    }

    setIsUploading(true);

    try {
      const finalUrls = [];
      for (let item of gallery) {
        if (item.isExisting) {
          finalUrls.push(item.url);
        } else {
          const cloudinaryUrl = await uploadToCloudinary(item.file);
          finalUrls.push(cloudinaryUrl);
        }
      }

      if (editingId) {
        await updateDoc(doc(db, 'projects', editingId), {
          title: title,
          description: description,
          imageUrls: finalUrls
        });
      } else {
        await addDoc(collection(db, 'projects'), {
          title: title,
          description: description,
          imageUrls: finalUrls,
          createdAt: Date.now()
        });
      }

      resetForm();
      fetchProjects();
    } catch (error) {
      console.error("İşlem sırasında hata:", error);
      alert("Yükleme sırasında bir hata oluştu. Konsolu kontrol edin.");
    } finally {
      setIsUploading(false);
    }
  };

  // ── OTURUM KONTROL EDİLİRKEN ──
  if (authLoading) {
    return (
      <div className="admin">
        <div className="admin__header">
          <h1>YÜKLENİYOR...</h1>
        </div>
      </div>
    );
  }

  // ── GİRİŞ YAPILMAMIŞSA LOGIN EKRANI ──
  if (!user) {
    return (
      <div className="admin">
        <div className="admin__header">
          <h1>MENSREA'NIN MUTFAĞI</h1>
        </div>
        <div className="admin__login-wrapper">
          <div className="admin__login-card">
            <h2 className="admin__card-title">YÖNETİCİ GİRİŞİ</h2>
            <form onSubmit={handleLogin}>
              <div className="admin__field">
                <label className="admin__label">E-POSTA</label>
                <input
                  type="email"
                  className="admin__input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>

              <div className="admin__field">
                <label className="admin__label">ŞİFRE</label>
                <input
                  type="password"
                  className="admin__input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>

              {loginError && (
                <p className="admin__login-error">{loginError}</p>
              )}

              <button type="submit" className="admin__login-btn" disabled={isLoggingIn}>
                <span>{isLoggingIn ? 'GİRİŞ YAPILIYOR...' : 'GİRİŞ YAP'}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                  <polyline points="12 5 19 12 12 19"></polyline>
                </svg>
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ── GİRİŞ YAPILDIYSA ADMIN PANELİ ──
  return (
    <div className="admin">

      {projectToDelete && (
        <div className="admin__modal-overlay">
          <div className="admin__modal">
            <h3>EMİN MİSİNİZ?</h3>
            <p>"{projectToDelete.title}" adlı eseri arşivden tamamen silmek üzeresiniz. Bu işlem geri alınamaz.</p>
            <div className="admin__modal-actions">
              <button onClick={() => setProjectToDelete(null)} className="admin__modal-btn cancel">İPTAL ET</button>
              <button onClick={confirmDelete} className="admin__modal-btn confirm">SİL</button>
            </div>
          </div>
        </div>
      )}

      <div className="admin__header">
        <h1>MENSREA'NIN MUTFAĞI</h1>
      </div>

      <div className="admin__body">
        <div className="admin__card">
          <h2 className="admin__card-title" style={{ color: editingId ? 'var(--color-red)' : 'inherit' }}>
            {editingId ? 'ESERİ GÜNCELLE' : 'YENİ ESER YÜKLE'}
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="admin__field">
              <label className="admin__label">Çizim Başlığı</label>
              <input type="text" className="admin__input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>

            <div className="admin__field">
              <label className="admin__label">Açıklama / Teknik</label>
              <textarea className="admin__textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <div className="admin__field">
              <label className="admin__label">Galeri Görselleri (Sürükleyip Sıralayabilirsiniz)</label>

              <div className="admin__gallery-grid">
                {gallery.map((item, index) => (
                  <div key={item.id} className="admin__gallery-item" draggable onDragStart={() => (dragItem.current = index)} onDragEnter={() => (dragOverItem.current = index)} onDragEnd={handleSort} onDragOver={(e) => e.preventDefault()}>
                    <img src={item.url} alt={`Gallery ${index}`} />
                    <button type="button" className="admin__gallery-remove" onClick={() => removeImage(item.id)}>✕</button>
                    <div className="admin__gallery-number">{index + 1}</div>
                  </div>
                ))}
              </div>

              <input id="image-upload" type="file" multiple className="admin__input" accept="image/png, image/jpeg, image/webp" onChange={handleFileChange} style={{ marginTop: gallery.length > 0 ? '1rem' : '0' }} />
            </div>

            <button type="submit" className="btn-modern" disabled={isUploading} style={{ width: '100%', marginTop: '1rem' }}>
              <span>{isUploading ? 'YÜKLENİYOR...' : (editingId ? 'DEĞİŞİKLİKLERİ KAYDET' : 'ESERİ YAYINLA')}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
              </svg>
            </button>

            {editingId && (
              <button type="button" onClick={resetForm} className="admin__cancel-btn" disabled={isUploading}>İPTAL ET</button>
            )}
          </form>
        </div>

        <div className="admin__card">
          <h2 className="admin__card-title">ARŞİVDEKİ ESERLER</h2>
          <div className="admin__list">
            {loadingProjects ? (
              <p className="admin__empty">Eserler yükleniyor...</p>
            ) : projects.length === 0 ? (
              <p className="admin__empty">Henüz hiç eser yüklenmemiş.</p>
            ) : (
              projects.map((project, index) => (
                <div
                  key={project.id}
                  className="admin__list-item"
                  draggable
                  onDragStart={() => (projectDragItem.current = index)}
                  onDragEnter={() => (projectDragOverItem.current = index)}
                  onDragEnd={handleProjectSort}
                  onDragOver={(e) => e.preventDefault()}
                >
                  <span className="admin__list-item-title">{project.title}</span>

                  <div className="admin__list-actions">
                    <button className="admin__action-btn edit" onClick={() => handleEditClick(project)}>DÜZENLE</button>
                    <button className="admin__action-btn delete" onClick={() => setProjectToDelete(project)}>SİL</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

<div className="admin__footer">
        <button type="button" onClick={handleLogout} className="admin__logout-btn">
          <span>ÇIKIŞ YAP</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
            <polyline points="16 17 21 12 16 7"></polyline>
            <line x1="21" y1="12" x2="9" y2="12"></line>
          </svg>
        </button>
      </div>

      <AdminCatMascot />
    </div>
  );
}

export default Admin;