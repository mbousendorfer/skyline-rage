import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type Severity = 'error' | 'warning' | 'info';

/** The one severity glyph (issue panel, media badges). ap-symbol has no orange or blue: those inherit the host colour. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-severity-icon',
    imports: [SymbolComponent],
    host: { '[class]': "'sev-' + type()" },
    template: `<ap-symbol [symbolId]="symbol()" size="sm" [color]="type() === 'error' ? 'red' : ''"></ap-symbol>`,
    styles: [`
        :host { display: inline-flex; }
        :host(.sev-warning) { color: var(--ref-color-tag-orange-150); }
        :host(.sev-info) { color: var(--ref-color-electric-blue-100); }
    `],
})
export class SeverityIconComponent {
    type = input.required<Severity>();
    symbol = computed(() => ({ error: 'error-fill', warning: 'warning-fill', info: 'info' })[this.type()]);
}
