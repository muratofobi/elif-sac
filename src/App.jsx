import { useState } from 'react';
import { Routes, Route, useLocation, Navigate, useParams } from 'react-router-dom';
import Home from './pages/Home';
import Projects from './pages/Projects';
import Admin from './pages/Admin'; 
import ProjectModal from './components/ProjectModal';
import './styles/global.css';
import Navbar from './components/Navbar';

function DrawingDetailRedirect() {
  const { id } = useParams();
  return <Navigate to={`/projects/${id}`} replace />;
}

function App() {
  const location = useLocation();
  const background = location.state && location.state.background;
  
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const SECRET_ADMIN_ROUTE = "/admin";

  return (
    <div className="app-container">
      <Navbar isOpen={isMenuOpen} setIsOpen={setIsMenuOpen} />

      <div 
        className={`main-content ${isMenuOpen ? 'pushed' : ''}`}
        onClick={() => isMenuOpen && setIsMenuOpen(false)} 
      >
        <Routes location={background || location}>
          <Route path="/" element={<Home />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectModal />} />

          {/* Eski /drawings bağlantılarını otomatik yönlendir */}
          <Route path="/drawings" element={<Navigate to="/projects" replace />} />
          <Route path="/drawings/:id" element={<DrawingDetailRedirect />} />
          
          {/* Admin sayfasının rotasını gizli değişkenimize bağladık */}
          <Route path={SECRET_ADMIN_ROUTE} element={<Admin />} />
        </Routes>

        {background && (
          <Routes>
            <Route path="/projects/:id" element={<ProjectModal />} />
            <Route path="/drawings/:id" element={<DrawingDetailRedirect />} />
          </Routes>
        )}
      </div>
    </div>
  );
}

export default App;