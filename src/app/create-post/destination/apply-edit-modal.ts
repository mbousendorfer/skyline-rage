// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { CheckboxComponent } from '@agorapulse/ui-components/checkbox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { CustomizedProfileComponent } from './customized-profile';
import { DestinationService, EditReplay } from './destination.service';

const CONTEXT = 48;

/**
 * "Apply to customized posts": the base edit, replayed on each customized post's own text, previewed before it is
 * written. Text only (media stay with priority 1). A post that no longer holds the passage is shown, not skipped.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-apply-edit-modal',
    imports: [ModalComponent, ButtonComponent, CheckboxComponent, CustomizedProfileComponent],
    template: `
        <ng-template #headerTemplate>
            <div class="head">
                <span class="title">Apply your edit to customized posts</span>
                <span class="subtitle">Only this passage changes in each post; the rest of their text, their media and options stay as they are.</span>
            </div>
        </ng-template>
        <ng-template #mainTemplate>
            <div class="body">
                @if (edit(); as e) {
                    <p class="edit"><span class="label">Your edit:</span>&nbsp;<del>{{ e.before }}</del> <ins>{{ e.after }}</ins></p>
                }
                <ul class="rows">
                    @for (r of dest.replays(); track r.profile.id) {
                        <li class="row">
                            <ap-checkbox [name]="'apply-' + r.profile.id" [checked]="chosen().has(r.profile.id)" [disabled]="r.status !== 'applied'"
                                (change)="toggle(r.profile.id, $event)">
                                <app-customized-profile [profile]="r.profile"></app-customized-profile>
                            </ap-checkbox>
                            @switch (r.status) {
                                @case ('applied') {
                                    <p class="snippet">{{ left(r) }}<del>{{ r.removed }}</del><ins>{{ r.added }}</ins>{{ right(r) }}</p>
                                }
                                @case ('already') { <p class="reason">Already has this edit.</p> }
                                @case ('missing') { <p class="reason">This passage was rewritten in this post. Edit it there by hand.</p> }
                            }
                        </li>
                    }
                </ul>
            </div>
        </ng-template>
        <ng-template #footerTemplate>
            <div class="footer">
                <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="ref.close()">Cancel</ap-button>
                <ap-button [config]="{ style: 'primary', color: 'orange' }" [disabled]="chosen().size === 0" (click)="apply()">
                    {{ chosen().size === 1 ? 'Apply to 1 post' : 'Apply to ' + chosen().size + ' posts' }}
                </ap-button>
            </div>
        </ng-template>
        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        .head { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .title { font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .subtitle, .edit, .snippet, .reason { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); }
        .body { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        p { margin: 0; }
        .label { font-weight: var(--sys-text-style-body-bold-weight); }
        .rows { list-style: none; margin: 0; padding: 0; border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg); }
        .row { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        .row + .row { border-top: 1px solid var(--ref-color-grey-20); }
        .snippet, .reason { padding-left: var(--ref-spacing-lg); }
        .reason { color: var(--sys-text-color-light); }
        /* Diff marks: semantic families (removed = error, added = success), never blue, which is interactive. */
        del { margin-right: var(--ref-spacing-xxxs); background: var(--ref-color-red-10); color: var(--ref-color-red-150); text-decoration: line-through; }
        ins { background: var(--ref-color-green-10); color: var(--ref-color-green-150); text-decoration: none; }
        .footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
    `],
})
export class ApplyEditModalComponent {
    protected readonly dest = inject(DestinationService);
    protected readonly ref = inject<MatDialogRef<ApplyEditModalComponent>>(MatDialogRef);

    protected readonly edit = this.dest.pendingEdit;
    protected readonly chosen = signal(new Set(this.dest.replays().filter(r => r.status === 'applied').map(r => r.profile.id)));

    /** Up to CONTEXT characters around the passage, cut at a word. */
    protected left(r: EditReplay): string {
        const s = r.text.slice(Math.max(0, r.at - CONTEXT), r.at);
        return r.at > CONTEXT ? '…' + s.replace(/^\S*\s/, '') : s;
    }

    protected right(r: EditReplay): string {
        const from = r.at + r.added.length;
        const s = r.text.slice(from, from + CONTEXT);
        return from + CONTEXT < r.text.length ? s.replace(/\s\S*$/, '') + '…' : s;
    }

    protected toggle(id: string, on: unknown): void {
        if (typeof on !== 'boolean') return;
        this.chosen.update(set => {
            const next = new Set(set);
            if (on) next.add(id); else next.delete(id);
            return next;
        });
    }

    protected apply(): void {
        this.dest.apply([...this.chosen()]);
        this.ref.close();
    }
}
