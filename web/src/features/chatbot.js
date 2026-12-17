/**
 * Asistente Híbrido (Capa 1 determinista + Capa 2 Cloud Function con guardrails IA).
 * Cero innerHTML, cero estilos inline (CSP style-src 'self' estricto) y validación https:// en enlaces.
 */
import { CFG } from '../../config.js';
import { $, clear, el } from '../core/dom.js';
import { api } from '../services/api.js';

const QUICK_CHIPS = [
  { label: '+10 pts HV (Formación)', prompt: '+10 pts HV (Formación)' },
  { label: 'Material Drive (Gmail)', prompt: 'Material Drive (Gmail)' },
  { label: 'Audios Spotify', prompt: 'Audios Spotify' },
  { label: 'Catálogo y Tarifas', prompt: 'Catálogo y Tarifas' },
  { label: 'DIAN — Día 1', prompt: 'DIAN — Día 1' },
  { label: 'Revisión SIMO', prompt: '¿Cómo reviso mi hoja de vida SIMO?' },
];

export function initChatbot({ onNavigate }) {
  const log = $('chat-log');
  const chipsBox = $('chat-chips');
  const form = $('chat-form');
  const input = $('chat-input');
  const sendBtn = $('chat-send');
  if (!log || !form || !input) return;

  const appendBubble = (text, { isUser = false, meta = null, ctaLabel = null, ctaUrl = null } = {}) => {
    const bubble = el('div', null, log, {
      className: isUser ? 'chat-bubble is-user' : 'chat-bubble chat-msg-bot',
    });
    el('p', text, bubble, { className: 'chat-text' });
    if (typeof ctaUrl === 'string' && /^https:\/\//i.test(ctaUrl)) {
      el('a', ctaLabel || 'Abrir enlace oficial ↗', bubble, {
        className: 'btn btn-secondary btn-compact chat-cta-link',
        target: '_blank',
        rel: 'noopener noreferrer',
        href: ctaUrl,
      });
    }
    if (meta) {
      el('small', meta, bubble, { className: 'chat-meta' });
    }
    log.scrollTop = log.scrollHeight;
    return bubble;
  };

  appendBubble(
    'Hola, soy el Asistente de Tú Asesor. Elige un atajo para formación (+10 pts HV), Drive (@gmail.com), Spotify, catálogo o escribe "DIAN — Día 1".'
  );

  if (chipsBox) {
    clear(chipsBox);
    for (const item of QUICK_CHIPS) {
      const chip = el('button', item.label, chipsBox, { type: 'button', className: 'chip-btn' });
      chip.addEventListener('click', () => {
        input.value = item.prompt;
        form.requestSubmit();
      });
    }
  }

  let busy = false;
  const submitMessage = async () => {
    if (busy) return;
    const text = input.value.trim();
    if (!text) return;
    busy = true;
    sendBtn.disabled = true;
    appendBubble(`Tú: ${text}`, { isUser: true });
    input.value = '';

    try {
      const res = await api.askChatbot(text);
      appendBubble(res.reply, {
        meta: res.disclaimer || null,
        ctaLabel: res.externalLabel || null,
        ctaUrl: res.externalUrl || null,
      });
      if (res.nextPrompt) {
        const stepWrap = el('div', null, log, { className: 'chat-bubble chat-msg-bot' });
        const nextBtn = el('button', `Avanzar a: ${res.nextPrompt}`, stepWrap, {
          type: 'button',
          className: 'btn-secondary btn-compact',
        });
        nextBtn.addEventListener('click', () => {
          input.value = res.nextPrompt;
          form.requestSubmit();
        });
        log.scrollTop = log.scrollHeight;
      }
      if (res.action && typeof onNavigate === 'function') {
        if (!api.user && res.action !== 'privacidad' && res.action !== 'noticias') {
          appendBubble('Inicia sesión para abrir esta sección.');
        }
        setTimeout(() => onNavigate(res.action), 650);
      }
      if (res.tier === 'handoff') {
        appendBubble('¿Prefieres atención directa de un asesor humano?', {
          ctaLabel: `Hablar por WhatsApp (${CFG.contact.whatsappDisplay}) ↗`,
          ctaUrl: `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(
            `Hola, vengo desde Tú Asesor con esta consulta: ${text.slice(0, 140)}`
          )}`,
        });
      }
    } catch (err) {
      appendBubble(err.message || 'No se pudo procesar tu consulta en este momento.');
    } finally {
      busy = false;
      sendBtn.disabled = false;
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submitMessage();
  });

  // Protección IME: nunca enviar mientras el usuario compone caracteres acentuados
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submitMessage();
    }
  });
}
