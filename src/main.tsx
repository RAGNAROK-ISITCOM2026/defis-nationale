import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import App from './App.tsx';
import { ProgressProvider } from './game/state/progress';
import { ProfilePage } from './pages/ProfilePage';

// The game stays mounted on every route; /profile opens on top of it,
// so walking position and progress are kept when you come back.
ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <BrowserRouter>
            <ProgressProvider>
                <App />
                <Routes>
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="*" element={null} />
                </Routes>
            </ProgressProvider>
        </BrowserRouter>
    </React.StrictMode>,
)
