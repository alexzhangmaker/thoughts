export const DEFAULT_SETTINGS = {
    // Global
    'editor-font-family': 'ui-sans-serif, system-ui, sans-serif',
    'editor-base-size': '16px',
    'editor-text-color': '#333333',
    'editor-bg-color': '#ffffff',

    // Headings
    'h1-color': '#111827',
    'h1-size': '2.25em',
    'h2-color': '#374151',
    'h2-size': '1.75em',
    'h3-color': '#4b5563',
    'h3-size': '1.5em',

    // Content
    'link-color': '#2563eb',
    'code-bg-color': '#f3f4f6',
    'code-font-family': 'ui-monospace, monospace',
    'quote-color': '#6b7280',
    'quote-border-color': '#e5e7eb'
};

export const PRESETS = {
    'default': {
        name: 'Default',
        settings: DEFAULT_SETTINGS
    },
    'medium': {
        name: 'Medium Style',
        settings: {
            'editor-font-family': '"Charter", "Georgia", "Cambria", "Times New Roman", serif',
            'editor-base-size': '20px',
            'editor-text-color': '#292929',
            'editor-bg-color': '#ffffff',

            'h1-color': 'rgba(41, 41, 41, 1)',
            'h1-size': '42px',
            'h2-color': 'rgba(41, 41, 41, 1)',
            'h2-size': '32px',
            'h3-color': 'rgba(41, 41, 41, 1)',
            'h3-size': '24px',

            'link-color': '#1a8917', // Medium Green
            'code-bg-color': '#f2f2f2',
            'code-font-family': 'Menlo, Monaco, "Courier New", Courier, monospace',
            'quote-color': '#757575',
            'quote-border-color': '#292929'
        }
    }
};

export class SettingsManager {
    constructor() {
        this.settings = this.loadSettings();
        // Ensure defaults are populated if new keys are added
        this.settings = { ...DEFAULT_SETTINGS, ...this.settings };
        this.applyStyles();
        this.createStyleElement();
    }

    loadSettings() {
        const stored = localStorage.getItem('thoughts_editor_settings');
        return stored ? JSON.parse(stored) : { ...DEFAULT_SETTINGS };
    }

    saveSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };
        localStorage.setItem('thoughts_editor_settings', JSON.stringify(this.settings));
        this.applyStyles();
    }

    createStyleElement() {
        if (!document.getElementById('dynamic-editor-styles')) {
            const style = document.createElement('style');
            style.id = 'dynamic-editor-styles';
            document.head.appendChild(style);
            this.styleEl = style;
        } else {
            this.styleEl = document.getElementById('dynamic-editor-styles');
        }
        this.applyStyles();
    }

    applyStyles() {
        if (!this.styleEl && typeof document !== 'undefined') {
            this.styleEl = document.getElementById('dynamic-editor-styles');
        }
        if (!this.styleEl) return;

        const s = { ...DEFAULT_SETTINGS, ...this.settings }; // Fallback
        const css = `
            .ProseMirror {
                font-family: ${s['editor-font-family']};
                font-size: ${s['editor-base-size']};
                color: ${s['editor-text-color']};
                background-color: ${s['editor-bg-color']};
                line-height: 1.58; /* Medium specific tweak */
                letter-spacing: -0.003em;
            }

            .ProseMirror h1 {
                font-family: ${s['editor-font-family']}; /* Inherit or could add specific header font setting */
                color: ${s['h1-color']};
                font-size: ${s['h1-size']};
                font-weight: 700;
                letter-spacing: -0.015em;
                margin-top: 56px;
                margin-bottom: 24px;
                line-height: 1.15;
            }

            .ProseMirror h2 {
                color: ${s['h2-color']};
                font-size: ${s['h2-size']};
                font-weight: 600;
                letter-spacing: -0.015em;
                margin-top: 40px;
                margin-bottom: 20px;
                line-height: 1.15;
            }

             .ProseMirror h3 {
                color: ${s['h3-color']};
                font-size: ${s['h3-size']};
                font-weight: 600;
                margin-top: 32px;
                margin-bottom: 16px;
            }

            .ProseMirror p {
                margin-bottom: 24px;
            }

            .ProseMirror a {
                color: ${s['link-color']};
                text-decoration: underline;
                text-underline-offset: 2px;
            }

            .ProseMirror code {
                background-color: ${s['code-bg-color']};
                font-family: ${s['code-font-family']};
                padding: 4px 6px;
                border-radius: 4px;
                font-size: 0.85em;
            }
            
            .ProseMirror pre {
                 background-color: ${s['code-bg-color']};
                 font-family: ${s['code-font-family']};
                 padding: 24px;
                 border-radius: 4px;
                 overflow-x: auto;
                 margin-bottom: 24px;
            }

            .ProseMirror blockquote {
                color: ${s['quote-color']};
                border-left: 3px solid ${s['quote-border-color']};
                padding-left: 20px;
                margin-left: -20px;
                font-style: italic;
                margin-bottom: 24px;
            }
             
            /* Medium Image Style (Full width feel) */
            .ProseMirror img {
                margin-top: 32px;
                margin-bottom: 32px;
                border-radius: 4px;
            }
        `;
        this.styleEl.textContent = css;
    }

    openModal() {
        this.renderModal();
    }

    renderModal() {
        // Remove existing if any
        const existing = document.getElementById('settings-modal');
        if (existing) existing.remove();

        const backdrop = document.createElement('div');
        backdrop.id = 'settings-modal';
        backdrop.className = 'fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm';

        // Close on clicking outside
        backdrop.onclick = (e) => {
            if (e.target === backdrop) this.closeModal();
        };

        const modal = document.createElement('div');
        modal.className = 'bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col animation-scale-up';

        // Header
        const header = document.createElement('div');
        header.className = 'flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50';
        header.innerHTML = `
            <div class="flex items-center gap-4">
                <h2 class="text-lg font-bold text-gray-800 flex items-center gap-2">
                    <i class="ri-settings-3-line"></i> Editor Settings
                </h2>
                <div class="h-6 w-px bg-gray-300"></div>
                <div class="flex items-center gap-2">
                    <span class="text-xs font-semibold text-gray-500 uppercase">Preset:</span>
                    <select id="preset-select" class="text-sm bg-transparent border-none text-blue-600 font-medium focus:ring-0 cursor-pointer">
                        <option value="custom">Custom</option>
                        ${Object.keys(PRESETS).map(key => `<option value="${key}">${PRESETS[key].name}</option>`).join('')}
                    </select>
                </div>
            </div>
            <button id="close-settings" class="text-gray-500 hover:text-gray-700 p-1 rounded hover:bg-gray-200 transition-colors">
                <i class="ri-close-line text-xl"></i>
            </button>
        `;

        // Content
        const content = document.createElement('div');
        content.className = 'p-6 overflow-y-auto space-y-6';

        // Helper to create sections
        const createSection = (title, items) => {
            const section = document.createElement('div');
            section.className = 'space-y-3';
            section.innerHTML = `<h3 class="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2 border-b pb-1">${title}</h3>`;

            const grid = document.createElement('div');
            grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-4';

            items.forEach(item => {
                const wrapper = document.createElement('div');
                wrapper.className = 'flex flex-col gap-1';

                const label = document.createElement('label');
                label.className = 'text-sm font-medium text-gray-700';
                label.textContent = item.label;

                let input;
                if (item.type === 'color') {
                    const colorWrapper = document.createElement('div');
                    colorWrapper.className = 'flex items-center gap-2 border border-gray-300 rounded-md p-1 focus-within:ring-2 focus-within:ring-blue-500 bg-white';

                    const colorInput = document.createElement('input');
                    colorInput.type = 'color';
                    colorInput.value = this.tempSettings ? this.tempSettings[item.key] : this.settings[item.key];
                    colorInput.className = 'w-8 h-8 rounded cursor-pointer border-none p-0 bg-transparent';
                    // Need to bind ID for manual updates from Preset
                    colorInput.id = `input-${item.key}-color`;

                    const textInput = document.createElement('input');
                    textInput.type = 'text';
                    textInput.value = this.tempSettings ? this.tempSettings[item.key] : this.settings[item.key];
                    textInput.className = 'flex-1 text-sm border-none focus:ring-0 p-1 text-gray-600 font-mono uppercase';
                    textInput.id = `input-${item.key}-text`;

                    // Sync inputs
                    colorInput.addEventListener('input', (e) => {
                        textInput.value = e.target.value;
                        this.previewChange(item.key, e.target.value);
                        document.querySelector('#preset-select').value = 'custom';
                    });
                    textInput.addEventListener('input', (e) => {
                        colorInput.value = e.target.value;
                        this.previewChange(item.key, e.target.value);
                        document.querySelector('#preset-select').value = 'custom';
                    });

                    colorWrapper.appendChild(colorInput);
                    colorWrapper.appendChild(textInput);
                    input = colorWrapper;
                } else {
                    input = document.createElement('input');
                    input.type = 'text';
                    input.className = 'border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-shadow';
                    input.value = this.tempSettings ? this.tempSettings[item.key] : this.settings[item.key];
                    input.id = `input-${item.key}`;
                    input.addEventListener('input', (e) => {
                        this.previewChange(item.key, e.target.value);
                        document.querySelector('#preset-select').value = 'custom';
                    });
                }

                wrapper.appendChild(label);
                wrapper.appendChild(input);
                grid.appendChild(wrapper);
            });

            section.appendChild(grid);
            return section;
        };

        content.appendChild(createSection('Global Typography', [
            { label: 'Font Family', key: 'editor-font-family', type: 'text' },
            { label: 'Base Size', key: 'editor-base-size', type: 'text' },
            { label: 'Text Color', key: 'editor-text-color', type: 'color' },
            { label: 'Background', key: 'editor-bg-color', type: 'color' },
        ]));

        content.appendChild(createSection('Headings', [
            { label: 'H1 Color', key: 'h1-color', type: 'color' },
            { label: 'H1 Size', key: 'h1-size', type: 'text' },
            { label: 'H2 Color', key: 'h2-color', type: 'color' },
            { label: 'H2 Size', key: 'h2-size', type: 'text' },
            { label: 'H3 Color', key: 'h3-color', type: 'color' },
            { label: 'H3 Size', key: 'h3-size', type: 'text' },
        ]));

        content.appendChild(createSection('Elements', [
            { label: 'Link Color', key: 'link-color', type: 'color' },
            { label: 'Code Bg', key: 'code-bg-color', type: 'color' },
            { label: 'Quote Color', key: 'quote-color', type: 'color' },
            { label: 'Quote Border', key: 'quote-border-color', type: 'color' },
        ]));


        // Footer
        const footer = document.createElement('div');
        footer.className = 'p-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3';
        footer.innerHTML = `
            <button id="reset-settings" class="px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors mr-auto">Reset Defaults</button>
            <button id="cancel-settings" class="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200 rounded-lg transition-colors">Cancel</button>
            <button id="save-settings" class="px-6 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors">Save Changes</button>
        `;

        modal.appendChild(header);
        modal.appendChild(content);
        modal.appendChild(footer);
        backdrop.appendChild(modal);
        document.body.appendChild(backdrop);

        // Logic for Preset Select
        const presetSelect = backdrop.querySelector('#preset-select');
        presetSelect.addEventListener('change', (e) => {
            const key = e.target.value;
            if (key !== 'custom' && PRESETS[key]) {
                // Apply preset to manual inputs and preview
                const p = PRESETS[key].settings;
                this.tempSettings = { ...p };

                // Update all inputs
                for (const [k, v] of Object.entries(p)) {
                    const textInput = document.getElementById(`input-${k}-text`);
                    const colorInput = document.getElementById(`input-${k}-color`);
                    const normalInput = document.getElementById(`input-${k}`);

                    if (textInput) textInput.value = v;
                    if (colorInput) colorInput.value = v;
                    if (normalInput) normalInput.value = v;
                }
                this.previewChange('__ALL__', null); // Special trigger or just call applyStyles with tempSettings?
                // Let's reuse preview logic but for bulk
                // Actually previewChange updates tempSettings. We just updated tempSettings.
                // So we need to call the style update logic.

                // Manually triggering style update
                const s = this.tempSettings;
                const css = `
                    .ProseMirror {
                        font-family: ${s['editor-font-family']};
                        font-size: ${s['editor-base-size']};
                        color: ${s['editor-text-color']};
                        background-color: ${s['editor-bg-color']};
                        line-height: 1.58;
                        letter-spacing: -0.003em;
                    }

                    .ProseMirror h1 {
                        font-family: ${s['editor-font-family']};
                        color: ${s['h1-color']};
                        font-size: ${s['h1-size']};
                        font-weight: 700;
                        letter-spacing: -0.015em;
                        margin-top: 56px;
                        margin-bottom: 24px;
                        line-height: 1.15;
                    }

                    .ProseMirror h2 {
                        color: ${s['h2-color']};
                        font-size: ${s['h2-size']};
                        font-weight: 600;
                        letter-spacing: -0.015em;
                        margin-top: 40px;
                        margin-bottom: 20px;
                        line-height: 1.15;
                    }

                    .ProseMirror h3 {
                        color: ${s['h3-color']};
                        font-size: ${s['h3-size']};
                        font-weight: 600;
                        margin-top: 32px;
                        margin-bottom: 16px;
                    }
                    
                    .ProseMirror p {
                        margin-bottom: 24px;
                    }

                    .ProseMirror a {
                        color: ${s['link-color']};
                        text-decoration: underline;
                        text-underline-offset: 2px;
                    }

                    .ProseMirror code {
                        background-color: ${s['code-bg-color']};
                        font-family: ${s['code-font-family']};
                        padding: 4px 6px;
                        border-radius: 4px;
                        font-size: 0.85em;
                    }
                    
                    .ProseMirror pre {
                        background-color: ${s['code-bg-color']};
                        font-family: ${s['code-font-family']};
                        padding: 24px;
                        border-radius: 4px;
                        overflow-x: auto;
                        margin-bottom: 24px;
                    }

                    .ProseMirror blockquote {
                        color: ${s['quote-color']};
                        border-left: 3px solid ${s['quote-border-color']};
                        padding-left: 20px;
                        margin-left: -20px;
                        font-style: italic;
                        margin-bottom: 24px;
                    }

                    .ProseMirror img {
                        margin-top: 32px;
                        margin-bottom: 32px;
                        border-radius: 4px;
                    }
                `;
                this.styleEl.textContent = css;
            }
        });

        // Event Listeners
        backdrop.querySelector('#close-settings').onclick = () => this.closeModal();
        backdrop.querySelector('#cancel-settings').onclick = () => {
            this.applyStyles(); // Revert preview
            this.closeModal();
        };
        backdrop.querySelector('#save-settings').onclick = () => {
            this.saveSettings(this.tempSettings || {});
            this.tempSettings = null;
            this.closeModal();
        };
        backdrop.querySelector('#reset-settings').onclick = () => {
            if (confirm("Reset all settings to default?")) {
                this.saveSettings(DEFAULT_SETTINGS);
                this.closeModal();
                // Optionally reopen to show defaults, but closing is fine
            }
        };
    }

    closeModal() {
        const el = document.getElementById('settings-modal');
        if (el) el.remove();
        this.tempSettings = null;
        // Re-apply saved settings to clear any preview mess if cancelled
        this.applyStyles();
    }

    previewChange(key, value) {
        if (!this.tempSettings) this.tempSettings = { ...this.settings };
        this.tempSettings[key] = value;

        // Live apply (hacky but works)
        const s = { ...this.settings, ...this.tempSettings };
        // DRY violation but for preview speed
        if (this.styleEl) {
            const css = `
            .ProseMirror {
                font-family: ${s['editor-font-family']};
                font-size: ${s['editor-base-size']};
                color: ${s['editor-text-color']};
                background-color: ${s['editor-bg-color']};
            }

            .ProseMirror h1 {
                color: ${s['h1-color']};
                font-size: ${s['h1-size']};
            }

            .ProseMirror h2 {
                color: ${s['h2-color']};
                font-size: ${s['h2-size']};
            }

             .ProseMirror h3 {
                color: ${s['h3-color']};
                font-size: ${s['h3-size']};
            }

            .ProseMirror a {
                color: ${s['link-color']};
            }

            .ProseMirror code {
                background-color: ${s['code-bg-color']};
                font-family: ${s['code-font-family']};
            }
            
            .ProseMirror pre {
                 background-color: ${s['code-bg-color']};
                 font-family: ${s['code-font-family']};
            }

            .ProseMirror blockquote {
                color: ${s['quote-color']};
                border-left-color: ${s['quote-border-color']};
            }
        `;
            this.styleEl.textContent = css;
        }
    }
}
