document.addEventListener('DOMContentLoaded', () => {
    // --- Advanced Spectral Audio Engine ---
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    const playSound = (type) => {
        // Ensure AudioContext is resumed (Browsers block audio until first interaction)
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }

        const now = audioCtx.currentTime;
        
        // Helper: Create a noise buffer for whooshes
        const createNoiseBuffer = () => {
            const bufferSize = audioCtx.sampleRate * 2;
            const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
            return buffer;
        };

        if (type === 'tap') {
            // Tactile Click
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.connect(g);
            g.connect(audioCtx.destination);
            osc.frequency.setValueAtTime(1200, now);
            osc.frequency.exponentialRampToValueAtTime(100, now + 0.05);
            g.gain.setValueAtTime(0.08, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            osc.start(now);
            osc.stop(now + 0.05);
        } else if (type === 'welcome' || type === 'upload') {
            // Cinematic Whoosh
            const source = audioCtx.createBufferSource();
            source.buffer = createNoiseBuffer();
            const filter = audioCtx.createBiquadFilter();
            const g = audioCtx.createGain();
            
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(100, now);
            filter.frequency.exponentialRampToValueAtTime(type === 'upload' ? 4000 : 2000, now + 0.8);
            
            g.gain.setValueAtTime(0, now);
            g.gain.linearRampToValueAtTime(0.15, now + 0.1);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
            
            source.connect(filter);
            filter.connect(g);
            g.connect(audioCtx.destination);
            source.start(now);
            source.stop(now + 0.8);
        } else if (type === 'health') {
            // Holographic Pop
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'sine';
            osc.connect(g);
            g.connect(audioCtx.destination);
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(400, now + 0.15);
            g.gain.setValueAtTime(0.2, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
        }
    };

    // Bind Tap Sounds
    document.querySelectorAll('input').forEach(input => {
        input.addEventListener('input', () => playSound('tap'));
    });

    // 3D Background with Three.js
    const initThree = () => {
        try {
            const container = document.getElementById('three-container');
            if(!container) return;
            
            const scene = new THREE.Scene();
            const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
            const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            
            renderer.setSize(window.innerWidth, window.innerHeight);
            container.appendChild(renderer.domElement);

            // Cyber Grid
            const gridHelper = new THREE.GridHelper(100, 50, 0x00f2ff, 0x010c24);
            gridHelper.position.y = -5;
            scene.add(gridHelper);

            // Floating Light Trails
            const trails = [];
            const createTrail = () => {
                // Using CylinderGeometry for better compatibility across Three.js versions
                const geometry = new THREE.CylinderGeometry(0.05, 0.05, 5, 8);
                const material = new THREE.MeshBasicMaterial({ color: 0x7000ff, transparent: true, opacity: 0.6 });
                const trail = new THREE.Mesh(geometry, material);
                trail.position.set(Math.random() * 40 - 20, Math.random() * 20 - 5, Math.random() * -40);
                trail.rotation.x = Math.PI / 2;
                scene.add(trail);
                return trail;
            };

            for(let i=0; i<15; i++) trails.push(createTrail());

            camera.position.z = 15;

            const animate = () => {
                requestAnimationFrame(animate);
                gridHelper.rotation.y += 0.001;
                trails.forEach(t => {
                    t.position.z += 0.15;
                    if(t.position.z > 15) t.position.z = -40;
                });
                renderer.render(scene, camera);
            };
            animate();

            window.addEventListener('resize', () => {
                camera.aspect = window.innerWidth / window.innerHeight;
                camera.updateProjectionMatrix();
                renderer.setSize(window.innerWidth, window.innerHeight);
            });
        } catch (e) {
            console.warn("Three.js initialization failed, falling back to static 3D perspective.", e);
        }
    };

    initThree();

    // Mouse Perspective Tracking (Restricted to Landing Page)
    const perspectiveContainer = document.querySelector('.perspective-container');
    document.addEventListener('mousemove', (e) => {
        // Only tilt if we are on the landing page
        if (!landingPage.classList.contains('section-active')) {
            perspectiveContainer.style.transform = 'none';
            return;
        }
        
        const xAxis = (window.innerWidth / 2 - e.pageX) / 40;
        const yAxis = (window.innerHeight / 2 - e.pageY) / 40;
        perspectiveContainer.style.transform = `rotateY(${xAxis}deg) rotateX(${yAxis}deg)`;
    });

    // Nav elements
    const loginPage = document.getElementById('login-page');
    const landingPage = document.getElementById('landing-page');
    const formPage = document.getElementById('form-page');
    const loadingPage = document.getElementById('loading-page');
    const resultsPage = document.getElementById('results-page');

    // Controls
    const loginForm = document.getElementById('login-form');
    const startBtn = document.getElementById('start-btn');
    const restartBtn = document.getElementById('restart-btn');
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const analysisForm = document.getElementById('analysis-form');
    const toggleManual = document.getElementById('toggle-manual');

    let financialChart = null;
    let currentMetrics = {};
    let conversationHistory = []; // Multi-turn chat history for GKM Nexus

    // ── Check AI engine status ──────────────────────────────────────────────
    async function checkAIStatus() {
        try {
            const res = await fetch('/health');
            const data = await res.json();
            const badge = document.getElementById('ai-engine-badge');
            if (badge) {
                badge.textContent = `⚡ ${data.ai_engine}`;
                badge.className = `ai-engine-badge ${
                    data.ai_engine.includes('Gemini') ? 'badge-gemini' : 'badge-fallback'
                }`;
            }
        } catch (e) {
            const badge = document.getElementById('ai-engine-badge');
            if (badge) { badge.textContent = '● Offline'; badge.className = 'ai-engine-badge badge-offline'; }
        }
    }

    // --- Authentication ---
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        
        // play welcome sound
        playSound('welcome');
        
        // Mock Auth: Show a small loading effect then proceed
        loginForm.querySelector('button').innerHTML = '<span>Verifying...</span>';
        setTimeout(() => {
            showView(landingPage);
            // Optionally store email for personalized dashboard
            console.log(`Authenticated: ${email}`);
        }, 1200);
    });

    // Navigation
    function showView(viewElement) {
        document.querySelectorAll('.view').forEach(v => {
            v.classList.remove('section-active');
            v.style.display = 'none';
        });
        viewElement.style.display = 'block';
        viewElement.offsetHeight; // Force reflow
        viewElement.classList.add('section-active');
    }

    startBtn.addEventListener('click', () => showView(formPage));
    restartBtn.addEventListener('click', () => showView(landingPage));

    // Manual Form Toggle
    toggleManual.addEventListener('click', () => {
        analysisForm.classList.toggle('hidden');
        dropZone.classList.toggle('hidden');
        toggleManual.textContent = analysisForm.classList.contains('hidden') ? 'Or enter data manually' : 'Back to PDF upload';
    });

    // --- PDF / File Handling ---
    
    // Prevent default drag behaviors for all drag events
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
        }, false);
    });

    // Handle focus effects
    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.add('drag-over');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.remove('drag-over');
        }, false);
    });

    // Handle dropped files
    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const file = dt.files[0];
        if (file && file.type === 'application/pdf') {
            processFile(file);
        } else {
            alert('Diagnostic Error: Please upload a valid PDF business record.');
        }
    });

    // --- View Navigation ---
    function showView(viewElement) {
        document.querySelectorAll('.view').forEach(v => {
            v.classList.remove('section-active');
            v.style.display = 'none';
        });
        viewElement.style.display = 'block';
        viewElement.offsetHeight; 
        viewElement.classList.add('section-active');
    }

    const nexusPage = document.getElementById('nexus-page');
    document.getElementById('goto-nexus').addEventListener('click', () => {
        showView(nexusPage);
        checkAIStatus();
    });
    document.getElementById('back-to-dash').addEventListener('click', () => showView(resultsPage));

    // --- NEURAL NEXUS LOGIC ---
    const nexusInput = document.getElementById('nexus-input');
    const nexusMessages = document.getElementById('nexus-messages');
    const sendBtn = document.getElementById('nexus-send');
    const historyList = document.getElementById('chat-history');
    const typingIndicator = document.getElementById('typing-indicator');

    let chatHistory = JSON.parse(localStorage.getItem('nexus_history') || '[]');

    const saveHistory = (msg) => {
        chatHistory.unshift(msg.substring(0, 30) + '...');
        if(chatHistory.length > 8) chatHistory.pop();
        localStorage.setItem('nexus_history', JSON.stringify(chatHistory));
        renderHistory();
    };

    const renderHistory = () => {
        historyList.innerHTML = '<div class="history-label">Previous Conversations</div>';
        chatHistory.forEach(item => {
            const div = document.createElement('div');
            div.className = 'history-item';
            div.textContent = item;
            historyList.appendChild(div);
        });
    };

    const addNexusMsg = (text, type, animate = false) => {
        const bubble = document.createElement('div');
        bubble.className = `nexus-bubble ${type}`;
        nexusMessages.appendChild(bubble);
        nexusMessages.scrollTop = nexusMessages.scrollHeight;

        if (animate) {
            let i = 0;
            const speed = 20;
            function typeWriter() {
                if (i < text.length) {
                    bubble.textContent += text.charAt(i);
                    i++;
                    setTimeout(typeWriter, speed);
                    nexusMessages.scrollTop = nexusMessages.scrollHeight;
                }
            }
            typeWriter();
        } else {
            bubble.textContent = text;
        }
    };

    const handleNexusChat = async () => {
        const query = nexusInput.value.trim();
        if (!query) return;

        addNexusMsg(query, 'user');
        nexusInput.value = '';
        nexusInput.disabled = true;
        saveHistory(query);
        
        // Track message in history
        conversationHistory.push({ role: 'user', text: query });

        typingIndicator.classList.remove('hidden');

        try {
            const response = await fetch('/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: query,
                    metrics: currentMetrics,
                    history: conversationHistory.slice(-12) // last 12 for context
                })
            });
            const data = await response.json();
            typingIndicator.classList.add('hidden');
            nexusInput.disabled = false;
            nexusInput.focus();

            // Track AI response in history
            conversationHistory.push({ role: 'model', text: data.response });
            setTimeout(() => addNexusMsg(data.response, 'ai', true), 300);
        } catch (error) {
            typingIndicator.classList.add('hidden');
            nexusInput.disabled = false;
            addNexusMsg("GKM Nexus: Connection interruption detected. Retrying...", "ai");
        }
    };

    sendBtn.addEventListener('click', handleNexusChat);
    nexusInput.addEventListener('keypress', (e) => { if(e.key === 'Enter' && !e.shiftKey) handleNexusChat(); });
    document.getElementById('new-chat-btn').addEventListener('click', () => {
        conversationHistory = [];
        nexusMessages.innerHTML = '<div class="nexus-bubble ai gkm-welcome"><strong>GKM Nexus online.</strong> New session initialized. What strategic challenge shall we tackle?</div>';
    });
    document.getElementById('clear-chat').addEventListener('click', () => {
        nexusMessages.innerHTML = '';
        chatHistory = [];
        localStorage.removeItem('nexus_history');
        renderHistory();
    });

    renderHistory();

    dropZone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
        if (fileInput.files[0]) processFile(fileInput.files[0]);
    });

    async function processFile(file) {
        showView(loadingPage);
        playSound('upload');
        const reader = new FileReader();
        reader.onload = async (e) => {
            const base64 = e.target.result.split(',')[1];
            sendToAnalysis({ pdf: base64, currency: document.getElementById('currency').value });
        };
        reader.readAsDataURL(file);
    }

    // Manual Submit
    analysisForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const payload = {
            sales: parseFloat(document.getElementById('sales').value) || 0,
            expenses: parseFloat(document.getElementById('expenses').value) || 0,
            inventory: parseFloat(document.getElementById('inventory').value) || 0,
            cash: parseFloat(document.getElementById('cash').value) || 0,
            currency: document.getElementById('currency').value
        };
        showView(loadingPage);
        sendToAnalysis(payload);
    });

    async function sendToAnalysis(payload) {
        try {
            const response = await fetch('/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) throw new Error('Analysis failed');
            const data = await response.json();

            // Success delay for cinematic loading
            setTimeout(() => {
                renderResults(data);
                playSound('health');
                showView(resultsPage);
                triggerDashboardAnimations();
            }, 2000);

        } catch (error) {
            console.error(error);
            alert('Analysis Error: ' + error.message);
            showView(formPage);
        }
    }

    function triggerDashboardAnimations() {
        const items = document.querySelectorAll('.stagger-item');
        items.forEach((item, index) => {
            setTimeout(() => {
                item.classList.add('animate');
            }, index * 100);
        });
    }

    function renderResults(data) {
        currentMetrics = data; // Set context for UI
        
        const formatter = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: data.currency || 'USD',
            maximumFractionDigits: 0
        });

        // 1. Health Score
        const scoreValue = document.getElementById('score-value');
        const scoreProgress = document.getElementById('score-progress');
        const scoreLabel = document.getElementById('score-label');
        
        animateValue(scoreValue, 0, data.score, 1500);
        const offset = 283 - (283 * data.score) / 100;
        scoreProgress.style.strokeDashoffset = offset;

        let statusColor = 'var(--status-red)';
        let statusText = 'CRITICAL';
        if (data.score >= 75) { statusColor = 'var(--status-green)'; statusText = 'STABLE'; }
        else if (data.score >= 45) { statusColor = 'var(--status-yellow)'; statusText = 'CAUTION'; }

        scoreLabel.textContent = statusText;
        scoreLabel.style.color = statusColor;
        scoreProgress.style.stroke = statusColor;

        // 2. Advanced Metrics
        document.getElementById('runway-value').textContent = data.runway === "Stable" ? "Stable" : `${data.runway} mo`;
        
        const burnVal = document.getElementById('burn-value');
        const burnStat = document.getElementById('burn-status');
        animateValue(burnVal, 0, data.burn_rate, 1000, formatter);
        burnStat.textContent = data.burn_rate > 0 ? 'High Burn' : 'Positive Flow';
        burnStat.className = `badge ${data.burn_rate > 0 ? 'bg-red' : 'bg-green'}`;

        const profitVal = document.getElementById('profit-value');
        const profitLab = document.getElementById('profit-label');
        animateValue(profitVal, 0, data.profit, 1000, formatter);
        profitLab.className = `badge ${data.profit >= 0 ? 'bg-green' : 'bg-red'}`;
        profitLab.textContent = data.profit >= 0 ? 'Profitable' : 'Deficit';

        // 3. Lists
        const probList = document.getElementById('problems-list');
        probList.innerHTML = '';
        if (data.problems.length === 0) {
            const li = document.createElement('li');
            li.innerHTML = '<span class="list-icon">✅</span> No critical future risks detected. All systems stable.';
            probList.appendChild(li);
        } else {
            data.problems.forEach(p => {
                const li = document.createElement('li');
                li.innerHTML = `<span class="list-icon">⚠️</span> ${p}`;
                probList.appendChild(li);
            });
        }

        const suggList = document.getElementById('suggestions-list');
        suggList.innerHTML = '';
        data.suggestions.forEach(s => {
            const li = document.createElement('li');
            li.innerHTML = `<span class="list-icon">💡</span> ${s}`;
            suggList.appendChild(li);
        });

        // 4. Future Risk Solutions
        const risksList = document.getElementById('risks-list');
        risksList.innerHTML = '';
        if (data.future_risks && data.future_risks.length > 0) {
            data.future_risks.forEach(item => {
                const box = document.createElement('div');
                box.className = 'risk-box animate-in';
                box.innerHTML = `
                    <div class="risk-header">
                        <span class="risk-tag">RISK</span>
                        <strong class="risk-title">${item.risk}</strong>
                    </div>
                    <p class="risk-sol"><strong>Solution:</strong> ${item.solution}</p>
                `;
                risksList.appendChild(box);
            });
        } else {
            risksList.innerHTML = '<p style="opacity:0.6; padding:1.5rem; text-align:center;">Neural patterns indicate a safe long-term trajectory.</p>';
        }

        // 4. Simulator
        document.getElementById('sim-new-profit').textContent = formatter.format(data.simulation.new_profit);
        const impactEl = document.getElementById('sim-change');
        impactEl.textContent = `${data.simulation.profit_change >= 0 ? '+' : ''}${formatter.format(data.simulation.profit_change)}`;
        impactEl.className = `value ${data.simulation.profit_change >= 0 ? 'impact-positive' : 'impact-negative'}`;

        // 5. Charts
        initChart(data.metrics);
        initBenchmarkChart(data.metrics);
    }

    function initBenchmarkChart(metrics) {
        const ctx = document.getElementById('benchmark-chart').getContext('2d');
        const userMargin = ((metrics.sales - metrics.expenses) / metrics.sales) * 100;

        // Static Benchmark Data (Net Margin %)
        const benchmarks = {
            'Your Org': userMargin,
            'Amazon': 14.2,
            'Flipkart': 6.5,
            'Reliance': 8.1,
            'Standard SME': 10.0
        };

        const labels = Object.keys(benchmarks);
        const values = Object.values(benchmarks);

        if (window.benchmarkChartInstance) window.benchmarkChartInstance.destroy();

        window.benchmarkChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Net Profit Margin (%)',
                    data: values,
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderWidth: 4,
                    pointBackgroundColor: labels.map(l => l === 'Your Org' ? '#ef4444' : '#3b82f6'),
                    pointRadius: labels.map(l => l === 'Your Org' ? 10 : 6),
                    pointHoverRadius: 12,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: { color: '#94a3b8', callback: v => v.toFixed(1) + '%' }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: '#f8fafc' }
                    }
                },
                plugins: {
                    tooltip: {
                        backgroundColor: 'rgba(15, 23, 42, 0.9)',
                        titleColor: '#fff',
                        bodyColor: '#3b82f6',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderWidth: 1
                    },
                    legend: { display: false }
                }
            }
        });
    }

    function initChart(metrics) {
        const ctx = document.getElementById('financial-chart').getContext('2d');
        if (financialChart) financialChart.destroy();

        financialChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Sales', 'Expenses', 'Inventory', 'Cash'],
                datasets: [{
                    data: [metrics.sales, metrics.expenses, metrics.inventory, metrics.cash],
                    backgroundColor: ['#3b82f6', '#ef4444', '#f59e0b', '#06b6d4'],
                    borderWidth: 0,
                    hoverOffset: 20
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { color: '#f8fafc', font: { size: 12, family: 'Inter' } }
                    }
                }
            }
        });
    }

    function animateValue(obj, start, end, duration, formatter = null) {
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            const val = progress * (end - start) + start;
            obj.innerHTML = formatter ? formatter.format(val) : Math.floor(val);
            if (progress < 1) window.requestAnimationFrame(step);
        };
        window.requestAnimationFrame(step);
    }
});
