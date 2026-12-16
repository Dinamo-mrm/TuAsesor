/**
 * Asistente Híbrido (Capa 1 determinista + Capa 2 Cloud Function con guardrails IA).
 */
import { CFG } from '../../config.js';
import { $, el } from '../core/dom.js';
import { api } from '../services/api.js';

const QUICK_CHIPS = [
  'DIAN — Día 1',
  'Abrir Centro de Entrenamiento',
  '¿Cómo reviso mi hoja de vida SIMO?',
  'Quiero presentar un simulacro',
  'Necesito agendar una asesoría',
  'Política de privacidad y datos',
];

export function initChatbot({ onNavigate }) {
  const log = $('chat-log');
  const chipsBox = $('chat-chips');
  const form = $('chat-form');
  const input = $('chat-input');
  const sendBtn = $('chat-send');
  if (!log || !form || !input) return;

  const appendBubble = (text, isUser = false, meta = null) => {
    const p = el('p', text, log, {
      className: isUser ? 'chat-bubble is-user' : 'chat-bubble',
    });
    if (meta) {
      el('small', meta, p, { style: 'display:block;margin-top:4px;opacity:0.85' });
    }
    log.scrollTop = log.scrollHeight;
  };

  appendBubble('Hola, soy el Asistente de Tú Asesor. Prueba escribir "DIAN — Día 1" para activar el Modo Entrenador 21 Días o elige un atajo.');

  if (chipsBox) {
    for (const prompt of QUICK_CHIPS) {
      const chip = el('button', prompt, chipsBox, { type: 'button', className: 'chip-btn' });
      chip.addEventListener('click', () => {
        input.value = prompt;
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
    appendBubble(`Tú: ${text}`, true);
    input.value = '';

    try {
      const res = await api.askChatbot(text);
      appendBubble(res.reply, false, res.disclaimer || null);
      if (res.nextPrompt) {
        const stepWrap = el('p', null, log, { className: 'chat-bubble' });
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
        const waWrap = el('p', null, log, { className: 'chat-bubble' });
        el('a', `Hablar con asesor por WhatsApp (${CFG.contact.whatsappDisplay})`, waWrap, {
          className: 'btn btn-compact',
          target: '_blank',
          rel: 'noopener noreferrer',
          href: `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(
            `Hola, vengo desde Tú Asesor con esta consulta: ${text.slice(0, 140)}`
          )}`,
        });
        log.scrollTop = log.scrollHeight;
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
