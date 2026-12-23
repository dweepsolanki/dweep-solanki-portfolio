// Global stylesheets are imported for their side effects (app/layout.tsx:
// import './globals.css'). Next 14's built-in types only declare
// *.module.css, and TypeScript 6+ checks side-effect imports, so without
// this TypeScript 7 fails with TS2882 "Cannot find module ... './globals.css'".
declare module '*.css';
