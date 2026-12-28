import { LOCALES } from './locales.js';
import { eventBus } from '../core/eventBus.js';

const STORAGE_KEY = 'ojo_studio_lang';
const SUPPORTED = ['pt-BR', 'en'];

function primaryLanguage(tag) {
  return String(tag || '').trim().toLowerCase().split(/[-_]/, 1)[0];
}

class I18nService {
  constructor() {
    this.listeners = new Set();
    this.lang = this.detectInitialLanguage();
    this.syncDocumentLang();
  }

  detectInitialLanguage() {
    const requested = primaryLanguage(new URLSearchParams(window.location.search).get('lang'));
    if (requested === 'pt' || requested === 'en') {
      const lang = requested === 'pt' ? 'pt-BR' : 'en';
      try { localStorage.setItem(STORAGE_KEY, lang); } catch {}
      return lang;
    }

    const pathname = String(window.location.pathname || '');
    if (/^\/pt(\/|$)/i.test(pathname)) {
      try { localStorage.setItem(STORAGE_KEY, 'pt-BR'); } catch {}
      return 'pt-BR';
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (SUPPORTED.includes(saved)) return saved;
    } catch {}

    // Only the first browser preference sets the default, regardless of time zone.
    const preferred = navigator.languages?.[0] || navigator.language;
    return primaryLanguage(preferred) === 'pt' ? 'pt-BR' : 'en';
  }

  syncDocumentLang() {
    document.documentElement.lang = this.lang;
  }

  setLanguage(nextLang) {
    const normalized = SUPPORTED.includes(nextLang) ? nextLang : 'en';
    if (normalized === this.lang) return;

    this.lang = normalized;
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch {}

    this.syncDocumentLang();
    this.translateDOM(document.body);
    this.listeners.forEach((fn) => fn(this.lang));
    eventBus.emit('i18n:change', { lang: this.lang });
  }

  toggleLanguage() {
    this.setLanguage(this.lang === 'pt-BR' ? 'en' : 'pt-BR');
  }

  t(keyPath, vars = null) {
    const dict = LOCALES[this.lang] || LOCALES.en;
    const fallbackDict = LOCALES.en;

    const lookup = (obj) =>
      String(keyPath)
        .split('.')
        .reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);

    let result = lookup(dict);
    if (result === undefined) result = lookup(fallbackDict);
    if (result === undefined) return keyPath;

    if (typeof result === 'string' && vars) {
      Object.entries(vars).forEach(([k, v]) => {
        result = result.replaceAll(`{${k}}`, String(v));
      });
    }
    return result;
  }

  resolve(contentOrKey) {
    if (!contentOrKey) return '';
    if (typeof contentOrKey === 'object') {
      return contentOrKey[this.lang] ?? contentOrKey.en ?? contentOrKey['pt-BR'] ?? '';
    }
    if (typeof contentOrKey === 'string' && contentOrKey.includes('.') && !contentOrKey.includes(' ')) {
      const translated = this.t(contentOrKey);
      return translated !== contentOrKey ? translated : contentOrKey;
    }
    return String(contentOrKey);
  }

  translateDOM(root = document) {
    if (!root) return;
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      const val = this.t(key);
      if (typeof val === 'string') el.textContent = val;
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.dataset.i18nPlaceholder;
      const val = this.t(key);
      if (typeof val === 'string') el.setAttribute('placeholder', val);
    });
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const i18n = new I18nService();