/**
 * Asistente Híbrido (Capa 1 determinista + Capa 2 Cloud Function con guardrails IA).
 * v4.0: botón explícito de cierre (✕), soporte tecla Esc, chip Tienda/Mercado Pago,
 * y botón CTA explícito en lugar de redirección automática cuando el usuario no ha iniciado sesión.
 * Cero innerHTML, cero estilos inline (CSP style-src 'self' estricto).
 */
import { CFG } from '../../config.js';
import { $, clear, el } from '../core/dom.js';
import { api } from '../services/api.js';
import { openPromo2027Modal } from './promoCourses2027.js';

const QUICK_CHIPS = [
  { label: 'Cursos 2027 (+10 pts)', prompt: 'Proyección de Cursos 2027' },
  { label: 'Tienda (2 Paquetes)', prompt: 'Quiero ver la tienda y pagar con Mercado Pago' },
  { label: '+10 pts HV (Formación)', prompt: '+10 pts HV (Formación)' },
  { label: 'Material Drive (Gmail)', prompt: 'Material Drive (Gmail)' },
  { label: 'Audios Spotify', prompt: 'Audios Spotify' },
  { label: 'Catálogo y Tarifas', prompt: 'Catálogo y Tarifas' },
  { label: 'DIAN — Día 1', prompt: 'DIAN — Día 1' },
  { label: 'Revisión SIMO', prompt: '¿Cómo reviso mi hoja de vida SIMO?' },
];

export function initChatbot({ onNavigate }) {
  const botDetails = $('bot');
  const log = $('chat-log');
  const chipsBox = $('chat-chips');
  const form = $('chat-form');
  const input = $('chat-input');
  const sendBtn = $('chat-send');
  const closeBtn = $('chat-close-btn');
  if (!log || !form || !input) return;

  closeBtn?.addEventListener('click', () => {
    if (botDetails) botDetails.open = false;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && botDetails?.open) {
      botDetails.open = false;
    }
  });

  const appendBubble = (text, { isUser = false, meta = null, ctaLabel = null, ctaUrl = null, navAction = null } = {}) => {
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
    if (navAction && typeof onNavigate === 'function') {
      const goBtn = el('button', ctaLabel || `Abrir ${navAction} →`, bubble, {
        type: 'button',
        className: 'btn-secondary btn-compact chat-cta-link',
      });
      goBtn.addEventListener('click', () => onNavigate(navAction));
    }
    if (meta) {
      el('small', meta, bubble, { className: 'chat-meta' });
    }
    log.scrollTop = log.scrollHeight;
    return bubble;
  };

  appendBubble(
    'Hola, soy el Asistente de TuAsesorCM. Elige un atajo para Tienda/Mercado Pago, formación (+10 pts HV), Drive (@gmail.com), Spotify o escribe "DIAN — Día 1".'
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
      if (res.action === 'promo-2027') {
        const promoBtn = el('button', 'Ver los 17 Cursos 2027 (Flotante) →', log.lastElementChild || log, {
          type: 'button',
          className: 'btn-secondary btn-compact chat-cta-link',
        });
        promoBtn.addEventListener('click', () => openPromo2027Modal({ force: true }));
        log.scrollTop = log.scrollHeight;
      } else if (res.action && typeof onNavigate === 'function') {
        const isPublicAction = res.action === 'privacidad' || res.action === 'inicio';
        if (!api.user && !isPublicAction) {
          appendBubble('Inicia sesión para abrir esta sección protegida.', {
            ctaLabel: 'Iniciar sesión →',
            navAction: res.action,
          });
        } else {
          const targetAction = res.action;
          setTimeout(() => {
            if (isPublicAction || api.user) onNavigate(targetAction);
          }, 650);
        }
      }
      if (res.tier === 'handoff') {
        appendBubble('¿Prefieres atención directa de un asesor humano?', {
          ctaLabel: `Hablar por WhatsApp (${CFG.contact.whatsappDisplay}) ↗`,
          ctaUrl: `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(
            `Hola, vengo desde TuAsesorCM con esta consulta: ${text.slice(0, 140)}`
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

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submitMessage();
    }
  });
}
