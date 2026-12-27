import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { MapBuilderApp } from './MapBuilderApp';

createRoot(document.getElementById('editor-root')!).render(
  <StrictMode>
    <MapBuilderApp />
  </StrictMode>
);
