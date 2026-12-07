import { Injectable, signal } from '@angular/core';
import { DESTINATION_FLAGS } from './flags-destination';
import { LABELS_FLAGS } from './flags-labels';
import { MEDIA_FLAGS } from './flags-media';
import { EDITOR_FLAGS } from './flags-editor';
import { UI_FLAGS } from './flags-ui';

/** A prototype feature switched on from the dev panel (Shift+D). Every flag is off by default: all off = main. */
export interface FeatureFlag {
    key: string;
    label: string;
    description?: string;
}

export interface FlagGroup {
    title: string;
    flags: readonly FeatureFlag[];
}

/** Each priority owns its own registry file, so parallel branches never edit the same lines. */
export const FLAG_GROUPS: readonly FlagGroup[] = [
    { title: 'Interface', flags: UI_FLAGS },
    { title: 'What goes out, and where', flags: DESTINATION_FLAGS },
    { title: 'Labels', flags: LABELS_FLAGS },
    { title: 'Media', flags: MEDIA_FLAGS },
    { title: 'Editor', flags: EDITOR_FLAGS },
];

const STORAGE_KEY = 'compose-dev-flags';

/**
 * Flag state, kept in localStorage. `?flags=a,b` in the URL turns those flags on for this load
 * (for screenshots and shared links) without touching the stored state.
 */
@Injectable({ providedIn: 'root' })
export class FlagService {
    private readonly known = new Set(FLAG_GROUPS.flatMap(g => g.flags.map(f => f.key)));
    private readonly state = signal<Record<string, boolean>>(this.load());

    /** Reactive: read it in a template or a computed and it updates when the flag changes. */
    isOn(key: string): boolean {
        return this.state()[key] === true;
    }

    set(key: string, on: boolean): void {
        this.state.update(s => ({ ...s, [key]: on }));
        this.save();
    }

    reset(): void {
        this.state.set({});
        this.save();
    }

    activeCount(): number {
        return Object.entries(this.state()).filter(([k, on]) => on && this.known.has(k)).length;
    }

    private load(): Record<string, boolean> {
        let stored: Record<string, boolean> = {};
        try {
            stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
        } catch {
            /* corrupt value: start clean */
        }
        const fromUrl = new URLSearchParams(location.search).get('flags');
        for (const key of fromUrl?.split(',').filter(Boolean) ?? []) stored[key] = true;
        return stored;
    }

    private save(): void {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state()));
    }
}
