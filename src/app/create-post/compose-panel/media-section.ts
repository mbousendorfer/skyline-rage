// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { LoaderComponent } from '@agorapulse/ui-animations';
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { CloseButtonComponent } from '@agorapulse/ui-components/close-button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDropList } from '@angular/cdk/drag-drop';
import { CdkConnectedOverlay, ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, computed, DestroyRef, ElementRef, HostListener, inject, input, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { NETWORK_RULES } from '../network-rules';
import { ComposeStateService, MediaItem } from '../compose-state';
import { ALT_TEXT_MAX, cropStyle, formatDuration, formatRatio, formatSize, MediaCrop, mediaCountLine, mediaLimitHint, UPLOAD_MAX_BYTES } from '../media-rules';
import { Severity, SeverityIconComponent } from '../severity-icon';
import { MediaLibraryModalComponent } from './media-library-modal';
import { MediaEditorData, MediaEditorModalComponent, MediaEditorResult, PRESETS } from './media-editor-modal';

const MB = 1024 * 1024;
let nextId = Date.now();

const NOT_IN_PROTO = 'Not available in this prototype';
const WAIT_UPLOAD = 'Please wait for the end of the upload';

/** Under the thumbnail, flipped above when there is no room below; never pushed over the thumbnails. */
const PANEL_POSITIONS: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
];

/** Height an image panel needs below its thumbnail (measured: ~500px with the four networks' presets). */
const PANEL_ROOM = 520;

interface StatusLine { severity?: Severity; text: string; fixId?: number }

/**
 * The media tray (v2, docs/media/v2): no card, a row of 56px thumbnails under the editor, one status line,
 * details in a panel anchored to the thumbnail. One component for the base (`profileId` null) and for a
 * customized profile. Writes to the store; uploads are simulated (no server), metadata is real.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-section',
    imports: [NgTemplateOutlet, SeverityIconComponent, CdkDrag, CdkDragPlaceholder, CdkDropList, CdkConnectedOverlay, CdkTrapFocus, ActionDropdownComponent, ActionDropdownTriggerDirective, ButtonComponent, CloseButtonComponent, LoaderComponent, SymbolComponent, TooltipDirective],
    template: `
        <input #fileInput type="file" accept="image/*,video/*" multiple hidden (change)="onFilesSelected($event)">
        @if (inherited()) {
            <!-- A customized profile that uses the base media: one row, read-only (Q3). -->
            @let pid = profileId()!;
            <div class="inherited-row">
                <span class="tray-label"><ap-symbol symbolId="multiple-images" size="sm" color="basic-grey"></ap-symbol>Media</span>
                @if (pasteNote()) {
                    <span class="status problem" role="status"><app-severity-icon type="info"></app-severity-icon>{{ pasteNote() }}</span>
                } @else {
                    <span class="caption">Same as base post</span>
                }
                @if (list().length) {
                    <div class="mini-thumbs" role="list" [attr.aria-label]="summary()">
                        @for (item of list().slice(0, 4); track item.id) {
                            <span class="mini-thumb" role="listitem" [apTooltip]="item.name ?? ''" apTooltipPosition="top">
                                @if (item.type === 'video') {
                                    <video [src]="item.url" [muted]="true" preload="metadata" [attr.aria-label]="item.name ?? 'Video ' + ($index + 1)"></video>
                                } @else {
                                    <img [src]="item.url" [alt]="item.alt ?? ''" [style]="cropStyle(item.crop)" />
                                }
                            </span>
                        }
                        @if (list().length > 4) { <span class="caption">+{{ list().length - 4 }}</span> }
                    </div>
                    @if (firstIssue(); as issue) {
                        <span [apTooltip]="issue.text" apTooltipPosition="top" [attr.aria-label]="issue.text"><app-severity-icon [type]="issue.type"></app-severity-icon></span>
                    }
                }
                <span class="push" [apTooltip]="list().length ? '' : noBaseMedia" apTooltipPosition="top">
                    <ap-button [config]="{ style: 'stroked', color: 'grey' }" [disabled]="!list().length" (click)="state.customizeMedia(pid)">Customize media</ap-button>
                </span>
            </div>
        } @else {
        <ng-template #refusals>
            @if (errors().length) {
                <!-- Refused files never enter the store: one line per kind of refusal, one close for all. -->
                <div class="refusals" role="alert">
                    <div class="refusal-lines">
                        @for (e of errors(); track e) {
                            <span class="status problem"><app-severity-icon type="error"></app-severity-icon>{{ e }}</span>
                        }
                    </div>
                    <ap-close-button ariaLabel="Dismiss upload errors" (closed)="errors.set([])"></ap-close-button>
                </div>
            }
        </ng-template>
        <div class="tray" [class.drag-over]="dragActive()" (dragover)="onCardDragOver($event)" (drop)="onCardDrop($event)">
            @if (list().length === 0) {
                <!-- Empty: one line (Q-B: "Media" as the line's label, no card header). -->
                <div class="tray-line">
                    <span class="tray-label"><ap-symbol symbolId="multiple-images" size="sm" color="basic-grey"></ap-symbol>Media</span>
                    <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="chevron-up" symbolPosition="right" [apActionDropdownTrigger]="uploadMenu">Browse files</ap-button>
                    @if (status(); as s) {
                        <span class="status" [class.problem]="s.severity">
                            @if (s.severity) { <app-severity-icon [type]="s.severity"></app-severity-icon> }
                            {{ s.text }}
                        </span>
                    } @else {
                        <span class="caption hint" [apTooltip]="emptyHint()" apTooltipPosition="top">{{ emptyHint() }}</span>
                    }
                    @if (profileId(); as pid) {
                        <ap-button class="push" [config]="{ style: 'ghost', color: 'blue' }" (click)="state.useBaseMedia(pid)">Use base media</ap-button>
                    }
                </div>
                <ng-container *ngTemplateOutlet="refusals"></ng-container>
            } @else {
                <div class="thumbs" role="list" aria-label="Media, in publishing order"
                     cdkDropList cdkDropListOrientation="mixed" [cdkDropListDisabled]="uploading()"
                     (cdkDropListDropped)="onDropped($event)">
                    @for (item of list(); track item.id) {
                        @let issue = issuesByMedia().get(item.id);
                        <div class="thumb" role="listitem" tabindex="0" cdkDrag
                             [attr.data-media-id]="item.id"
                             [attr.aria-label]="thumbLabel(item, $index) + (issue ? '. ' + issue.text : '')"
                             [attr.aria-describedby]="helpId()"
                             [class.uploading]="item.upload" [class.grabbed]="grabbed() === item.id" [class.open]="panelId() === item.id"
                             [class.sev-error]="issue?.type === 'error'" [class.sev-warning]="issue?.type === 'warning'"
                             (cdkDragStarted)="dragged = true" (cdkDragEnded)="endDrag()"
                             (click)="onThumbClick($event, item)"
                             (keydown)="onThumbKey($event, item, $index)" (blur)="onThumbBlur(item)">
                            <div class="drag-placeholder" *cdkDragPlaceholder></div>
                            @if (item.type === 'video') {
                                <video [src]="item.url" [muted]="true" preload="metadata" aria-hidden="true"></video>
                            } @else {
                                <img [src]="item.url" [alt]="item.alt ?? ''" [style]="cropStyle(item.crop)" />
                            }
                            @if (item.upload; as up) {
                                <!-- Mark 1: the upload covers everything. -->
                                <div class="upload-state" role="status">
                                    <ap-loader [diameter]="16" color="blue"></ap-loader>
                                    <span class="progress">{{ up.progress }}%</span>
                                </div>
                            } @else {
                                @if (issue) {
                                    <!-- Mark 2: rule problem, top left. -->
                                    <span class="mark issue" [apTooltip]="issue.text" apTooltipPosition="top"><app-severity-icon [type]="issue.type"></app-severity-icon></span>
                                }
                                @if (item.type === 'image') {
                                    <!-- Mark 3: alt text, bottom left, images only (X / Bluesky "+ALT", Q-E). -->
                                    @if (item.alt) {
                                        <span class="mark alt done" [apTooltip]="'Alternative text: ' + item.alt" apTooltipPosition="bottom">
                                            <ap-symbol symbolId="alt-text" size="xs" color="basic-grey"></ap-symbol>
                                        </span>
                                    } @else {
                                        <span class="mark alt-wrap" [apTooltip]="editLock()" [apTooltipDisabled]="!editLock()" apTooltipPosition="bottom">
                                            <button type="button" class="mark alt add" aria-label="Add alternative text" [disabled]="!!editLock()"
                                                    (click)="$event.stopPropagation(); openPanelById(item.id)">+ALT</button>
                                        </span>
                                    }
                                }
                                @if (item.type === 'video' && item.durationSec !== undefined) {
                                    <!-- Mark 4: a duration says "video" at 56px. -->
                                    <span class="mark duration">{{ duration(item.durationSec) }}</span>
                                }
                                <!-- Mark 5: delete, top right; on hover / focus, always on touch. -->
                                <span class="mark delete">
                                    <ap-close-button [ariaLabel]="item.type === 'video' ? 'Delete video' : 'Delete image'" (closed)="remove(item)"></ap-close-button>
                                </span>
                            }
                        </div>
                    }
                    <span class="add-wrap" [apTooltip]="uploading() ? waitUpload : ''" apTooltipPosition="top">
                        <button type="button" class="add-tile" aria-label="Add media" [disabled]="uploading()" [apActionDropdownTrigger]="uploadMenu">
                            <ap-symbol symbolId="plus" size="sm" color="basic-grey"></ap-symbol>
                        </button>
                    </span>
                </div>
                <ng-container *ngTemplateOutlet="refusals"></ng-container>
                <div class="tray-line status-line">
                    <span class="tray-label"><ap-symbol symbolId="multiple-images" size="sm" color="basic-grey"></ap-symbol>Media</span>
                    @if (status(); as s) {
                        <span class="status" [class.problem]="s.severity">
                            @if (s.severity) { <app-severity-icon [type]="s.severity"></app-severity-icon> }
                            {{ s.text }}
                        </span>
                        @if (s.fixId !== undefined) {
                            <ap-button [config]="{ style: 'ghost', color: 'blue' }" (click)="openPanelById(s.fixId)">Fix</ap-button>
                        }
                    }
                    @if (profileId(); as pid) {
                        <ap-button class="push" [config]="{ style: 'ghost', color: 'blue' }" (click)="state.useBaseMedia(pid)">Use base media</ap-button>
                    }
                </div>
                <span [id]="helpId()" class="visually-hidden">Press Enter to open details, Delete to remove. To reorder, press Space to pick up, the arrow keys to move, Space to drop, Escape to cancel.</span>
                <span class="visually-hidden" aria-live="polite">{{ announcement() }}</span>
            }

            @if (dragActive()) {
                <div class="drop-overlay" aria-hidden="true">
                    <ap-symbol symbolId="upload" size="sm" color="blue"></ap-symbol>
                    <span>Drag and drop files to upload</span>
                </div>
            }
            <ap-action-dropdown #uploadMenu [items]="uploadMenuItems()" (itemClick)="onUploadMenu($event)"></ap-action-dropdown>
        </div>

        <!-- Detail panel: a connected overlay anchored to the open thumbnail. No backdrop, so a click on another
             thumbnail moves the panel there in one click (the alt-text criterion). -->
        <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="panelOrigin()" [cdkConnectedOverlayOpen]="!!panelItem()"
            [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayFlexibleDimensions]="true" [cdkConnectedOverlayViewportMargin]="8"
            cdkConnectedOverlayPanelClass="media-panel-pane"
            (overlayOutsideClick)="onPanelOutside($event)" (detach)="closePanel(false)"
            (overlayKeydown)="$event.key === 'Escape' && cancelPanel()">
            @if (panelItem(); as m) {
                <div class="panel" role="dialog" [attr.aria-label]="m.type === 'video' ? 'Video details' : 'Image details'" cdkTrapFocus [cdkTrapFocusAutoCapture]="true">
                    <div class="panel-preview">
                        @if (m.type === 'video') {
                            <video [src]="m.url" [muted]="true" controls preload="metadata" [attr.aria-label]="m.name ?? 'Video'"></video>
                        } @else {
                            <div class="panel-frame" [style.aspect-ratio]="(m.crop?.ratio ?? m.width / m.height)">
                                <img [src]="m.url" [alt]="m.alt ?? ''" [style]="cropStyle(m.crop)" />
                            </div>
                        }
                    </div>
                    <p class="caption panel-meta">{{ meta(m) }}</p>
                    @if (m.type === 'image') {
                        <!-- Alt text: written as you type (Q-D); Escape puts back the text the panel opened with. -->
                        <div class="panel-field">
                            <div class="panel-field-head">
                                <label class="panel-label" [for]="altId()">Alternative text</label>
                                <span class="ai-wrap" [apTooltip]="notInProto" apTooltipPosition="top">
                                    <ap-button [config]="{ style: 'mermaid' }" symbolId="sparkles" [disabled]="true">Generate with AI</ap-button>
                                </span>
                            </div>
                            <div class="ap-textarea-field">
                                <textarea [id]="altId()" rows="3" [value]="m.alt ?? ''" [attr.maxlength]="altMax()" [disabled]="!!editLock()" cdkFocusInitial
                                          placeholder="Describe the image for people who use screen readers"
                                          (input)="setAlt(m, $any($event.target).value)"></textarea>
                            </div>
                            @if (altMax(); as max) {
                            <span class="caption counter">
                                {{ (m.alt ?? '').length }} / {{ max }} characters
                                @if (mixedLimits()) {
                                    <span [apTooltip]="minLimitText()" apTooltipPosition="top" tabindex="0" [attr.aria-label]="minLimitText()"><app-severity-icon type="info"></app-severity-icon></span>
                                }
                            </span>
                            }
                        </div>
                        <!-- Common crop in one click: the selected networks' presets + Original, centred (Q4). -->
                        <div class="panel-field">
                            <span class="panel-label" [id]="ratioId()">Ratio</span>
                            <div class="ratios" role="group" [attr.aria-labelledby]="ratioId()" [apTooltip]="cropLock()" [apTooltipDisabled]="!cropLock()" apTooltipPosition="top">
                                @for (r of ratioOptions(m); track r.text) {
                                    <ap-button [config]="{ style: 'stroked', color: r.active ? 'blue' : 'grey' }" [disabled]="!!cropLock()"
                                               [ariaLabel]="r.text + (r.active ? ', selected' : '')" [attr.title]="r.title" (click)="setRatio(m, r.ratio)">{{ r.text }}</ap-button>
                                }
                            </div>
                        </div>
                    }
                    <div class="panel-footer">
                        <ap-button [config]="{ style: 'ghost', color: 'red' }" (click)="remove(m)">{{ m.type === 'video' ? 'Delete video' : 'Delete image' }}</ap-button>
                        <span class="push"></span>
                        @if (m.type === 'image') {
                            <span [apTooltip]="cropLock()" [apTooltipDisabled]="!cropLock()" apTooltipPosition="top">
                                <ap-button [config]="{ style: 'ghost', color: 'blue' }" [disabled]="!!cropLock()" (click)="openEditor(m)">Adjust crop</ap-button>
                            </span>
                            <ap-button [config]="{ style: 'primary', color: 'blue' }" (click)="closePanel(true)">Done</ap-button>
                        } @else {
                            <ap-button [config]="{ style: 'primary', color: 'blue' }" cdkFocusInitial (click)="closePanel(true)">Done</ap-button>
                        }
                    </div>
                </div>
            }
        </ng-template>
        }
    `,
    styles: [`
        :host { display: block; }
        .caption { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); margin: 0; }
        .push { margin-left: auto; }
        .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

        /* "Media" leads the line: the block's only title (Q-B). */
        .tray-label {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); flex-shrink: 0;
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight);
            line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default);
        }
        .tray { position: relative; border-radius: var(--sys-border-radius-md); }
        .tray-line { display: flex; align-items: center; gap: var(--ref-spacing-xs); min-height: 36px; }
        .status-line { flex-wrap: wrap; }
        .status-line { margin-top: var(--ref-spacing-xxxs); min-height: 0; }
        /* One line, whatever the width: the full hint is in the tooltip. */
        .hint { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .status { display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .status.problem { color: var(--sys-text-color-default); }
        .refusals { display: flex; align-items: flex-start; gap: var(--ref-spacing-xxs); margin-top: var(--ref-spacing-xxxs); }
        .refusal-lines { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }

        /* Only in a customization card, which gives the padding: same line as the tray's empty state. */
        .inherited-row { display: flex; align-items: center; gap: var(--ref-spacing-xs); min-height: 36px; flex-wrap: wrap; }
        .mini-thumbs { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .mini-thumb { width: 32px; height: 32px; border-radius: var(--ref-border-radius-sm); overflow: hidden; flex-shrink: 0; }
        .mini-thumb img, .mini-thumb video { width: 100%; height: 100%; object-fit: cover; display: block; }

        /* 56px thumbnails 8px apart, wrapping: never a horizontal scroll that hides media. */
        .thumbs { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs); }
        .drag-placeholder {
            width: 56px; height: 56px; border-radius: var(--sys-border-radius-md);
            border: 1.5px dashed var(--ref-color-electric-blue-100); background: var(--ref-color-electric-blue-05);
        }
        .cdk-drag-animating, .thumbs.cdk-drop-list-dragging .thumb:not(.cdk-drag-placeholder) { transition: transform 200ms ease; }
        .add-wrap { display: inline-flex; }
        .add-tile {
            width: 56px; height: 56px; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
            background: var(--ref-color-white); border: 1px dashed var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md);
            &:hover:not(:disabled) { border-color: var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
            &:disabled { cursor: default; }
        }

        /* The thumbnail is this block's one bold element: it states upload, problem, alt and duration without words. */
        .thumb {
            position: relative; width: 56px; height: 56px; flex-shrink: 0; border-radius: var(--sys-border-radius-md); overflow: hidden;
            scroll-margin-top: var(--ref-spacing-xxxl); /* keeps the editor's last lines in view when a panel opens */
            background: var(--ref-color-grey-05); cursor: pointer;
            img, video { width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; }
            &::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; }
            &.sev-error::after { box-shadow: inset 0 0 0 2px var(--ref-color-red-100); }
            &.sev-warning::after { box-shadow: inset 0 0 0 2px var(--ref-color-tag-orange-150); }
            &:focus-visible, &.grabbed, &.open { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
            &.cdk-drag-preview { cursor: grabbing; }
            &.uploading img, &.uploading video { filter: blur(2px); opacity: 0.5; }
        }
        .mark { position: absolute; display: flex; align-items: center; justify-content: center; }
        .mark.issue { top: 2px; left: 2px; border-radius: 50%; background: var(--ref-color-white); }
        .mark.duration {
            right: 2px; bottom: 2px; padding: 0 var(--ref-spacing-xxxs); border-radius: var(--sys-border-radius-sm);
            background: var(--ref-color-white); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
        }
        .mark.delete { top: 2px; right: 2px; border-radius: 50%; background: var(--ref-color-white); opacity: 0; transition: opacity 0.15s; }
        .thumb:hover .mark.delete, .thumb:focus-within .mark.delete, .thumb:focus .mark.delete { opacity: 1; }
        @media (hover: none) { .mark.delete { opacity: 1; } }
        .upload-state { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xxxs); }
        .progress { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height); color: var(--ref-color-electric-blue-100); }

        .tray.drag-over { outline: 1.5px dashed var(--ref-color-electric-blue-100); outline-offset: var(--ref-spacing-xxxs); }
        .drop-overlay {
            position: absolute; inset: 0; z-index: 10; pointer-events: none; border-radius: inherit;
            display: flex; align-items: center; justify-content: center; gap: var(--ref-spacing-xxs);
            background: var(--ref-color-electric-blue-05);
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--ref-color-electric-blue-100);
        }

        /* Detail panel: floats above the page, so it takes the dropdown elevation (house rule: floating only). */
        .panel {
            /* 360, not 320: the eight distinct presets of all four networks then fit on two rows. */
            width: 360px; box-sizing: border-box; display: flex; flex-direction: column; gap: var(--ref-spacing-xs);
            padding: var(--ref-spacing-sm); background: var(--ref-color-white);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg);
            box-shadow: var(--comp-action-dropdown-box-shadow);
            /* When neither below nor above has room, the panel scrolls rather than cover the thumbnails (pane: styles.scss). */
            min-height: 0; overflow-y: auto;
        }
        .counter { display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); align-self: flex-end; }
        .panel-preview { display: flex; justify-content: center; flex-shrink: 0; height: 120px; border-radius: var(--sys-border-radius-md); background: var(--ref-color-grey-05); overflow: hidden; }
        .panel-preview video { width: 100%; height: 100%; object-fit: contain; }
        .panel-frame { height: 100%; max-width: 100%; overflow: hidden; }
        .panel-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .panel-meta { overflow-wrap: anywhere; }
        .panel-footer { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .panel-field { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); align-items: flex-start; }
        .panel-field > .ap-textarea-field { align-self: stretch; }
        .panel-field-head { display: flex; align-items: center; justify-content: space-between; align-self: stretch; }
        .panel-label { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .ai-wrap { display: inline-flex; }
        .ratios { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs); }

        /* "+ALT" is an acronym chip (X / Bluesky convention), not a styled uppercase label (house rule). */
        .mark.alt-wrap { left: 2px; bottom: 2px; }
        .mark.alt { left: 2px; bottom: 2px; height: 16px; border-radius: var(--sys-border-radius-sm); background: var(--ref-color-white); }
        .mark.alt-wrap .mark.alt { position: static; }
        .mark.alt.done { width: 16px; }
        .mark.alt.add {
            border: none; padding: 0 var(--ref-spacing-xxxs); cursor: pointer; color: var(--ref-color-electric-blue-100);
            font-family: inherit; font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: 16px;
            &:hover:not(:disabled) { background: var(--ref-color-electric-blue-10); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 1px; }
            &:disabled { cursor: default; color: var(--sys-text-color-light); }
        }
    `],
})
export class MediaSectionComponent {
    state = inject(ComposeStateService);
    private dialog = inject(MatDialog);
    private host = inject(ElementRef<HTMLElement>);
    private cdr = inject(ChangeDetectorRef);
    private fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
    private timers = new Set<ReturnType<typeof setInterval>>();

    /** null = the base post; else the customized profile whose media this tray edits. */
    profileId = input<string | null>(null);
    target = computed(() => this.profileId());
    helpId = computed(() => `media-reorder-help-${this.target() ?? 'base'}`);

    dragActive = signal(false);
    private dragTimer?: ReturnType<typeof setTimeout>;
    errors = signal<string[]>([]);
    readonly waitUpload = WAIT_UPLOAD;
    readonly notInProto = NOT_IN_PROTO;
    altId = computed(() => `media-alt-${this.target() ?? 'base'}`);
    ratioId = computed(() => `media-ratio-${this.target() ?? 'base'}`);
    readonly positions = PANEL_POSITIONS;

    /** A customized profile that still shows the base media: read-only, every write is blocked. */
    inherited = computed(() => { const pid = this.profileId(); return pid !== null && !this.state.hasOwnMedia(pid); });
    list = computed(() => { const pid = this.target(); return this.inherited() ? this.state.getDisplayMedia(pid!) : this.state.mediaOf(pid); });
    // Prod wording (publishing-composer): a profile can't have its own media without base media.
    readonly noBaseMedia = 'It is not possible to upload a file in the Previews if there is no file uploaded in central input.';
    uploading = computed(() => this.list().some(m => m.upload));
    networks = computed(() => {
        const pid = this.target();
        return pid ? [this.state.profileNetwork(pid)] : this.state.selectedNetworks();
    });
    limitHint = computed(() => mediaLimitHint(this.networks()));
    /** Empty line: prod "Drag & drop files anywhere" on the base (the whole column takes files); a profile only takes them on its tray. */
    emptyHint = computed(() => (this.target() === null ? ['Drag & drop files anywhere', this.limitHint()] : [this.limitHint()]).filter(Boolean).join(' · '));
    summary = computed(() => {
        const videos = this.list().filter(m => m.type === 'video').length;
        const images = this.list().length - videos;
        const part = (n: number, w: string) => (n ? `${n} ${w}${n > 1 ? 's' : ''}` : '');
        return [part(images, 'image'), part(videos, 'video')].filter(Boolean).join(', ');
    });

    uploadMenuItems = computed<ActionDropdownItem[]>(() => {
        const busy = this.uploading();
        return [
            { name: 'computer', label: 'Upload from computer', startSymbolId: 'laptop', disabled: busy, itemTooltipText: busy ? WAIT_UPLOAD : undefined },
            { name: 'library', label: 'Upload from Library', startSymbolId: 'feature-library', disabled: busy, itemTooltipText: busy ? WAIT_UPLOAD : undefined },
            { name: 'gdrive', label: 'Upload from Google Drive', startSymbolId: 'google-drive-official', disabled: true, itemTooltipText: NOT_IN_PROTO },
            { name: 'canva', label: 'Import from Canva', startSymbolId: 'canva-official', disabled: true, itemTooltipText: NOT_IN_PROTO },
        ];
    });

    constructor() {
        inject(DestroyRef).onDestroy(() => this.timers.forEach(clearInterval));
    }

    duration = formatDuration;
    cropStyle = cropStyle;

    /** Profiles whose rules apply here: for the base, every selected profile that shows the base media; else this one. */
    private judgedProfiles = computed(() => {
        const pid = this.target();
        return pid ? [pid] : this.state.selectedProfiles().filter(p => !this.state.hasOwnMedia(p.id)).map(p => p.id);
    });
    /** Every issue with its network label. */
    private issues = computed(() => this.judgedProfiles().flatMap(id =>
        this.state.mediaIssuesFor(id).map(issue => ({ ...issue, network: NETWORK_RULES[this.state.profileNetwork(id)].label }))));

    /** Thumbnail marks (MEDIA.md §3.1): one entry per media, worst severity + "Network: title" lines. */
    issuesByMedia = computed(() => {
        const acc = new Map<number, { type: 'error' | 'warning'; lines: Set<string> }>();
        for (const issue of this.issues()) {
            for (const mid of issue.mediaIds) {
                const e = acc.get(mid) ?? { type: 'warning' as const, lines: new Set<string>() };
                if (issue.type === 'error') e.type = 'error';
                e.lines.add(`${issue.network}: ${issue.title}`);
                acc.set(mid, e);
            }
        }
        return new Map([...acc].map(([id, e]) => [id, { type: e.type, text: [...e.lines].join(' · ') }]));
    });

    /** Inherited row: one severity icon for all thumbnails, errors first. */
    firstIssue = computed(() => {
        const all = [...this.issuesByMedia().values()];
        if (!all.length) return null;
        return { type: all.some(i => i.type === 'error') ? 'error' as const : 'warning' as const, text: [...new Set(all.map(i => i.text))].join(' · ') };
    });

    /**
     * One status line, in this order: media required > rules summary > count and limit (upload refusals stack
     * apart). Ratio problems get a crop sentence and Fix; every other rule keeps its prod title (Q2).
     */
    status = computed<StatusLine | null>(() => {
        const issues = this.issues();
        if (!this.list().length) {
            return issues.some(i => i.kind === 'MEDIA_REQUIRED') ? { severity: 'error', text: 'An image or a video is required' } : null;
        }
        const ratio = (type: 'error' | 'warning') => {
            const hits = issues.filter(i => i.type === type && (i.kind === 'IMAGE_RATIO_RANGE' || i.kind === 'IMAGE_RECOMMENDED_RATIO'));
            const ids = [...new Set(hits.flatMap(i => i.mediaIds))];
            const where = [...new Set(hits.map(i => i.network))].join(', ');
            return { ids, where };
        };
        const n = (count: number) => `${count} image${count > 1 ? 's' : ''}`;
        /** Non-ratio issues grouped by prod title: "Facebook, LinkedIn: Mixed media aren't allowed". */
        const others = (type: 'error' | 'warning') => {
            const byTitle = new Map<string, string[]>();
            for (const i of issues) {
                if (i.type !== type || !i.mediaIds.length || i.kind === 'IMAGE_RATIO_RANGE' || i.kind === 'IMAGE_RECOMMENDED_RATIO') continue;
                byTitle.set(i.title, [...new Set([...(byTitle.get(i.title) ?? []), i.network])]);
            }
            return [...byTitle].map(([title, nets]) => ({ title, network: nets.join(', ') }));
        };
        const more = (rest: number) => (rest > 0 ? ` (+${rest} more)` : '');

        const crop = ratio('error');
        const errs = others('error');
        if (crop.ids.length) {
            return { severity: 'error', text: `${n(crop.ids.length)} need${crop.ids.length > 1 ? '' : 's'} cropping for ${crop.where}${more(errs.length)}`, fixId: crop.ids[0] };
        }
        if (errs.length) return { severity: 'error', text: `${errs[0].network}: ${errs[0].title}${more(errs.length - 1)}` };
        const soft = ratio('warning');
        const warns = others('warning');
        if (soft.ids.length) {
            return { severity: 'warning', text: `${n(soft.ids.length)} ${soft.ids.length > 1 ? "aren't" : "isn't"} in the recommended ratio for ${soft.where}${more(warns.length)}`, fixId: soft.ids[0] };
        }
        if (warns.length) return { severity: 'warning', text: `${warns[0].network}: ${warns[0].title}${more(warns.length - 1)}` };

        const videos = this.list().filter(m => m.type === 'video').length;
        const count = mediaCountLine(this.networks(), this.list().length - videos, videos);
        return { text: count ? `${this.summary()} · ${count}` : this.summary() };
    });

    thumbLabel(item: MediaItem, index: number): string {
        const kind = item.type === 'video' ? 'Video' : 'Image';
        return `${kind} ${index + 1} of ${this.list().length}${item.name ? ', ' + item.name : ''}`;
    }

    meta(m: MediaItem): string {
        return [m.name, `${m.width} × ${m.height}`, m.sizeBytes ? formatSize(m.sizeBytes) : '', m.durationSec !== undefined ? formatDuration(m.durationSec) : '']
            .filter(Boolean).join(' · ');
    }

    /** Crop presets and the alt limit come from the selected networks; an upload in flight locks every edit. */
    editLock = computed(() => {
        if (this.uploading()) return WAIT_UPLOAD;
        if (this.networks().length === 0) return 'Select a social profile first';
        return '';
    });

    /** Prod forbids cropping while an Instagram profile has user or product tags. */
    private tagged = computed(() => {
        const pid = this.target();
        const ids = pid ? [pid] : this.state.selectedProfiles().map(p => p.id);
        return ids.some(id => this.state.profileNetwork(id) === 'instagram'
            && (this.state.optionsFor('instagram', id).userTags.length > 0 || this.state.optionsFor('instagram', id).productTags.length > 0));
    });
    cropLock = computed(() => this.editLock() || (this.tagged() ? 'You cannot crop an image while it has tags' : ''));

    // No profile selected: no limit to show (the field is locked by editLock anyway).
    altMax = computed(() => (this.networks().length ? Math.min(...this.networks().map(n => ALT_TEXT_MAX[n])) : null));
    mixedLimits = computed(() => new Set(this.networks().map(n => ALT_TEXT_MAX[n])).size > 1);
    // Prod wording (publishing-composer), with the network that sets the limit.
    minLimitText = computed(() => {
        const n = this.networks().find(x => ALT_TEXT_MAX[x] === this.altMax())!;
        return `Character limit is set to the minimum supported across selected networks (${NETWORK_RULES[n].label}: ${this.altMax()}). You can customize per profile in Previews.`;
    });

    /** Original + the selected networks' prod presets, one button per distinct ratio. */
    ratioOptions(m: MediaItem): { text: string; title: string; ratio: number | null; active: boolean }[] {
        const current = m.crop?.ratio ?? null;
        const seen = new Map<string, { text: string; titles: string[]; ratio: number }>();
        for (const n of this.networks()) {
            for (const p of PRESETS[n]) {
                const e = seen.get(p.text) ?? { text: p.text, titles: [], ratio: p.ratio };
                e.titles.push(`${NETWORK_RULES[n].label} ${p.label.toLowerCase()}`);
                seen.set(p.text, e);
            }
        }
        return [
            { text: 'Original', title: formatRatio(m.width / m.height), ratio: null, active: current === null },
            ...[...seen.values()].map(e => ({ text: e.text, title: e.titles.join(', '), ratio: e.ratio, active: current !== null && Math.abs(current - e.ratio) < 0.01 })),
        ];
    }

    setRatio(m: MediaItem, ratio: number | null): void {
        const crop: MediaCrop | undefined = ratio === null ? undefined : { ratio, x: 50, y: 50, zoom: 1 };
        this.state.updateMedia(this.target(), m.id, { crop });
    }

    setAlt(m: MediaItem, alt: string): void {
        this.state.updateMedia(this.target(), m.id, { alt: alt || undefined });
    }

    // ── Detail panel ────────────────────────────────────────────────────────
    panelId = signal<number | null>(null);
    panelItem = computed(() => this.list().find(m => m.id === this.panelId()) ?? null);
    private originEl = signal<HTMLElement | null>(null);
    panelOrigin = computed(() => this.originEl() ?? (this.host.nativeElement as HTMLElement));
    /** A drag can end on a click (same mouseup): skip that one, then forget the drag. */
    dragged = false;
    endDrag(): void {
        setTimeout(() => (this.dragged = false));
    }

    onThumbClick(e: MouseEvent, item: MediaItem): void {
        if (this.dragged) { this.dragged = false; return; }
        // Same rule as the keyboard: no panel while an upload runs (deleting a half-uploaded item would let Undo bring it back stuck).
        if (this.uploading()) return;
        if ((e.target as Element).closest('ap-close-button, .mark.issue button')) return;
        this.openPanel(item, e.currentTarget as HTMLElement);
    }

    /** Alt text as it was when the panel opened on this media: Escape restores it (interaction-patterns §9). */
    private altAtOpen: string | undefined;

    openPanel(item: MediaItem, el: HTMLElement): void {
        if (this.panelId() !== item.id) this.tidyAlt();
        this.altAtOpen = item.alt;
        // Room for the whole panel below the thumbnail, else bring the tray up first (scroll-margin-top in the styles).
        if (window.innerHeight - el.getBoundingClientRect().bottom < PANEL_ROOM) el.scrollIntoView({ block: 'start' });
        this.originEl.set(el);
        this.panelId.set(item.id);
        // "One click, then type": focus the alt field, also when re-anchoring (the focus trap only captures on creation).
        setTimeout(() => document.getElementById(this.altId())?.focus());
    }

    openPanelById(id: number): void {
        const el = this.thumbEl(id);
        const item = this.list().find(m => m.id === id);
        if (el && item) this.openPanel(item, el);
    }

    cancelPanel(): void {
        const m = this.panelItem();
        if (m && m.type === 'image') this.state.updateMedia(this.target(), m.id, { alt: this.altAtOpen });
        this.closePanel(true);
    }

    /** Trim once, when leaving the media: trimming on each keystroke would eat the space being typed. */
    private tidyAlt(): void {
        const m = this.panelItem();
        if (m?.alt !== undefined && m.alt.trim() !== m.alt) this.state.updateMedia(this.target(), m.id, { alt: m.alt.trim() || undefined });
    }

    /** A click on one of this tray's thumbnails re-anchors the panel (handled by the thumbnail): keep it open. */
    onPanelOutside(e: MouseEvent): void {
        const t = e.target as Element | null;
        if (t && this.host.nativeElement.contains(t) && t.closest('.thumb')) return;
        // The DS dropdowns and tooltips render in the overlay container too: not an outside click.
        if (t?.closest('.cdk-overlay-container')) return;
        this.closePanel(false);
    }

    closePanel(refocus: boolean): void {
        const id = this.panelId();
        if (id === null) return;
        this.tidyAlt();
        this.panelId.set(null);
        if (refocus) this.thumbEl(id)?.focus();
    }

    private thumbEl(id: number): HTMLElement | null {
        return this.host.nativeElement.querySelector(`[data-media-id="${id}"]`);
    }

    /** Q1: immediate, Undo in the snackbar. Focus goes to the next thumbnail, else the add tile. */
    remove(item: MediaItem): void {
        const list = this.list();
        const index = list.findIndex(m => m.id === item.id);
        const next = list[index + 1] ?? list[index - 1];
        if (this.panelId() === item.id) this.panelId.set(null);
        this.state.removeMedia(this.target(), item.id);
        this.cdr.detectChanges();
        (next ? this.thumbEl(next.id) : this.host.nativeElement.querySelector('.add-tile, .tray-line ap-button button'))?.focus();
    }

    // ── Reorder: mouse (CDK) and keyboard (Space / arrows / Escape, announced) ──
    grabbed = signal<number | null>(null);
    announcement = signal('');
    private grabOrigin = 0;

    onDropped(e: CdkDragDrop<unknown>): void {
        this.state.reorderMedia(this.target(), e.previousIndex, e.currentIndex);
    }

    onThumbKey(e: KeyboardEvent, item: MediaItem, index: number): void {
        if (e.target !== e.currentTarget || this.uploading()) return;
        const total = this.list().length;
        const name = item.type === 'video' ? 'Video' : 'Image';
        // Q-G: Enter opens the details, Space picks up (v1 grabbed on both).
        if (e.key === 'Enter' && this.grabbed() !== item.id) {
            e.preventDefault();
            this.openPanel(item, e.currentTarget as HTMLElement);
            return;
        }
        if ((e.key === 'Delete' || e.key === 'Backspace') && this.grabbed() !== item.id) {
            e.preventDefault();
            this.remove(item);
            return;
        }
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (this.grabbed() === item.id) {
                this.grabbed.set(null);
                this.announcement.set(`${name} dropped at position ${index + 1} of ${total}`);
            } else {
                this.grabbed.set(item.id);
                this.grabOrigin = index;
                this.announcement.set(`${name} ${index + 1} of ${total} picked up. Use the arrow keys to move it, Space to drop, Escape to cancel.`);
            }
            return;
        }
        if (this.grabbed() !== item.id) return;
        const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
        if (step) {
            e.preventDefault();
            const to = index + step;
            if (to < 0 || to >= total) return;
            this.state.reorderMedia(this.target(), index, to);
            this.announcement.set(`Moved to position ${to + 1} of ${total}`);
            this.refocus(item.id);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            this.state.reorderMedia(this.target(), index, this.grabOrigin);
            this.grabbed.set(null);
            this.announcement.set(`Reorder cancelled, ${name.toLowerCase()} back at position ${this.grabOrigin + 1}`);
            this.refocus(item.id);
        }
    }

    onThumbBlur(item: MediaItem): void {
        // Moving the node in the DOM blurs it: only drop when focus really left.
        setTimeout(() => {
            if (this.grabbed() === item.id && document.activeElement !== this.thumbEl(item.id)) this.grabbed.set(null);
        });
    }

    // Render now and refocus in the same task, so a fast key burst never lands on <body>.
    private refocus(id: number): void {
        this.cdr.detectChanges();
        this.thumbEl(id)?.focus();
    }

    onUploadMenu(item: ActionDropdownItem): void {
        if (this.inherited()) return;
        if (item.name === 'computer') this.fileInput().nativeElement.click();
        if (item.name === 'library') this.openLibrary();
    }

    /** Fine crop (pan + zoom): the reduced editor modal, Cancel / Save. Locked media never get here (Adjust crop is disabled). */
    openEditor(media: MediaItem): void {
        if (this.inherited() || this.cropLock()) return;
        const target = this.target();
        const data: MediaEditorData = { item: media, networks: this.networks() };
        this.closePanel(false);
        ModalComponent.openDialog(this.dialog, { matDialogConfig: { data } }, MediaEditorModalComponent)
            .afterClosed().subscribe((result: MediaEditorResult | undefined) => {
                if (result) this.state.updateMedia(target, media.id, { crop: result.crop });
                // Back where the user was: the thumbnail and its panel.
                setTimeout(() => this.openPanelById(media.id));
            });
    }

    onFilesSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        this.addFiles(Array.from(input.files ?? []));
        input.value = '';
    }

    // ── Drag and drop: the tray always; the whole Compose column for the base (prod "anywhere") ──
    private hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    // offsetParent: the base tray sits in a hidden tab while Customized posts is shown.
    private inColumn = (e: DragEvent) => this.target() === null && this.host.nativeElement.offsetParent !== null && !!(e.target as Element | null)?.closest?.('app-compose-panel');

    private markDragging(): void {
        this.dragActive.set(true);
        clearTimeout(this.dragTimer);
        // dragover fires every ~50ms while hovering: no dragover for 150ms means the drag left.
        this.dragTimer = setTimeout(() => this.dragActive.set(false), 150);
    }

    onCardDragOver(e: DragEvent): void {
        if (!this.hasFiles(e)) return;
        e.preventDefault();
        if (!this.inherited()) this.markDragging();
    }

    onCardDrop(e: DragEvent): void {
        if (!this.hasFiles(e)) return;
        e.preventDefault();
        this.dragActive.set(false);
        if (this.inherited()) return;
        this.addFiles(Array.from(e.dataTransfer!.files));
    }

    @HostListener('document:dragover', ['$event'])
    onColumnDragOver(e: DragEvent): void {
        if (e.defaultPrevented || !this.hasFiles(e) || !this.inColumn(e)) return;
        e.preventDefault();
        this.markDragging();
    }

    @HostListener('document:drop', ['$event'])
    onColumnDrop(e: DragEvent): void {
        if (e.defaultPrevented || !this.hasFiles(e) || !this.inColumn(e)) return;
        this.onCardDrop(e);
        this.host.nativeElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // ── Paste: files only (never text), into the tray of the editor that has focus ──
    /** Set when files are pasted on a profile that still uses the base media. */
    pasteNote = signal('');
    private pasteTimer?: ReturnType<typeof setTimeout>;

    /**
     * post-editor's onPaste prevents the default (text goes through its own insert) without stopping
     * propagation, so the paste reaches the document. Exactly one tray handles it: the base one (visible)
     * for a paste outside any customization card, else the tray of the card the paste came from.
     */
    @HostListener('document:paste', ['$event'])
    onPaste(e: ClipboardEvent): void {
        // Text with files (a copy from Excel or Word ships a picture of the cells too): the editor takes the text, no upload.
        if (e.clipboardData?.getData('text/plain').trim()) return;
        const files = Array.from(e.clipboardData?.files ?? []);
        const from = e.target as Element | null;
        if (!files.length || !from?.closest?.('app-compose-panel')) return;
        const card = from.closest('app-customization-card');
        const mine = this.target() === null
            ? card === null && this.host.nativeElement.offsetParent !== null
            : card !== null && card === this.host.nativeElement.closest('app-customization-card');
        if (!mine) return;
        if (this.inherited()) {
            this.pasteNote.set('Customize media to add files to this profile');
            clearTimeout(this.pasteTimer);
            this.pasteTimer = setTimeout(() => this.pasteNote.set(''), 6000);
            return;
        }
        this.addFiles(files);
    }

    // ── Upload ──────────────────────────────────────────────────────────────
    /** Prod upload checks (type, size), then real metadata, then a simulated progress. */
    async addFiles(files: File[]): Promise<void> {
        if (!files.length || this.inherited()) return;
        const errors: string[] = [];
        const extOf = (f: File) => f.name.split('.').pop()?.toLowerCase() ?? f.type;
        const supported = (f: File) => f.type.startsWith('image/') || f.type.startsWith('video/');
        const cap = (f: File) => (f.type.startsWith('video/') ? UPLOAD_MAX_BYTES.video : f.type === 'image/gif' ? UPLOAD_MAX_BYTES.gif : UPLOAD_MAX_BYTES.image);
        const mb = (b: number) => Math.round(b / MB);

        const refused = files.filter(f => !supported(f));
        if (refused.length === 1) errors.push(`Upload unsuccessful. This file type is not supported (${extOf(refused[0])})`);
        if (refused.length > 1) errors.push(`Upload unsuccessful. These files type are not supported (${[...new Set(refused.map(extOf))].join(', ')})`);
        const tooLarge = files.filter(f => supported(f) && f.size > cap(f));
        if (tooLarge.length === 1) errors.push(`The file you uploaded is too large (${mb(tooLarge[0].size)}MB). Maximum size: ${mb(cap(tooLarge[0]))}MB`);
        if (tooLarge.length > 1) errors.push(`${tooLarge.length} files you uploaded are too large. Maximum size: ${mb(cap(tooLarge[0]))}MB`);

        const accepted = files.filter(f => supported(f) && f.size <= cap(f));
        // Refusals stay until closed or until the next add that succeeds.
        if (errors.length || accepted.length) this.errors.set(errors);
        const target = this.target();
        for (const file of accepted) {
            try {
                const item = await readMedia(file);
                this.state.addMedia(target, [item]);
                this.simulateUpload(target, item);
            } catch {
                this.errors.update(list => [...list, 'An error has occurred during the upload']);
            }
        }
    }

    // ponytail: fake progress (~1-2.5 s by size); a real upload would report XHR progress here.
    private simulateUpload(target: string | null, item: MediaItem): void {
        const total = 900 + Math.min(((item.sizeBytes ?? 0) / MB) * 60, 1600);
        const started = Date.now();
        const timer = setInterval(() => {
            const progress = Math.min(100, Math.round(((Date.now() - started) / total) * 100));
            this.state.updateMedia(target, item.id, { upload: progress < 100 ? { progress } : undefined });
            if (progress >= 100) {
                clearInterval(timer);
                this.timers.delete(timer);
            }
        }, 100);
        this.timers.add(timer);
    }

    private openLibrary(): void {
        const target = this.target();
        ModalComponent.openDialog(this.dialog, {}, MediaLibraryModalComponent)
            .afterClosed().subscribe(assets => {
                if (assets?.length) {
                    this.errors.set([]);
                    this.state.addMedia(target, assets.map(a => ({ ...a, id: ++nextId })));
                }
            });
    }
}

/** Reads real dimensions (and duration for a video) from a local file. */
function readMedia(file: File): Promise<MediaItem> {
    const url = URL.createObjectURL(file);
    const base = { id: ++nextId, url, name: file.name, mime: file.type, sizeBytes: file.size, upload: { progress: 0 } };
    return new Promise((resolve, reject) => {
        if (file.type.startsWith('video/')) {
            const v = document.createElement('video');
            v.preload = 'metadata';
            v.onloadedmetadata = () => resolve({ ...base, type: 'video', width: v.videoWidth, height: v.videoHeight, durationSec: Number.isFinite(v.duration) ? v.duration : undefined });
            v.onerror = reject;
            v.src = url;
        } else {
            const img = new Image();
            img.onload = () => resolve({ ...base, type: 'image', width: img.naturalWidth, height: img.naturalHeight });
            img.onerror = reject;
            img.src = url;
        }
    });
}
