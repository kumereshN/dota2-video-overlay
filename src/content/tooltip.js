/**
 * Tooltip UI Module
 * Renders Dota 2 styled tooltips for matched items/abilities
 */

class TooltipRenderer {
    constructor() {
        this.element = null;
        this.visible = false;
        this.currentMatch = null;
        this.hideTimeout = null;
        this.debugMode = false;
    }

    /**
     * Initialize the tooltip element
     */
    init() {
        // Remove existing tooltip if any
        this.destroy();

        // Create tooltip container
        this.element = document.createElement('div');
        this.element.className = 'dota2-tooltip';
        this.element.innerHTML = `
            <div class="dota2-tooltip-header">
                <div class="dota2-tooltip-icon"></div>
                <div class="dota2-tooltip-title">
                    <div class="dota2-tooltip-name"></div>
                    <div class="dota2-tooltip-type"></div>
                </div>
            </div>
            <div class="dota2-tooltip-body">
                <div class="dota2-tooltip-description"></div>
                <div class="dota2-tooltip-stats"></div>
                <div class="dota2-tooltip-attributes"></div>
                <div class="dota2-tooltip-cost"></div>
                <div class="dota2-tooltip-lore"></div>
            </div>
            <div class="dota2-tooltip-debug"></div>
        `;

        document.body.appendChild(this.element);
    }

    /**
     * Show tooltip with match data at position
     * @param {Object} match - Matched item/ability data
     * @param {number} x - Client X position
     * @param {number} y - Client Y position
     */
    show(match, x, y) {
        if (!this.element) {
            this.init();
        }

        // Clear any pending hide
        if (this.hideTimeout) {
            clearTimeout(this.hideTimeout);
            this.hideTimeout = null;
        }

        // Update content if match changed
        if (!this.currentMatch || this.currentMatch.key !== match.key) {
            this.updateContent(match);
            this.currentMatch = match;
        }

        // Position tooltip
        this.positionTooltip(x, y);

        // Show
        if (!this.visible) {
            this.visible = true;
            requestAnimationFrame(() => {
                if (this.element) {
                    this.element.classList.add('visible');
                }
            });
        }
    }

    /**
     * Update tooltip content
     * @param {Object} match - Match data
     */
    updateContent(match) {
        const header = this.element.querySelector('.dota2-tooltip-header');
        const nameEl = this.element.querySelector('.dota2-tooltip-name');
        const typeEl = this.element.querySelector('.dota2-tooltip-type');
        const descEl = this.element.querySelector('.dota2-tooltip-description');
        const statsEl = this.element.querySelector('.dota2-tooltip-stats');
        const attrsEl = this.element.querySelector('.dota2-tooltip-attributes');
        const costEl = this.element.querySelector('.dota2-tooltip-cost');
        const loreEl = this.element.querySelector('.dota2-tooltip-lore');
        const debugEl = this.element.querySelector('.dota2-tooltip-debug');

        // Name and type
        nameEl.textContent = match.name || match.key;
        typeEl.textContent = match.type === 'item' ? 'Item' : 'Ability';
        typeEl.className = `dota2-tooltip-type ${match.type}`;

        // Description
        descEl.textContent = this.formatDescription(match.description);
        descEl.style.display = match.description ? 'block' : 'none';

        // Stats (for abilities)
        statsEl.innerHTML = '';
        if (match.type === 'ability') {
            if (match.cooldown?.length) {
                const cd = Array.isArray(match.cooldown) ? match.cooldown.join(' / ') : match.cooldown;
                statsEl.innerHTML += `
                    <div class="dota2-tooltip-stat">
                        <span>Cooldown</span>
                        <span class="dota2-tooltip-stat-value cooldown">${cd}s</span>
                    </div>
                `;
            }
            if (match.manaCost?.length) {
                const mana = Array.isArray(match.manaCost) ? match.manaCost.join(' / ') : match.manaCost;
                statsEl.innerHTML += `
                    <div class="dota2-tooltip-stat">
                        <span>Mana Cost</span>
                        <span class="dota2-tooltip-stat-value mana">${mana}</span>
                    </div>
                `;
            }
            if (match.damageType) {
                statsEl.innerHTML += `
                    <div class="dota2-tooltip-stat">
                        <span>Damage Type</span>
                        <span class="dota2-tooltip-stat-value damage">${match.damageType}</span>
                    </div>
                `;
            }
        }

        // Attributes
        attrsEl.innerHTML = '';
        if (match.attributes?.length) {
            const attrHtml = match.attributes.slice(0, 4).map(attr => {
                const header = attr.header || attr.key || '';
                const value = attr.value || '';
                return `<div class="dota2-tooltip-attribute">
                    ${header}: <span class="dota2-tooltip-attribute-value">${value}</span>
                </div>`;
            }).join('');
            attrsEl.innerHTML = attrHtml;
        }
        attrsEl.style.display = match.attributes?.length ? 'block' : 'none';

        // Cost (for items)
        if (match.type === 'item' && match.cost) {
            costEl.textContent = match.cost.toLocaleString();
            costEl.style.display = 'flex';
        } else {
            costEl.style.display = 'none';
        }

        // Lore
        if (match.lore) {
            loreEl.textContent = match.lore;
            loreEl.style.display = 'block';
        } else {
            loreEl.style.display = 'none';
        }

        // Debug info
        if (this.debugMode && match.score !== undefined) {
            const scoreClass = match.score <= 5 ? 'score-good' :
                               match.score <= 10 ? 'score-medium' : 'score-poor';
            debugEl.innerHTML = `Match: <span class="${scoreClass}">${match.score.toFixed(1)}</span> | Key: ${match.key}`;
            debugEl.style.display = 'block';
        } else {
            debugEl.style.display = 'none';
        }
    }

    /**
     * Format description text (strip HTML, handle special chars)
     */
    formatDescription(desc) {
        if (!desc) return '';
        // Remove HTML tags and decode entities
        const temp = document.createElement('div');
        temp.innerHTML = desc;
        return temp.textContent || temp.innerText || '';
    }

    /**
     * Position tooltip near cursor but within viewport
     */
    positionTooltip(x, y) {
        const rect = this.element.getBoundingClientRect();
        const padding = 15;
        const cursorOffset = 20;

        let left = x + cursorOffset;
        let top = y + cursorOffset;

        // Keep within viewport
        if (left + rect.width + padding > window.innerWidth) {
            left = x - rect.width - cursorOffset;
        }
        if (top + rect.height + padding > window.innerHeight) {
            top = y - rect.height - cursorOffset;
        }

        // Clamp to viewport
        left = Math.max(padding, Math.min(left, window.innerWidth - rect.width - padding));
        top = Math.max(padding, Math.min(top, window.innerHeight - rect.height - padding));

        this.element.style.left = `${left}px`;
        this.element.style.top = `${top}px`;
    }

    /**
     * Hide the tooltip
     * @param {boolean} immediate - Hide immediately without delay
     */
    hide(immediate = false) {
        if (!this.visible) return;

        const doHide = () => {
            this.visible = false;
            this.currentMatch = null;
            if (this.element) {
                this.element.classList.remove('visible');
            }
        };

        if (immediate) {
            doHide();
        } else {
            // Small delay to prevent flickering
            this.hideTimeout = setTimeout(doHide, 100);
        }
    }

    /**
     * Set debug mode
     */
    setDebugMode(enabled) {
        this.debugMode = enabled;
    }

    /**
     * Cleanup tooltip element
     */
    destroy() {
        if (this.element) {
            this.element.remove();
            this.element = null;
        }
        this.visible = false;
        this.currentMatch = null;
        if (this.hideTimeout) {
            clearTimeout(this.hideTimeout);
            this.hideTimeout = null;
        }
    }
}

// Export for use in main.js
window.TooltipRenderer = TooltipRenderer;
