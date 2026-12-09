import DOMPurify from 'isomorphic-dompurify';

// Sanitize untrusted HTML before dangerouslySetInnerHTML.
export const sanitizeHtml = (html) => DOMPurify.sanitize(String(html ?? ''));

// Only allow same-site relative paths (blocks open redirects like //evil.com or /\evil.com).
export const safeRedirect = (url, fallback = '/') =>
  typeof url === 'string' && /^\/(?![/\\])/.test(url) ? url : fallback;
