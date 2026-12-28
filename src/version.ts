// Hodnotu dosadí Vite při buildu (vite.config.ts). V testech mimo Vite zůstane 'dev'.
declare const __APP_VERSION__: string;
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
