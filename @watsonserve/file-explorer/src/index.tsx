import { createRoot } from 'react-dom/client';
import React, { Suspense, lazy, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, useParams } from 'react-router-dom';
import './assets/index.styl';

const Home = lazy(() => import('@/pages/home'));
const Setting = lazy(() => import('@/pages/setting'));

function HomeContain() {
  const params = useParams();
  console.log('HomeContain', params);

  return <Home path={params['*'] || ''} />
}

function App() {
  const handleDragOver = useCallback((ev: React.DragEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
  }, []);

  return (
    <React.StrictMode>
      <div className="App" onDragOver={handleDragOver}>
        <Router>
          <Suspense fallback={<div>Loading...</div>}>
            <Routes>
              <Route path="/setting" element={<Setting />} />
              <Route path="/*" element={<HomeContain />} />
            </Routes>
          </Suspense>
        </Router>
      </div>
    </React.StrictMode>
  )
}

createRoot(document.getElementById('root')!).render(<App />);
