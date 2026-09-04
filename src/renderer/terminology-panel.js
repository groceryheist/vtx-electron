// Port of TerminologyPanel: the appendix of terms, units, and limits.

import { L } from '../shared/i18n.js';
import { T, terminologySections } from '../shared/content.js';

const $ = (id) => document.getElementById(id);

export class TerminologyPanel {
  constructor() { this.rebuild(); }
  applyLanguage() { this.rebuild(); }

  rebuild() {
    $('termHeading').textContent = L('TERMINOLOGY + METRICS APPENDIX', '用語・メトリクス付録', '术语与指标附录', 'ДОДАТОК ТЕРМІНІВ І МЕТРИК', 'ПРИЛОЖЕНИЕ ТЕРМИНОВ И МЕТРИК', '용어 및 지표 부록', 'APÉNDICE DE TÉRMINOS Y MÉTRICAS');
    $('termSubtitle').textContent = T('UNITS, ACOUSTIC MEASURES, LINGUISTIC TERMS, AND INTERPRETATION LIMITS USED THROUGHOUT VTX', 'VTXで使用する単位、音響指標、言語学用語、解釈上の制限。', 'VTX 中使用的单位、声学指标、语言学术语和解释限制');
    const root = $('termSections');
    const nodes = [];
    for (const section of terminologySections()) {
      const title = document.createElement('div'); title.className = 'term-section'; title.textContent = section.title; nodes.push(title);
      for (const item of section.items) {
        const card = document.createElement('div'); card.className = 'term-card';
        const left = document.createElement('div');
        const name = document.createElement('div'); name.className = 'term-name'; name.textContent = item.term;
        const unit = document.createElement('div'); unit.className = 'term-unit'; unit.textContent = item.unit;
        left.append(name, unit);
        const right = document.createElement('div');
        const def = document.createElement('div'); def.className = 'term-def'; def.textContent = item.definition;
        const interp = document.createElement('div'); interp.className = 'term-interp'; interp.textContent = item.interpretation;
        right.append(def, interp);
        card.append(left, right);
        nodes.push(card);
      }
    }
    root.replaceChildren(...nodes);
  }
}
