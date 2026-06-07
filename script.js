         /**
         * Lógica principal de la aplicación.
         * Estructurada como un módulo para evitar variables globales y separar responsabilidades.
         */
        const App = {
            // Configuración del motor matemático
            config: {
                epsilon: 1e-5,
                eqTolerance: 0.05,
                activeTolerance: 0.08,
                view: { minX: -2, maxX: 6, minY: -2, maxY: 6 }
            },

            // Colección de fórmulas predefinidas
            presets: {
                lineal: [
                    { raw: '-x', sign: '<=', fn: (x,y) => -x },
                    { raw: '-y', sign: '<=', fn: (x,y) => -y },
                    { raw: 'x + y - 4', sign: '<=', fn: (x,y) => x + y - 4 }
                ],
                circle: [
                    { raw: '(x-2)**2 + (y-2)**2 - 4', sign: '<=', fn: (x,y) => (x-2)**2 + (y-2)**2 - 4 }
                ],
                custom: []
            },

            state: {
                mode: 'lineal',
                activeRules: [],
                x: 1, y: 1, angle: 45,
                isDragging: false,
                sweepTimer: null,
                customData: [
                    { raw: '-x', sign: '<=' },
                    { raw: '-y', sign: '<=' },
                    { raw: 'x + y - 4', sign: '<=' }
                ]
            },

            elements: {},

            init() {
                this.cacheDOM();
                this.bindEvents();
                this.state.activeRules = this.presets.lineal;
                
                // Forzar el tamaño inicial del canvas antes de dibujar
                this.resizeCanvas(); 
                this.updateUI();
                
                // Observador para diseño responsivo
                window.addEventListener('resize', () => this.resizeCanvas());
            },

            cacheDOM() {
                this.elements = {
                    canvas: document.getElementById('plCanvas'),
                    ctx: document.getElementById('plCanvas').getContext('2d', { willReadFrequently: true }),
                    container: document.getElementById('canvas-container'),
                    slideX: document.getElementById('slideX'),
                    slideY: document.getElementById('slideY'),
                    slideAngle: document.getElementById('slideAngle'),
                    valX: document.getElementById('valX'),
                    valY: document.getElementById('valY'),
                    valAngle: document.getElementById('valAngle'),
                    modeBtns: document.querySelectorAll('button[data-mode]'),
                    panelCustom: document.getElementById('panel-custom'),
                    editor: document.getElementById('editor-formulas'),
                    btnAdd: document.getElementById('btn-add-rule'),
                    btnApply: document.getElementById('btn-apply'),
                    btnSweep: document.getElementById('btn-sweep'),
                    btnRandom: document.getElementById('btn-random'),
                    msgError: document.getElementById('msg-error'),
                    stPoint: document.getElementById('st-point'),
                    stDir: document.getElementById('st-dir'),
                    stActive: document.getElementById('st-active')
                };
            },

            bindEvents() {
                // Controles manuales
                [this.elements.slideX, this.elements.slideY, this.elements.slideAngle].forEach(el => {
                    el.addEventListener('input', () => this.handleSliders());
                });

                // Cambio de modos
                this.elements.modeBtns.forEach(btn => {
                    btn.addEventListener('click', (e) => this.switchMode(e.target.dataset.mode));
                });

                // Editor de fórmulas
                this.elements.btnAdd.addEventListener('click', () => this.addCustomRow());
                this.elements.btnApply.addEventListener('click', () => this.applyCustomRules());

                // Herramientas
                this.elements.btnRandom.addEventListener('click', () => this.setRandomPoint());
                this.elements.btnSweep.addEventListener('click', () => this.toggleSweep());

                // Interacción con el ratón en el canvas
                const cvs = this.elements.canvas;
                cvs.addEventListener('mousedown', () => this.state.isDragging = true);
                cvs.addEventListener('mouseup', () => this.state.isDragging = false);
                cvs.addEventListener('mouseleave', () => this.state.isDragging = false);
                cvs.addEventListener('mousemove', (e) => this.handleCanvasDrag(e));
            },

            // --- Lógica Matemática ---

            evaluatePoint(x, y) {
                if (this.state.activeRules.length === 0) return true;
                return this.state.activeRules.every(rule => {
                    const val = rule.fn(x, y);
                    if (rule.sign === '<=') return val <= this.config.epsilon;
                    if (rule.sign === '>=') return val >= -this.config.epsilon;
                    if (rule.sign === '=') return Math.abs(val) <= this.config.eqTolerance;
                    return true;
                });
            },

            evaluateDirection(x, y, angleDeg) {
                if (!this.evaluatePoint(x, y)) return false;
                const rad = angleDeg * Math.PI / 180;
                // Damos un pequeño paso matemático en la dirección seleccionada
                return this.evaluatePoint(x + 0.05 * Math.cos(rad), y + 0.05 * Math.sin(rad));
            },

            getActiveConstraints(x, y) {
                return this.state.activeRules.filter(rule => {
                    return Math.abs(rule.fn(x, y)) <= this.config.activeTolerance;
                });
            },

            // --- Gestión de Interfaz ---

            handleSliders() {
                this.state.x = parseFloat(this.elements.slideX.value);
                this.state.y = parseFloat(this.elements.slideY.value);
                this.state.angle = parseFloat(this.elements.slideAngle.value);
                this.updateUI();
            },

            handleCanvasDrag(e) {
                if (!this.state.isDragging && e.buttons !== 1) return;
                
                const rect = this.elements.canvas.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;
                
                // Mapear píxeles a coordenadas matemáticas
                let mathX = this.unmapX(mouseX);
                let mathY = this.unmapY(mouseY);
                
                // Limitar al rango visual
                this.state.x = Math.max(this.config.view.minX, Math.min(this.config.view.maxX, mathX));
                this.state.y = Math.max(this.config.view.minY, Math.min(this.config.view.maxY, mathY));
                
                this.elements.slideX.value = this.state.x;
                this.elements.slideY.value = this.state.y;
                this.updateUI();
            },

            switchMode(mode) {
                this.state.mode = mode;
                
                this.elements.modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
                this.elements.panelCustom.style.display = mode === 'custom' ? 'block' : 'none';
                
                if (mode !== 'custom') {
                    this.state.activeRules = this.presets[mode];
                    this.updateUI();
                } else {
                    this.renderCustomEditor();
                    this.applyCustomRules();
                }
            },

            // --- Editor Customizado ---

            renderCustomEditor() {
                this.elements.editor.innerHTML = '';
                this.state.customData.forEach(data => this.addCustomRow(data.raw, data.sign));
            },

            addCustomRow(raw = '', sign = '<=') {
                const row = document.createElement('div');
                row.className = 'formula-row';
                row.innerHTML = `
                    <input type="text" value="${raw}" placeholder="Ej: x + y - 4">
                    <select>
                        <option value="<=" ${sign === '<=' ? 'selected' : ''}>≤ 0</option>
                        <option value=">=" ${sign === '>=' ? 'selected' : ''}>≥ 0</option>
                        <option value="="  ${sign === '='  ? 'selected' : ''}>= 0</option>
                    </select>
                    <button class="btn-delete" title="Eliminar">×</button>
                `;
                row.querySelector('.btn-delete').addEventListener('click', () => row.remove());
                this.elements.editor.appendChild(row);
            },

            applyCustomRules() {
                const rows = this.elements.editor.querySelectorAll('.formula-row');
                const parsedRules = [];
                this.elements.msgError.style.display = 'none';

                try {
                    rows.forEach(row => {
                        const rawText = row.querySelector('input').value.trim();
                        const signVal = row.querySelector('select').value;
                        
                        if (rawText) {
                            let safeCode = rawText.replace(/\^/g, '**'); // JS usa ** para exponentes
                            let fn = new Function('x', 'y', `return ${safeCode};`);
                            fn(0, 0); // Validación rápida
                            
                            parsedRules.push({ raw: rawText, sign: signVal, fn: fn });
                        }
                    });
                    
                    this.presets.custom = parsedRules;
                    this.state.activeRules = parsedRules;
                    this.updateUI();
                } catch (e) {
                    this.elements.msgError.style.display = 'block';
                }
            },

            // --- Herramientas ---

            setRandomPoint() {
                const { minX, maxX, minY, maxY } = this.config.view;
                this.state.x = (Math.random() * (maxX - minX)) + minX;
                this.state.y = (Math.random() * (maxY - minY)) + minY;
                
                this.elements.slideX.value = this.state.x;
                this.elements.slideY.value = this.state.y;
                this.updateUI();
            },

            toggleSweep() {
                if (this.state.sweepTimer) {
                    cancelAnimationFrame(this.state.sweepTimer);
                    this.state.sweepTimer = null;
                    this.elements.btnSweep.style.background = '';
                } else {
                    this.elements.btnSweep.style.background = 'var(--brand-accent)';
                    const step = () => {
                        this.state.angle = (this.state.angle + 1) % 360;
                        this.elements.slideAngle.value = this.state.angle;
                        this.updateUI();
                        this.state.sweepTimer = requestAnimationFrame(step);
                    };
                    this.state.sweepTimer = requestAnimationFrame(step);
                }
            },

            // --- Renderizado y Dibujo ---

            resizeCanvas() {
                const cvs = this.elements.canvas;
                const parent = this.elements.container;
                
                // Sincronizar el tamaño interno del canvas con su tamaño real en CSS
                cvs.width = parent.clientWidth - 30; // padding compensado
                cvs.height = parent.clientHeight - 30;
                
                this.updateUI();
            },

            mapX(x) { 
                const { minX, maxX } = this.config.view;
                return (x - minX) / (maxX - minX) * this.elements.canvas.width; 
            },
            
            mapY(y) { 
                const { minY, maxY } = this.config.view;
                return this.elements.canvas.height - (y - minY) / (maxY - minY) * this.elements.canvas.height; 
            },
            
            unmapX(cx) { 
                const { minX, maxX } = this.config.view;
                return cx / this.elements.canvas.width * (maxX - minX) + minX; 
            },
            
            unmapY(cy) { 
                const { minY, maxY } = this.config.view;
                return maxY - cy / this.elements.canvas.height * (maxY - minY); 
            },

            drawScene() {
                const cvs = this.elements.canvas;
                const ctx = this.elements.ctx;
                const w = cvs.width;
                const h = cvs.height;
                
                if (w === 0 || h === 0) return;

                ctx.clearRect(0, 0, w, h);

                // Dibujar región factible (Alta Calidad)
                const imgData = ctx.createImageData(w, h);
                const data = imgData.data;
                const scaleX = (this.config.view.maxX - this.config.view.minX) / w;
                const scaleY = (this.config.view.maxY - this.config.view.minY) / h;

                for (let py = 0; py < h; py++) {
                    let wy = this.config.view.maxY - py * scaleY;
                    for (let px = 0; px < w; px++) {
                        let wx = this.config.view.minX + px * scaleX;
                        
                        if (this.evaluatePoint(wx, wy)) {
                            let idx = (py * w + px) * 4;
                            data[idx] = 139;     // R (brand-primary)
                            data[idx + 1] = 233; // G
                            data[idx + 2] = 253; // B
                            data[idx + 3] = 45;  // Alpha
                        }
                    }
                }
                ctx.putImageData(imgData, 0, 0);

                // Dibujar cuadrícula y ejes
                ctx.strokeStyle = '#44475a';
                ctx.lineWidth = 1;
                ctx.font = '11px monospace';
                ctx.fillStyle = '#6272a4';

                for (let i = Math.ceil(this.config.view.minX); i <= Math.floor(this.config.view.maxX); i++) {
                    ctx.beginPath(); ctx.moveTo(this.mapX(i), 0); ctx.lineTo(this.mapX(i), h); ctx.stroke();
                    if (i !== 0) ctx.fillText(i, this.mapX(i) - 10, this.mapY(0) + 15);
                }
                for (let i = Math.ceil(this.config.view.minY); i <= Math.floor(this.config.view.maxY); i++) {
                    ctx.beginPath(); ctx.moveTo(0, this.mapY(i)); ctx.lineTo(w, this.mapY(i)); ctx.stroke();
                    if (i !== 0) ctx.fillText(i, this.mapX(0) - 20, this.mapY(i) + 4);
                }

                ctx.strokeStyle = '#f8f8f2';
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(this.mapX(this.config.view.minX), this.mapY(0)); ctx.lineTo(this.mapX(this.config.view.maxX), this.mapY(0)); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(this.mapX(0), this.mapY(this.config.view.minY)); ctx.lineTo(this.mapX(0), this.mapY(this.config.view.maxY)); ctx.stroke();

                // Dibujar Vector
                const isDirOk = this.evaluateDirection(this.state.x, this.state.y, this.state.angle);
                const rad = this.state.angle * Math.PI / 180;
                const endX = this.state.x + 1.2 * Math.cos(rad);
                const endY = this.state.y + 1.2 * Math.sin(rad);

                const cx1 = this.mapX(this.state.x);
                const cy1 = this.mapY(this.state.y);
                const cx2 = this.mapX(endX);
                const cy2 = this.mapY(endY);

                ctx.strokeStyle = isDirOk ? '#50fa7b' : '#ff5555';
                ctx.lineWidth = 2.5;
                
                ctx.beginPath(); ctx.moveTo(cx1, cy1); ctx.lineTo(cx2, cy2); ctx.stroke();

                // Flecha
                const headlen = 10;
                const arAngle = Math.atan2(cy2 - cy1, cx2 - cx1);
                ctx.beginPath();
                ctx.moveTo(cx2, cy2);
                ctx.lineTo(cx2 - headlen * Math.cos(arAngle - Math.PI / 7), cy2 - headlen * Math.sin(arAngle - Math.PI / 7));
                ctx.lineTo(cx2 - headlen * Math.cos(arAngle + Math.PI / 7), cy2 - headlen * Math.sin(arAngle + Math.PI / 7));
                ctx.closePath();
                ctx.fillStyle = ctx.strokeStyle;
                ctx.fill();

                // Dibujar Punto
                const isPointOk = this.evaluatePoint(this.state.x, this.state.y);
                ctx.beginPath();
                ctx.arc(cx1, cy1, 6, 0, Math.PI * 2);
                ctx.fillStyle = isPointOk ? '#8be9fd' : '#ff5555';
                ctx.fill();
                ctx.strokeStyle = '#282a36';
                ctx.lineWidth = 2;
                ctx.stroke();
            },

            updateUI() {
                // Sincronizar textos
                this.elements.valX.textContent = this.state.x.toFixed(1);
                this.elements.valY.textContent = this.state.y.toFixed(1);
                this.elements.valAngle.textContent = this.state.angle + '°';

                // Evaluaciones
                const pointOk = this.evaluatePoint(this.state.x, this.state.y);
                const dirOk = this.evaluateDirection(this.state.x, this.state.y, this.state.angle);
                const activeList = this.getActiveConstraints(this.state.x, this.state.y);

                // Actualizar Badges
                this.elements.stPoint.textContent = pointOk ? 'SÍ' : 'NO';
                this.elements.stPoint.className = 'badge ' + (pointOk ? 'ok' : 'err');
                
                this.elements.stDir.textContent = pointOk ? (dirOk ? 'SÍ' : 'NO') : 'FUERA';
                this.elements.stDir.className = 'badge ' + (pointOk && dirOk ? 'ok' : 'err');

                if (!pointOk) {
                    this.elements.stActive.textContent = "Fuera de Región";
                    this.elements.stActive.className = "badge err";
                } else if (activeList.length === 0) {
                    this.elements.stActive.textContent = "Interior";
                    this.elements.stActive.className = "badge ok";
                } else {
                    this.elements.stActive.innerHTML = activeList.map(c => `${c.raw} ${c.sign} 0`).join('<br>');
                    this.elements.stActive.className = "badge warn";
                }

                this.drawScene();
            }
        };

        // Arrancar la aplicación
        window.addEventListener('DOMContentLoaded', () => App.init());