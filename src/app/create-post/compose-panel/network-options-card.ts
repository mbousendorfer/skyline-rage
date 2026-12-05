import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Network, NETWORK_RULES } from '../network-rules';
import { ComposerCardComponent } from './composer-card';
import { NetworkOptionsComponent } from './network-options';

/** "<Network> options" card, for the base post (`profileId` null) or one customized profile. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-network-options-card',
    imports: [ComposerCardComponent, NetworkOptionsComponent],
    template: `
        <app-composer-card [cardTitle]="rule().label + ' options'" [symbolId]="rule().symbol" [symbolColor]="rule().color" [tint]="rule().tint">
            <app-network-options [network]="network()" [profileId]="profileId()"></app-network-options>
        </app-composer-card>
    `,
    styles: [`:host { display: block; }`],
})
export class NetworkOptionsCardComponent {
    network = input.required<Network>();
    profileId = input<string | null>(null);
    rule = computed(() => NETWORK_RULES[this.network()]);
}
